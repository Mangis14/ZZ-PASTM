/* Build krok: z úplného backend/data/catalog.json (zdroj pravdy aj pre
   import, backend a scripts/compare_zbozi) pripraví hotový katalóg pre appku.

   Všetko, čo sa dá spočítať vopred, sa spočíta tu: prevod do tvaru obrazoviek,
   zlúčenie talentov aj úprava textov (utils/prose.js). Telefón už katalóg
   len rozbalí. Prázdne stĺpce sa neprenášajú, doplní ich unpackCatalog;
   test tests/runtimeCatalog.test.js to overuje na celom katalógu.

   Vite plugin poskytuje katalóg ako virtuálny modul `virtual:zz-catalog`,
   ktorý appka načíta cez dynamický import() – je v samostatnom chunku
   pribalenom v APK, takže funguje aj offline. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCatalogFromApi, ITEM_COLUMNS } from '../src/context/catalogModel.js';
import { polishCatalog } from '../src/context/polishCatalog.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CATALOG_PATH = path.join(rootDir, 'backend', 'data', 'catalog.json');

const VIRTUAL_ID = 'virtual:zz-catalog';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/* Z reportu importu appka potrebuje len súhrn. */
const REPORT_KEYS = ['startedAt', 'finishedAt', 'counts', 'warnings', 'errors', 'sourceInfo'];
const pick = (source, keys) => Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));

export function packItem(item) {
  return Object.fromEntries(Object.entries(item).filter(([key, value]) => !(key in ITEM_COLUMNS && value === ITEM_COLUMNS[key])));
}

export function packCatalog(catalog) {
  const state = polishCatalog(createCatalogFromApi(catalog));
  return {
    generatedAt: state.generatedAt,
    items: state.allItems.map(packItem),
    talents: state.talents,
    professions: state.professions,
    spells: state.spells,
    report: state.report ? pick(state.report, REPORT_KEYS) : null,
  };
}

export function runtimeCatalogPlugin() {
  return {
    name: 'zz-runtime-catalog',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      this.addWatchFile(CATALOG_PATH);
      const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
      const json = JSON.stringify(packCatalog(catalog));
      // JSON.parse z reťazca je pri veľkých dátach rýchlejší než objektový literál.
      return `export default JSON.parse(${JSON.stringify(json)});`;
    },
  };
}
