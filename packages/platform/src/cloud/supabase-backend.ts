/**
 * Supabase implementation of `CloudSyncBackend` matching `supabase/migrations/0001_initial_schema.sql`.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Link } from '../links';
import type { StorageWrite, StoredBoard, StoredUi, StoredWorkspace } from '../persistence';
import type {
  BoardShareState,
  CloudAppScope,
  CloudSyncBackend,
  ProgressAppScope,
  SharedBoardRecord,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asPositiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : fallback;
}

interface BoardMetaFields {
  projectId: string | null;
  kind: 'system' | 'code';
  name: string;
  problemId: string | null;
}

function extractBoardMeta(board: unknown, scope: CloudAppScope): BoardMetaFields {
  const rec = isRecord(board) ? board : {};
  const kind =
    rec.kind === 'code' || rec.kind === 'system'
      ? rec.kind
      : scope === 'javalab'
        ? 'code'
        : 'system';
  const problem = isRecord(rec.problem) ? rec.problem : null;
  const problemId = asString(rec.problemId) ?? (problem ? asString(problem.id) : null);
  return {
    projectId: asString(rec.projectId),
    kind,
    name: asString(rec.name) ?? 'Untitled',
    problemId,
  };
}

function extractProjectRows(
  userId: string,
  scope: CloudAppScope,
  workspace: Record<string, unknown>,
): Record<string, unknown>[] {
  const rawProjects = workspace.projects;
  if (!Array.isArray(rawProjects)) return [];
  const rows: Record<string, unknown>[] = [];
  for (const item of rawProjects) {
    if (!isRecord(item)) continue;
    const id = asString(item.id);
    if (!id) continue;
    const { name, boardIds, createdAt, updatedAt, ...rest } = item;
    delete rest.id;
    rows.push({
      id,
      user_id: userId,
      app_scope: scope,
      name: asString(name) ?? 'Project',
      board_ids: Array.isArray(boardIds) ? boardIds : [],
      meta: rest,
      ...(asString(createdAt) ? { created_at: createdAt } : {}),
      ...(asString(updatedAt) ? { updated_at: updatedAt } : {}),
    });
  }
  return rows;
}

function boardUpsertRow(
  userId: string,
  scope: CloudAppScope,
  schemaVersion: number,
  stored: StoredBoard,
) {
  const meta = extractBoardMeta(stored.board, scope);
  return {
    id: stored.id,
    user_id: userId,
    app_scope: scope,
    project_id: meta.projectId,
    kind: meta.kind,
    name: meta.name,
    problem_id: meta.problemId,
    schema_version: schemaVersion,
    doc: stored.board,
    layout: stored.layout ?? null,
    deleted_at: null,
  };
}

export function createSupabaseBackend(client: SupabaseClient): CloudSyncBackend {
  async function syncProjects(
    userId: string,
    scope: CloudAppScope,
    workspace: Record<string, unknown>,
  ): Promise<void> {
    const projectRows = extractProjectRows(userId, scope, workspace);
    const keepIds = new Set(projectRows.map((r) => r.id as string));

    if (projectRows.length > 0) {
      const { error } = await client
        .from('projects')
        .upsert(projectRows, { onConflict: 'user_id,app_scope,id' });
      if (error) throw new Error(error.message);
    }

    const { data: existing, error: listErr } = await client
      .from('projects')
      .select('id')
      .eq('user_id', userId)
      .eq('app_scope', scope);
    if (listErr) throw new Error(listErr.message);

    const staleIds = (existing ?? [])
      .map((r) => String(r.id))
      .filter((id) => !keepIds.has(id));
    if (staleIds.length > 0) {
      const { error: delErr } = await client
        .from('projects')
        .delete()
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .in('id', staleIds);
      if (delErr) throw new Error(delErr.message);
    }
  }

  return {
    async readWorkspace(userId: string, scope: CloudAppScope): Promise<StoredWorkspace | null> {
      const { data: wsRow, error: wsErr } = await client
        .from('workspaces')
        .select('doc, ui')
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .maybeSingle();
      if (wsErr) throw new Error(wsErr.message);
      if (!wsRow || !isRecord(wsRow.doc)) return null;

      const { data: boardRows, error: bErr } = await client
        .from('boards')
        .select('id, doc, layout')
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .is('deleted_at', null);
      if (bErr) throw new Error(bErr.message);

      const boards: StoredBoard[] = (boardRows ?? []).map((row) => ({
        id: String(row.id),
        board: row.doc,
        ...(row.layout !== null && row.layout !== undefined ? { layout: row.layout } : {}),
      }));

      return {
        workspace: wsRow.doc,
        boards,
        ui: isRecord(wsRow.ui) ? (wsRow.ui as StoredUi) : undefined,
      };
    },

    async writeWorkspace(
      userId: string,
      scope: CloudAppScope,
      change: StorageWrite,
    ): Promise<void> {
      const schemaVersion = asPositiveInt(change.workspace.schemaVersion, 1);

      const { error: wsErr } = await client.from('workspaces').upsert(
        {
          user_id: userId,
          app_scope: scope,
          schema_version: schemaVersion,
          doc: change.workspace,
          ui: change.ui,
        },
        { onConflict: 'user_id,app_scope' },
      );
      if (wsErr) throw new Error(wsErr.message);

      await syncProjects(userId, scope, change.workspace);

      if (change.put.length > 0) {
        const rows = change.put.map((b) => boardUpsertRow(userId, scope, schemaVersion, b));
        const { error: putErr } = await client
          .from('boards')
          .upsert(rows, { onConflict: 'user_id,app_scope,id' });
        if (putErr) throw new Error(putErr.message);
      }

      if (change.remove.length > 0) {
        const { error: rmErr } = await client
          .from('boards')
          .update({ deleted_at: new Date().toISOString(), is_public: false })
          .eq('user_id', userId)
          .eq('app_scope', scope)
          .in('id', change.remove);
        if (rmErr) throw new Error(rmErr.message);
      }
    },

    async replaceWorkspace(
      userId: string,
      scope: CloudAppScope,
      state: StoredWorkspace & { ui: StoredUi },
    ): Promise<void> {
      const schemaVersion = asPositiveInt(state.workspace.schemaVersion, 1);
      const keepIds = new Set(state.boards.map((b) => b.id));

      const { data: existing, error: listErr } = await client
        .from('boards')
        .select('id')
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .is('deleted_at', null);
      if (listErr) throw new Error(listErr.message);

      const remove = (existing ?? [])
        .map((r) => String(r.id))
        .filter((id) => !keepIds.has(id));

      await this.writeWorkspace(userId, scope, {
        workspace: state.workspace,
        put: state.boards,
        remove,
        ui: state.ui,
      });

      if (state.boards.length === 0 && remove.length === 0) {
        const { error: wsErr } = await client.from('workspaces').upsert(
          {
            user_id: userId,
            app_scope: scope,
            schema_version: schemaVersion,
            doc: state.workspace,
            ui: state.ui,
          },
          { onConflict: 'user_id,app_scope' },
        );
        if (wsErr) throw new Error(wsErr.message);
      }
    },

    async backupWorkspace(
      userId: string,
      scope: CloudAppScope,
      raw: unknown,
      reason: string,
    ): Promise<void> {
      const { error } = await client.from('backups').insert({
        user_id: userId,
        app_scope: scope,
        reason,
        raw,
      });
      if (error) throw new Error(error.message);
    },

    async readLinks(userId: string): Promise<unknown[]> {
      const { data, error } = await client
        .from('cross_links')
        .select('payload')
        .eq('user_id', userId);
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => r.payload);
    },

    async putLink(userId: string, link: Link): Promise<void> {
      const { error } = await client.from('cross_links').upsert(
        {
          id: link.id,
          user_id: userId,
          from_app: link.from.app,
          from_ref: `${link.from.boardId}:${link.from.nodeId}`,
          to_app: link.to.app,
          to_ref: link.to.boardId,
          payload: link,
        },
        { onConflict: 'user_id,id' },
      );
      if (error) throw new Error(error.message);
    },

    async removeLink(userId: string, id: string): Promise<void> {
      const { error } = await client
        .from('cross_links')
        .delete()
        .eq('user_id', userId)
        .eq('id', id);
      if (error) throw new Error(error.message);
    },

    async readProgress(userId: string, scope: ProgressAppScope) {
      const { data, error } = await client
        .from('learning_progress')
        .select('state, updated_at')
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data || !isRecord(data.state)) return null;
      return { state: data.state, updatedAt: String(data.updated_at) };
    },

    async writeProgress(
      userId: string,
      scope: ProgressAppScope,
      state: Record<string, unknown>,
    ): Promise<void> {
      const { error } = await client.from('learning_progress').upsert(
        {
          user_id: userId,
          app_scope: scope,
          state,
        },
        { onConflict: 'user_id,app_scope' },
      );
      if (error) throw new Error(error.message);
    },

    async getBoardShare(
      userId: string,
      scope: CloudAppScope,
      boardId: string,
    ): Promise<BoardShareState | null> {
      const { data, error } = await client
        .from('boards')
        .select('id, is_public, share_slug')
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .eq('id', boardId)
        .is('deleted_at', null)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        boardId: String(data.id),
        isPublic: Boolean(data.is_public),
        shareSlug: asString(data.share_slug),
      };
    },

    async setBoardShare(
      userId: string,
      scope: CloudAppScope,
      boardId: string,
      input: { isPublic: boolean; shareSlug?: string },
    ): Promise<BoardShareState> {
      const patch: Record<string, unknown> = { is_public: input.isPublic };
      if (input.shareSlug !== undefined) patch.share_slug = input.shareSlug;
      const { data, error } = await client
        .from('boards')
        .update(patch)
        .eq('user_id', userId)
        .eq('app_scope', scope)
        .eq('id', boardId)
        .is('deleted_at', null)
        .select('id, is_public, share_slug')
        .single();
      if (error) throw new Error(error.message);
      return {
        boardId: String(data.id),
        isPublic: Boolean(data.is_public),
        shareSlug: asString(data.share_slug),
      };
    },

    async fetchSharedBoard(slug: string): Promise<SharedBoardRecord | null> {
      const { data, error } = await client.rpc('get_shared_board', { p_slug: slug });
      if (error) throw new Error(error.message);
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !isRecord(row)) return null;
      const appScope = row.app_scope === 'javalab' ? 'javalab' : 'sysdraw';
      const kind = row.kind === 'code' ? 'code' : 'system';
      return {
        id: String(row.id),
        appScope,
        kind,
        name: asString(row.name) ?? 'Shared board',
        problemId: asString(row.problem_id),
        schemaVersion: asPositiveInt(row.schema_version, 1),
        doc: row.doc,
        layout: row.layout ?? undefined,
        shareSlug: String(row.share_slug),
        updatedAt: String(row.updated_at),
      };
    },
  };
}
