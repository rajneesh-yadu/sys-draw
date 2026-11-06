/** File paths on a code board: packages are folders (`parking/ParkingLot.java`). */
import { SourceFileSchema, type SourceFile } from '@/core';
import { setPackage } from './java-text';

/** `parking/model/Spot.java` → `parking.model` ('' for the default package). */
export function packageOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? '' : path.slice(0, i).replace(/\//g, '.');
}

/** `parking/Spot.java` → `Spot`. */
export function typeNameOf(path: string): string {
  const base = path.slice(path.lastIndexOf('/') + 1);
  return base.endsWith('.java') ? base.slice(0, -'.java'.length) : base;
}

/** `parking/Spot.java` → `parking` ('' at the root). */
export function folderOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? '' : path.slice(0, i);
}

/**
 * Turn what the user typed into a board path: `Spot`, `Spot.java`, `parking.Spot` and
 * `parking/Spot.java` all work; a bare name lands in `folder`.
 */
export function normalizeNewPath(input: string, folder = ''): string {
  let p = input.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (p.endsWith('.java')) p = p.slice(0, -'.java'.length);
  if (!p.includes('/') && p.includes('.')) p = p.replace(/\./g, '/');
  if (!p.includes('/') && folder) p = `${folder}/${p}`;
  return `${p}.java`;
}

/** A readable reason the path can't be used, or null when it is fine. */
export function pathProblem(path: string, existing: readonly string[]): string | null {
  const res = SourceFileSchema.shape.path.safeParse(path);
  if (!res.success) {
    return `"${path}" is not a valid file path: use lower-case package folders and a Java name, like "parking/ParkingLot.java"`;
  }
  if (existing.includes(path)) return `A file "${path}" already exists`;
  return null;
}

/** Starter content for a new file: package line and an empty public class. */
export function newFileContent(path: string): string {
  return setPackage(`public class ${typeNameOf(path)} {\n}\n`, packageOf(path));
}

// ---------- file tree ----------

export interface TreeFolder {
  kind: 'folder';
  /** Folder path, '' for the root. */
  path: string;
  /** Last segment ('' for the root). */
  name: string;
  folders: TreeFolder[];
  files: TreeFile[];
}
export interface TreeFile {
  kind: 'file';
  path: string;
  name: string;
}

/** Folders first, both sorted by name. Packages with a single child folder stay separate. */
export function buildFileTree(files: readonly Pick<SourceFile, 'path'>[]): TreeFolder {
  const root: TreeFolder = { kind: 'folder', path: '', name: '', folders: [], files: [] };
  for (const f of files) {
    const parts = f.path.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const path = parts.slice(0, i + 1).join('/');
      let child = node.folders.find((x) => x.path === path);
      if (!child) {
        child = { kind: 'folder', path, name: parts[i]!, folders: [], files: [] };
        node.folders.push(child);
      }
      node = child;
    }
    node.files.push({ kind: 'file', path: f.path, name: parts[parts.length - 1]! });
  }
  const sort = (n: TreeFolder) => {
    n.folders.sort((a, b) => a.name.localeCompare(b.name));
    n.files.sort((a, b) => a.name.localeCompare(b.name));
    n.folders.forEach(sort);
  };
  sort(root);
  return root;
}
