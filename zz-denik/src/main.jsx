import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app.jsx';
import ErrorBoundary from './shell/ErrorBoundary.jsx';
import { CatalogProvider } from './context/CatalogContext.jsx';
import { watchKeyboard } from './native/keyboard.js';
import { initLaunch } from './native/launch.js';
import { keepOffline } from './native/offline.js';
import { initNativePlatform } from './native/platform.js';
import { watchTextZoom } from './native/textZoom.js';
import { initParty } from './state/actions/party.js';
import { followOtherWindows, loadCharacters } from './state/characters.js';
import './state/theme.js';
import './index.css';

initNativePlatform();
loadCharacters();
followOtherWindows();
initParty();
initLaunch();
watchKeyboard();
watchTextZoom();
keepOffline();

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <ErrorBoundary whole>
            <CatalogProvider>
                <App />
            </CatalogProvider>
        </ErrorBoundary>
    </React.StrictMode>
);
