import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const publicFiles = [
  'index.html', 'styles.css', 'mark.svg',
  'src/app.mjs', 'src/order-view.mjs',
  'materials/order.json', 'materials/invoice-demo.pdf',
];

for (const file of publicFiles) {
  const destination = new URL(file, dist);
  await mkdir(dirname(fileURLToPath(destination)), { recursive: true });
  await copyFile(new URL(file, root), destination);
}
await writeFile(new URL('.nojekyll', dist), '');
console.log('Приложение подготовлено в dist/');
