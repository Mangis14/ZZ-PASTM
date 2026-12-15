/* Pred dev/build: ak chýba pribalený katalóg, vygeneruje ho z lokálnych
   zdrojov v import_files (bez siete). Existujúci katalóg sa nemení. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = path.join(rootDir, 'backend', 'data', 'catalog.json');

if (!fs.existsSync(catalogPath)) {
  console.log('[ensure-catalog] backend/data/catalog.json chýba – spúšťam lokálny import.');
  const result = spawnSync(process.execPath, [path.join(rootDir, 'backend', 'importCatalog.js')], {
    cwd: rootDir,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (result.status !== 0 || !fs.existsSync(catalogPath)) {
    console.error('[ensure-catalog] Import katalógu zlyhal.');
    process.exit(1);
  }
}
