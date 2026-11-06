/** Standalone browser entry (`pnpm --filter @repo/sysdraw dev`); the host app uses mount.tsx. */
import { mount } from './mount';

const root = document.getElementById('root');
if (!root) throw new Error('#root element missing from index.html');

void mount(root);
