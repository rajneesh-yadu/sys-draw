/**
 * Read-only public board sharing helpers (React-free).
 */
import type {
  BoardShareState,
  CloudAppScope,
  CloudSyncBackend,
  SharedBoardRecord,
} from './types';

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SHARE_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{4,63}$/;

/** Generate a short URL-safe slug avoiding ambiguous characters (0/o/1/l/i). */
export function generateShareSlug(length = 10): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SLUG_ALPHABET[bytes[i]! % SLUG_ALPHABET.length]!;
  }
  return out;
}

export function isValidShareSlug(slug: string): boolean {
  return SHARE_SLUG_PATTERN.test(slug);
}

/** Turn on read-only sharing for a board, preserving its existing slug when present. */
export async function publishBoardShare(
  backend: CloudSyncBackend,
  userId: string,
  scope: CloudAppScope,
  boardId: string,
  existingSlug?: string | null,
): Promise<BoardShareState> {
  const shareSlug =
    existingSlug && isValidShareSlug(existingSlug) ? existingSlug : generateShareSlug();
  return backend.setBoardShare(userId, scope, boardId, { isPublic: true, shareSlug });
}

/** Revoke public read-only access for a board. */
export async function unpublishBoardShare(
  backend: CloudSyncBackend,
  userId: string,
  scope: CloudAppScope,
  boardId: string,
): Promise<BoardShareState> {
  return backend.setBoardShare(userId, scope, boardId, { isPublic: false });
}

/** Fetch a read-only shared board by slug; returns null for malformed or missing slugs. */
export async function fetchPublicSharedBoard(
  backend: CloudSyncBackend,
  slug: string,
): Promise<SharedBoardRecord | null> {
  const clean = slug.trim().toLowerCase();
  if (!isValidShareSlug(clean)) return null;
  return backend.fetchSharedBoard(clean);
}

/** Build the public share URL for a board (`https://labs.algokram.com/sysdraw/share/<slug>`). */
export function buildShareUrl(
  origin: string,
  appPrefix: '/sysdraw' | '/javalab',
  slug: string,
): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}${appPrefix}/share/${encodeURIComponent(slug)}`;
}
