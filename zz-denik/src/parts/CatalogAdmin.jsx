/* Katalóg pri vývoji (`npm run dev:api`): odkiaľ sú ceny a pravidlá vecí a ich
   nové načítanie z dokumentov. Hráč túto časť nikdy neuvidí. */
import React from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { toast } from '../state/ui.js';
import { Button, Hint, Section } from '../ui/kit.jsx';
import { Database, Download, RefreshCw, Server } from '../ui/icons.jsx';

const CatalogAdmin = () => {
    const { source, generatedAt, allItems, isLoading, isImporting, error, actionError, refreshCatalog, runImport, runGoogleSync } = useCatalog();
    const busy = isLoading || isImporting;
    const run = (action, done) => () => action().then(() => toast(done)).catch(() => {});
    const problem = actionError || error;
    return (
        <Section title="Katalog (vývoj)" icon={Database}>
            <p className="text-[16px] font-bold">{source === 'api' ? 'Z backendu' : 'Vestavěný katalog'} · {allItems.length} věcí</p>
            <Hint>{busy ? 'Pracuju…' : generatedAt ? `Vytvořen ${new Date(generatedAt).toLocaleString('cs')}` : 'Backend neodpovídá? Spusť npm run backend:dev.'}</Hint>
            {problem && <p role="alert" className="mt-1.5 text-[14.5px] font-bold leading-snug text-fl-blood">{problem}</p>}
            <div className="mt-2.5 flex flex-wrap gap-2">
                <Button kind="paper" icon={RefreshCw} className="flex-1" disabled={busy} onClick={run(refreshCatalog, 'Katalog je načtený znovu.')}>Obnovit</Button>
                <Button kind="paper" icon={Download} className="flex-1" disabled={busy} onClick={run(runImport, 'Import hotový.')}>Import</Button>
                <Button kind="paper" icon={Server} className="flex-1" disabled={busy} onClick={run(runGoogleSync, 'Dokumenty z Google Drive jsou načtené.')}>Google Sync</Button>
            </div>
        </Section>
    );
};

export default CatalogAdmin;
