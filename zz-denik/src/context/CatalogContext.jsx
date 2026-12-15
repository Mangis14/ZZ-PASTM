import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';

import { TALENTS_DATA } from '../data/talents_data';
import { SPELLS_DATA } from '../data/spells_data';
import bundledImportedCatalog from '../../backend/data/catalog.json';

const CATEGORY_ORDER = [
  'Zboží',
  'Zbraně nablízko',
  'Střelné zbraně',
  'Zbroj',
  'Oblečení',
  'Suroviny',
  'Lektvary',
  'Služby',
];

const BOOTSTRAP_ENDPOINT = '/api/catalog/bootstrap';
const IMPORT_ENDPOINT = '/api/admin/import';
const GOOGLE_SYNC_ENDPOINT = '/api/admin/sync-google';

function buildAllItems(itemsByCategory) {
  const orderedCategories = [
    ...CATEGORY_ORDER,
    ...Object.keys(itemsByCategory).filter((category) => !CATEGORY_ORDER.includes(category)).sort(),
  ];
  return orderedCategories.flatMap((category) => itemsByCategory[category] || []);
}

function createFallbackCatalog(extra = {}) {
  const importedFallback = createCatalogFromApi(bundledImportedCatalog, {
    source: 'bundled-import',
  });

  return {
    ...importedFallback,
    refreshCatalog: async () => {},
    runImport: async () => {},
    runGoogleSync: async () => {},
    ...extra,
  };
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

function legacyItemFromApi(item) {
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

function groupApiItems(items = []) {
  const grouped = Object.fromEntries(CATEGORY_ORDER.map((category) => [category, []]));

  for (const item of items) {
    const legacyItem = legacyItemFromApi(item);
    const category = legacyItem.Category || 'Zboží';
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(legacyItem);
  }

  return grouped;
}

function mergeTalentCatalog(importedTalents = {}, fallbackTalents = TALENTS_DATA) {
  const normalizedName = (talent) => String(talent?.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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

function createCatalogFromApi(payload, extra = {}) {
  const itemsByCategory = groupApiItems(payload.items);

  return {
    source: 'api',
    isLoading: false,
    isImporting: false,
    error: null,
    actionError: null,
    generatedAt: payload.generatedAt || null,
    itemsByCategory,
    allItems: buildAllItems(itemsByCategory),
    talents: mergeTalentCatalog(payload.talents),
    spells: payload.spells || SPELLS_DATA,
    professions: payload.professions || [],
    report: payload.report || null,
    latestRun: payload.latestRun || null,
    importHistory: payload.importHistory || [],
    ...extra,
  };
}

const CatalogContext = createContext(createFallbackCatalog());

export function CatalogProvider({ children }) {
  const [state, setState] = useState(() => createFallbackCatalog({ isLoading: true }));

  const loadCatalog = useCallback(async ({ signal, fallbackOnError = false } = {}) => {
    setState((current) => ({ ...current, isLoading: true, error: null, actionError: null }));

    try {
      const response = await fetch(BOOTSTRAP_ENDPOINT, { signal });
      if (!response.ok) throw new Error(`Catalog API returned ${response.status}`);
      const payload = await response.json();
      const nextState = createCatalogFromApi(payload);
      setState(nextState);
      return nextState;
    } catch (error) {
      if (error.name === 'AbortError') return null;
      if (fallbackOnError) {
        const fallback = createFallbackCatalog({ error: error.message });
        setState(fallback);
        return fallback;
      }
      setState((current) => ({ ...current, isLoading: false, error: error.message }));
      throw error;
    }
  }, []);

  const refreshCatalog = useCallback(() => loadCatalog({ fallbackOnError: false }), [loadCatalog]);

  const runImport = useCallback(async () => {
    setState((current) => ({ ...current, isImporting: true, actionError: null }));

    try {
      const response = await fetch(IMPORT_ENDPOINT, { method: 'POST' });
      if (!response.ok) throw new Error(`Catalog import returned ${response.status}`);
      await response.json();
      return await loadCatalog({ fallbackOnError: false });
    } catch (error) {
      setState((current) => ({ ...current, isImporting: false, actionError: error.message }));
      throw error;
    }
  }, [loadCatalog]);

  const runGoogleSync = useCallback(async () => {
    setState((current) => ({ ...current, isImporting: true, actionError: null }));

    try {
      const response = await fetch(GOOGLE_SYNC_ENDPOINT, { method: 'POST' });
      if (!response.ok) throw new Error(`Google sync returned ${response.status}`);
      await response.json();
      return await loadCatalog({ fallbackOnError: false });
    } catch (error) {
      setState((current) => ({ ...current, isImporting: false, actionError: error.message }));
      throw error;
    }
  }, [loadCatalog]);

  useEffect(() => {
    // V natívnej aplikácii backend neexistuje — katalóg sa berie rovno
    // z pribaleného JSON-u (rýchlejší štart, žiadny neúspešný request).
    if (Capacitor.isNativePlatform()) {
      setState(createFallbackCatalog());
      return undefined;
    }

    const controller = new AbortController();

    loadCatalog({ signal: controller.signal, fallbackOnError: true }).catch(() => {});
    return () => controller.abort();
  }, [loadCatalog]);

  const value = useMemo(() => ({
    ...state,
    refreshCatalog,
    runImport,
    runGoogleSync,
  }), [refreshCatalog, runGoogleSync, runImport, state]);

  return (
    <CatalogContext.Provider value={value}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  return useContext(CatalogContext);
}

export { CATEGORY_ORDER };
