/* Rám appky: hlavička, stránka, navigácia, vrstvy a správanie telefónu.
   Pravidlá sú v rules/, stav v state/, obrazovky v screens/ a listy v layers/. */
import React, { Suspense, lazy, useEffect } from 'react';
import { ConfirmHost } from './shell/Confirm.jsx';
import { useShortcuts } from './hooks/useShortcuts.js';
import { useKeepAwake } from './native/keepAwake.js';
import { onAppBackground, registerBackHandler } from './native/platform.js';
import { flushSave, useCharacters } from './state/characters.js';
import { currentView, homeView, useView } from './state/home.js';
import { useSettings } from './state/settings.js';
import { navigate, rootOf } from './state/ui.js';
import Cover from './screens/Cover.jsx';
import Diary from './screens/Diary.jsx';
import Header from './shell/Header.jsx';
import ErrorBoundary from './shell/ErrorBoundary.jsx';
import LayerHost from './shell/LayerHost.jsx';
import Nav from './shell/Nav.jsx';
import ToastHost from './shell/ToastHost.jsx';
import { primeAudio } from './ui/sound.js';

const LOADERS = {
    party: () => import('./screens/Party.jsx'),
    fight: () => import('./screens/Fight.jsx'),
    journey: () => import('./screens/Journey.jsx'),
    books: () => import('./screens/Books.jsx'),
    zbozi: () => import('./screens/Goods.jsx'),
    talents: () => import('./screens/Talents.jsx'),
    spells: () => import('./screens/Spells.jsx'),
    rules: () => import('./screens/Rules.jsx'),
    weather: () => import('./screens/Weather.jsx'),
    chronicle: () => import('./screens/Chronicle.jsx'),
    stronghold: () => import('./screens/Stronghold.jsx'),
    characters: () => import('./screens/Characters.jsx'),
    settings: () => import('./screens/Settings.jsx')
};
const SCREENS = { sheet: Diary, ...Object.fromEntries(Object.entries(LOADERS).map(([view, load]) => [view, lazy(load)])) };

/* Späť: z knihy na policu, z inej stránky domov (do denníka, Vypravěč ku karte
   družiny), z domu von. */
const goBack = () => {
    const view = currentView();
    const home = homeView();
    if (view === home) return false;
    navigate(rootOf(view) === view ? home : rootOf(view));
    return true;
};

const App = () => {
    const view = useView();
    const empty = useCharacters(state => state.loaded && !state.char.id && Object.keys(state.saved).length === 0);
    const keepAwake = useSettings(settings => settings.keepAwake);
    const Screen = SCREENS[view] || Diary;
    const covered = empty && view === 'sheet';
    const watching = ['fight', 'journey', 'party'].includes(view);

    useShortcuts();
    useKeepAwake(keepAwake && watching);
    useEffect(() => registerBackHandler(goBack), []);
    useEffect(() => onAppBackground(flushSave), []);
    useEffect(() => {
        // Zvuk smie začať až po prvom dotyku.
        window.addEventListener('pointerdown', primeAudio, { once: true });
        const preload = () => Object.values(LOADERS).forEach(load => load().catch(() => {}));
        const idle = window.requestIdleCallback ? window.requestIdleCallback(preload, { timeout: 2000 }) : setTimeout(preload, 700);
        return () => {
            window.removeEventListener('pointerdown', primeAudio);
            (window.cancelIdleCallback || clearTimeout)(idle);
        };
    }, []);

    return (
        <>
            {covered ? <Cover /> : (
                <>
                    <Header />
                    <main className="main-content-layout">
                        <div key={view} className="fl-page">
                            <ErrorBoundary resetKey={view}><Suspense fallback={<div className="min-h-[70vh]" />}><Screen /></Suspense></ErrorBoundary>
                        </div>
                    </main>
                    <Nav />
                </>
            )}
            <LayerHost />
            <ToastHost />
            <ConfirmHost />
        </>
    );
};

export default App;
