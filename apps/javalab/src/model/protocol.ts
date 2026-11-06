/** Messages between the main thread (client.ts) and the parser worker (worker.ts). */
import type { CodeModel, SourceFile } from '@/core';

export interface ParseRequest {
  id: number;
  files: SourceFile[];
}

export type ParseResponse =
  { id: number; ok: true; model: CodeModel } | { id: number; ok: false; error: string };
