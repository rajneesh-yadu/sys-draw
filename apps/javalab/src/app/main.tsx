/** Standalone dev entry (`pnpm --filter @repo/javalab dev`); the host uses mount.tsx directly. */
import { mount } from './mount';

const root = document.getElementById('root');
if (!root) throw new Error('#root element missing from index.html');
void mount(root);
