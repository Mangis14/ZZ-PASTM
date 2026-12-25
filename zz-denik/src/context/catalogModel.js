/* Čisté funkcie katalógu (bez Reactu a Capacitoru): prevod položiek z API do
   tvaru, ktorý používajú obrazovky, a rozbalenie katalógu z buildu.
   Importuje ich CatalogContext, build krok (scripts/runtimeCatalog.js) aj testy. */
import { TALENTS_DATA } from '../data/talents_data.js';

export const CATEGORY_ORDER = [
  'Zboží',
  'Zbraně nablízko',
  'Střelné zbraně',
  'Zbroj',
  'Oblečení',
  'Suroviny',
  'Lektvary',
  'Služby',
];

export function buildAllItems(itemsByCategory) {
  const orderedCategories = [
    ...CATEGORY_ORDER,
    ...Object.keys(itemsByCategory).filter((category) => !CATEGORY_ORDER.includes(category)).sort(),
  ];
  return orderedCategories.flatMap((category) => itemsByCategory[category] || []);
}

function legacyPrice(price, rawPrice) {
  if (!price) return rawPrice || null;
  if (price.value === null || !price.currency) return null;
  return {
    value: price.value,
    currency: price.currency,
    original: price.original,
    // Jednotka za cenou („denně“, „za hex“) – platí se za jednu jednotku.
    ...(price.per ? { per: price.per } : {}),
  };
}

/* Stĺpce, ktoré má každá položka; prázdne sa do balíka appky neukladajú. */
export const ITEM_COLUMNS = {
  homebrew: false, Cena: '', price: null, Dostupnost: '', Suroviny: '', Čas: '', Talent: '', Nářadí: '', Účinek: '',
  Efekt: '', Poznámky: '', Vlastnosti: '', Ruce: '', Bonus: '', Zranění: '', Zbroj: '',
};

export function legacyItemFromApi(item) {
  const raw = item.raw || {};
  const effect = item.effect || raw.Účinek || raw.Efekt || '';
  // Tabulky se sloupcem „Účinek“ (zboží, oblečení) mají text jen v `Účinek`; „Efekt“
  // dostanou jen položky, jejichž text pochází ze sloupce Efekt (speciální suroviny,
  // lektvary, sloučené suroviny), nebo když se texty v obou sloupcích liší.
  const efekt = raw.Účinek
    ? (raw.Efekt && raw.Efekt !== effect ? raw.Efekt : '')
    : effect;

  return {
    ...raw,
    Category: item.category || raw.Category,
    homebrew: Boolean(item.homebrew),
    Předmět: item.name || raw.Předmět,
    Cena: item.price?.original || raw.Cena || '',
    price: legacyPrice(item.price, raw.price),
    Dostupnost: item.availability || raw.Dostupnost || '',
    Váha: item.weight?.label || item.weight?.original || raw.Váha || '–',
    Suroviny: item.craft?.materials || raw.Suroviny || raw.Materiál || '',
    Čas: item.craft?.time || raw.Čas || '',
    Talent: item.craft?.talent || raw.Talent || raw['Talent/nářadí'] || '',
    Nářadí: item.craft?.tools || raw.Nářadí || '',
    Účinek: effect,
    Efekt: efekt,
    Poznámky: item.notes || raw.Poznámky || '',
    Vlastnosti: item.combat?.properties || raw.Vlastnosti || '',
    Ruce: item.combat?.hands || raw.Ruce || '',
    Bonus: item.combat?.bonus || raw.Bonus || '',
    Zranění: item.combat?.damage || raw.Zranění || '',
    Zbroj: item.combat?.armor || raw.Zbroj || '',
  };
}

function groupItems(items = []) {
  const grouped = Object.fromEntries(CATEGORY_ORDER.map((category) => [category, []]));

  for (const item of items) {
    const category = item.Category || 'Zboží';
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(item);
  }

  return grouped;
}

export function mergeTalentCatalog(importedTalents = {}, fallbackTalents = TALENTS_DATA) {
  const normalizedName = (talent) => String(talent?.name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('cs')
    .trim();

  const mergeCategory = (category) => {
    const imported = Array.isArray(importedTalents?.[category]) ? importedTalents[category] : [];
    const fallback = Array.isArray(fallbackTalents?.[category]) ? fallbackTalents[category] : [];
    const fallbackById = new Map(fallback.map((talent) => [talent.id, talent]));
    const importedIds = new Set(imported.map((talent) => talent.id));
    const importedNames = new Set(imported.map(normalizedName));

    return [
      ...imported.map((talent) => {
        const localTalent = fallbackById.get(talent.id);
        if (!localTalent) return talent;

        return {
          ...localTalent,
          ...talent,
          description: talent.description || localTalent.description,
          ranks: Array.isArray(talent.ranks) && talent.ranks.length > 0
            ? talent.ranks
            : localTalent.ranks,
        };
      }),
      ...fallback.filter((talent) => (
        !importedIds.has(talent.id) && !importedNames.has(normalizedName(talent))
      )),
    ];
  };

  return {
    profession: mergeCategory('profession'),
    general: mergeCategory('general'),
  };
}

/* Spoločné polia stavu katalógu. `isReady` = položky, kúzla a povolania sú
   načítané (obrazovky závislé od katalógu dovtedy ukazujú načítavanie). */
const baseState = {
  isLoading: false,
  isImporting: false,
  error: null,
  actionError: null,
  generatedAt: null,
  report: null,
  latestRun: null,
  importHistory: [],
};

/* Stav pred načítaním katalógu: talenty sú hneď k dispozícii z TALENTS_DATA. */
export function createEmptyCatalog(extra = {}) {
  const itemsByCategory = Object.fromEntries(CATEGORY_ORDER.map((category) => [category, []]));
  return {
    ...baseState,
    source: 'loading',
    isReady: false,
    isLoading: true,
    itemsByCategory,
    allItems: [],
    talents: mergeTalentCatalog(),
    spells: {},
    professions: [],
    ...extra,
  };
}

export function createCatalogFromApi(payload, extra = {}) {
  const itemsByCategory = groupItems((payload.items || []).map(legacyItemFromApi));

  return {
    ...baseState,
    source: 'api',
    isReady: true,
    generatedAt: payload.generatedAt || null,
    itemsByCategory,
    allItems: buildAllItems(itemsByCategory),
    talents: mergeTalentCatalog(payload.talents),
    spells: payload.spells || {},
    professions: payload.professions || [],
    report: payload.report || null,
    latestRun: payload.latestRun || null,
    importHistory: payload.importHistory || [],
    ...extra,
  };
}

/* Katalóg z buildu je hotový, stačí doplniť prázdne stĺpce a zoradiť do kategórií. */
export function unpackCatalog(packed, extra = {}) {
  const itemsByCategory = groupItems(packed.items.map((item) => ({ ...ITEM_COLUMNS, ...item })));
  return {
    ...baseState,
    source: 'bundled-import',
    isReady: true,
    generatedAt: packed.generatedAt,
    itemsByCategory,
    allItems: buildAllItems(itemsByCategory),
    talents: packed.talents,
    spells: packed.spells,
    professions: packed.professions,
    report: packed.report,
    ...extra,
  };
}
