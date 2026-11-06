/**
 * ModelSession: parses a board's files into a CodeModel, re-parsing only files whose text changed.
 * A file with a syntax error keeps its last good declarations (so the diagram doesn't flicker
 * while you type) and reports the error as a diagnostic.
 */
import type { CodeModel, Diagnostic, SourceFile } from '@/core';
import { extractFile, type FileFacts } from './extract';
import { buildProject } from './project';
import { parseFile } from './syntax';

interface CacheEntry {
  content: string;
  facts: FileFacts | undefined;
  error: Diagnostic | undefined;
}

export class ModelSession {
  private cache = new Map<string, CacheEntry>();

  update(files: readonly SourceFile[]): CodeModel {
    const live = new Set<string>();
    const facts: FileFacts[] = [];
    const syntax: Diagnostic[] = [];
    for (const f of files) {
      live.add(f.path);
      let entry = this.cache.get(f.path);
      if (!entry || entry.content !== f.content) {
        const r = parseFile(f.path, f.content);
        entry = r.ok
          ? { content: f.content, facts: extractFile(f.path, f.content, r.cst), error: undefined }
          : { content: f.content, facts: entry?.facts, error: r.diagnostic };
        this.cache.set(f.path, entry);
      }
      if (entry.facts) facts.push(entry.facts);
      if (entry.error) syntax.push(entry.error);
    }
    for (const path of [...this.cache.keys()]) if (!live.has(path)) this.cache.delete(path);
    const project = buildProject(facts);
    // Semantic checks on a file with a syntax error would report against stale text.
    const broken = new Set(syntax.map((d) => d.file));
    return {
      types: project.types,
      relations: project.relations,
      diagnostics: [...syntax, ...project.diagnostics.filter((d) => !broken.has(d.file))],
    };
  }
}

/** One-shot parse of a set of files (no cache). */
export function parseProject(files: readonly SourceFile[]): CodeModel {
  return new ModelSession().update(files);
}
