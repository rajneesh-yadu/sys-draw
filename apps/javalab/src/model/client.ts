/**
 * ModelClient: the main thread's handle on the parser. Uses a Web Worker when the environment has
 * one (the browser), otherwise parses in-thread and synchronously (tests, Node). Requests
 * coalesce: while one parse runs, only the newest pending file set is kept, so fast typing never
 * queues stale work.
 */
import type { CodeModel, SourceFile } from '@/core';
import type { ParseRequest, ParseResponse } from './protocol';
import { ModelSession } from './session';

export interface ModelClient {
  /** True when parsing runs synchronously in-thread; only then may `parseSync` be called. */
  readonly sync: boolean;
  parseSync(files: readonly SourceFile[]): CodeModel;
  /** Resolves with the model for `files`, or with a newer one if it was superseded. */
  parse(files: readonly SourceFile[]): Promise<CodeModel>;
  dispose(): void;
}

export const EMPTY_MODEL: CodeModel = { types: [], relations: [], diagnostics: [] };

export interface ModelClientOptions {
  /** Override worker creation (tests); return undefined to parse in-thread. */
  createWorker?: () => Worker | undefined;
}

function defaultWorker(): Worker | undefined {
  if (typeof Worker === 'undefined') return undefined;
  return new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
    name: 'javalab-parser',
  });
}

export function createModelClient(options: ModelClientOptions = {}): ModelClient {
  const worker = (options.createWorker ?? defaultWorker)();
  if (!worker) {
    const session = new ModelSession();
    return {
      sync: true,
      parseSync: (files) => session.update(files),
      parse: (files) => Promise.resolve(session.update(files)),
      dispose: () => {},
    };
  }

  let nextId = 1;
  let inFlight: number | undefined;
  let pending: SourceFile[] | undefined;
  let latest: SourceFile[] = [];
  let waiters: { resolve: (m: CodeModel) => void; reject: (e: Error) => void }[] = [];
  /**
   * Set when the worker failed to start or crashed (J21 error states): from then on the client
   * parses in-thread, slower for big boards but the diagram, findings and editor keep working.
   */
  let fallback: ModelSession | undefined;

  const send = (files: SourceFile[]) => {
    inFlight = nextId++;
    worker.postMessage({ id: inFlight, files } satisfies ParseRequest);
  };

  const fallBack = (why: string) => {
    if (fallback) return;
    console.warn(`JavaLab parser worker failed (${why}); parsing on the main thread instead.`);
    fallback = new ModelSession();
    worker.terminate();
    inFlight = undefined;
    pending = undefined;
    const done = waiters;
    waiters = [];
    if (done.length === 0) return;
    try {
      const model = fallback.update(latest);
      for (const w of done) w.resolve(model);
    } catch (e) {
      for (const w of done) w.reject(e instanceof Error ? e : new Error(String(e)));
    }
  };
  worker.onerror = (e: ErrorEvent) => {
    e.preventDefault?.();
    fallBack(e.message || 'worker error');
  };
  worker.onmessageerror = () => fallBack('unreadable message');

  worker.onmessage = (e: MessageEvent<ParseResponse>) => {
    if (e.data.id !== inFlight) return;
    inFlight = undefined;
    if (pending) {
      const files = pending;
      pending = undefined;
      send(files); // the waiters get the newer result
      return;
    }
    const done = waiters;
    waiters = [];
    const res = e.data;
    if (res.ok) for (const w of done) w.resolve(res.model);
    else for (const w of done) w.reject(new Error(res.error));
  };

  return {
    sync: false,
    parseSync: () => {
      throw new Error('parseSync is only available when client.sync is true');
    },
    parse(files) {
      latest = [...files];
      if (fallback) {
        try {
          return Promise.resolve(fallback.update(files));
        } catch (e) {
          return Promise.reject(e instanceof Error ? e : new Error(String(e)));
        }
      }
      return new Promise<CodeModel>((resolve, reject) => {
        waiters.push({ resolve, reject });
        if (inFlight === undefined) send([...files]);
        else pending = [...files];
      });
    },
    dispose() {
      worker.terminate();
      const done = waiters;
      waiters = [];
      for (const w of done) w.reject(new Error('Model client disposed'));
    },
  };
}
