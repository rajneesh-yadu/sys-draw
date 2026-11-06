/** Web Worker entry: keeps one ModelSession so unchanged files are not re-parsed. */
import type { ParseRequest, ParseResponse } from './protocol';
import { ModelSession } from './session';

const session = new ModelSession();
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ParseRequest>) => void) | null;
  postMessage(message: ParseResponse): void;
};

scope.onmessage = (e) => {
  const { id, files } = e.data;
  try {
    scope.postMessage({ id, ok: true, model: session.update(files) });
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
