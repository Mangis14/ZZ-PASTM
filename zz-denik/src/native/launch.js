/* Ako sa dá appka otvoriť zvonka: skratky z plochy (kocky, boj, výprava, hľadanie)
   a pozvánka do družiny. Appka dostane adresu (com.zz.denik2://boj), web má skratku
   za otáznikom (?otevrit=boj) a pozvánku za mriežkou (#pozvanka=…). */
import { App as CapacitorApp } from '@capacitor/app';
import { readInvite } from '../party/code.js';
import { getChar } from '../state/characters.js';
import { isActive } from '../state/party.js';
import { closeLayer, getUi, navigate, openLayer } from '../state/ui.js';
import { isNativePlatform } from './platform.js';

const closeAll = () => getUi().layers.forEach(layer => closeLayer(layer.id));
const page = (view) => (options) => {
    closeAll();
    if (getUi().view !== view) navigate(view, options);
};
const TARGETS = new Map([
    ['kostky', () => openLayer('quick')],
    ['hledat', () => openLayer('search')],
    ['boj', page('fight')],
    ['vyprava', page('journey')]
]);

const open = (name, options) => {
    const target = TARGETS.get(name);
    // Bez postavy aj bez družiny je na obrazovke obálka a niet čo otvoriť.
    if (typeof target === 'function' && (getChar().id || isActive())) target(options);
};
/* Pozvánka sa otvorí aj tomu, kto ešte žiadnu postavu nemá. */
const invited = (address) => {
    if (!readInvite(address)) return false;
    closeAll();
    openLayer('join', { text: address });
    return true;
};
/* Tajomstvo z adresy hneď zmizne, aby neostalo v histórii ani na snímke obrazovky. */
const readHash = () => {
    if (!location.hash.startsWith('#pozvanka=')) return;
    const address = location.href;
    history.replaceState(null, '', location.pathname + location.search);
    invited(address);
};

export const initLaunch = () => {
    if (isNativePlatform) {
        CapacitorApp.addListener('appUrlOpen', ({ url }) => {
            const address = String(url || '');
            if (!invited(address)) open(address.split('://')[1]?.replace(/[/?].*$/, ''));
        });
        return;
    }
    window.addEventListener('hashchange', readHash);
    const target = new URLSearchParams(location.search).get('otevrit');
    if (target) {
        history.replaceState(null, '', location.pathname + location.hash);
        open(target, { instant: true });
    }
    readHash();
};
