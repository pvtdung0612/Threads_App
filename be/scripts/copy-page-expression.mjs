/**
 * Sau `tsc`, copy file biểu thức page.evaluate (plain text) vào dist/ cùng cấp với .js đã emit.
 */
import { copyFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const name = 'extractPostsFromDom.pageExpression.txt';
const src = join(root, 'src', 'services', 'threads', name);
const dest = join(root, 'dist', 'services', 'threads', name);
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log('OK: copy', name, '-> dist/services/threads/');
