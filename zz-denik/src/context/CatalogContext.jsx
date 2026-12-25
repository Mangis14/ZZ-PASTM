import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';

import { CATEGORY_ORDER, createCatalogFromApi, createEmptyCatalog, unpackCatalog } from './catalogModel.js';
import { polishCatalog } from './polishCatalog.js';
import { learnEffects } from '../rules/tools.js';

/* Katalógový backend (backend/server.js) je voliteľný nástroj na vývoj.
   Appka ho volá len pri zapnutom VITE_CATALOG_API (`npm run dev:api`),
   v natívnej aplikácii nikdy. Inak sa používa len pribalený katalóg. */
const API_FLAG = String(import.meta.env.VITE_CATALOG_API ?? '').trim().toLowerCase();
export const CATALOG_API_ENABLED = !['', '0', 'false', 'off', 'no'].includes(API_FLAG)
  && !Capacitor.isNativePlatform();

const BOOTSTRAP_ENDPOINT = '/api/catalog/bootstrap';
const IMPORT_ENDPOINT = '/api/admin/import';
const GOOGLE_SYNC_ENDPOINT = '/api/admin/sync-google';
const API_DISABLED_MESSAGE = 'Backend katalogu není zapnutý (VITE_CATALOG_API).';

/* Pribalený katalóg je v samostatnom chunku (virtuálny modul zo
   scripts/runtimeCatalog.js), aby sa Denník vykreslil skôr. Chunk je súčasťou
   buildu aj APK, takže funguje offline. Promise sa zdieľa medzi volaniami. */
let bundledCatalogPromise = null;
function loadBundledPayload() {
  if (!bundledCatalogPromise) {
    bundledCatalogPromise = import('virtual:zz-catalog')
      .then((module) => module.default)
      .catch((error) => {
        bundledCatalogPromise = null;
        throw error;
      });
  }
  return bundledCatalogPromise;
}

/* Hotový katalóg; pravidlá výstroja si z neho rovno prečítajú účinky vecí. */
const opened = (catalog) => {
  learnEffects(catalog.allItems);
  return catalog;
};

/* API payload bez kúziel doplní kúzlami z pribaleného katalógu. */
const withSpells = async (payload) => (payload.spells ? payload : { ...payload, spells: (await loadBundledPayload()).spells });

const noopAsync = async () => null;

const CatalogContext = createContext({
  ...createEmptyCatalog(),
  apiEnabled: CATALOG_API_ENABLED,
  refreshCatalog: noopAsync,
  runImport: noopAsync,
  runGoogleSync: noopAsync,
});

export function CatalogProvider({ children }) {
  const [state, setState] = useState(() => createEmptyCatalog());

  const showBundled = useCallback(async (extra = {}) => {
    const payload = await loadBundledPayload();
    const nextState = opened(unpackCatalog(payload, extra));
    setState(nextState);
    return nextState;
  }, []);

  const loadCatalog = useCallback(async ({ signal, fallbackOnError = false } = {}) => {
    if (!CATALOG_API_ENABLED) return showBundled();

    setState((current) => ({ ...current, isLoading: true, error: null, actionError: null }));

    try {
      const response = await fetch(BOOTSTRAP_ENDPOINT, { signal });
      if (!response.ok) throw new Error(`Catalog API returned ${response.status}`);
      const payload = await withSpells(await response.json());
      if (signal?.aborted) return null;
      const nextState = opened(polishCatalog(createCatalogFromApi(payload)));
      setState(nextState);
      return nextState;
    } catch (error) {
      if (error.name === 'AbortError') return null;
      if (fallbackOnError) return showBundled({ error: error.message });
      setState((current) => ({ ...current, isLoading: false, error: error.message }));
      throw error;
    }
  }, [showBundled]);

  const refreshCatalog = useCallback(() => loadCatalog({ fallbackOnError: false }), [loadCatalog]);

  const runAdminAction = useCallback(async (endpoint, label) => {
    if (!CATALOG_API_ENABLED) {
      setState((current) => ({ ...current, actionError: API_DISABLED_MESSAGE }));
      throw new Error(API_DISABLED_MESSAGE);
    }

    setState((current) => ({ ...current, isImporting: true, actionError: null }));

    try {
      const response = await fetch(endpoint, { method: 'POST' });
      if (!response.ok) throw new Error(`${label} returned ${response.status}`);
      await response.json();
      return await loadCatalog({ fallbackOnError: false });
    } catch (error) {
      setState((current) => ({ ...current, isImporting: false, actionError: error.message }));
      throw error;
    }
  }, [loadCatalog]);

  const runImport = useCallback(() => runAdminAction(IMPORT_ENDPOINT, 'Catalog import'), [runAdminAction]);
  const runGoogleSync = useCallback(() => runAdminAction(GOOGLE_SYNC_ENDPOINT, 'Google sync'), [runAdminAction]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const fail = (error) => {
      if (active) setState((current) => ({ ...current, isLoading: false, error: error.message }));
    };

    if (CATALOG_API_ENABLED) {
      // Pribalený katalóg ukážeme hneď; odpoveď API ho po načítaní nahradí.
      loadBundledPayload()
        .then((payload) => {
          if (!active) return;
          setState((current) => (current.isReady ? current : opened(unpackCatalog(payload, { isLoading: true }))));
        })
        .catch(() => {});
      loadCatalog({ signal: controller.signal, fallbackOnError: true }).catch(fail);
    } else {
      loadBundledPayload()
        .then((payload) => {
          if (active) setState(opened(unpackCatalog(payload)));
        })
        .catch(fail);
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [loadCatalog]);

  const value = useMemo(() => ({
    ...state,
    apiEnabled: CATALOG_API_ENABLED,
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
