/* Zvieratá: ochromenie po nútenom pochode, umieranie a ich zranenia. */
import { mountName } from '../../rules/mounts.js';
import { buzz } from '../../native/haptics.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { toast } from '../ui.js';
import { openRoll } from './rolls.js';

export const setMounts = (change, label = 'Zvířata') => updateChar(char => ({ ...char, mounts: change(char.mounts || []) }), { label, merge: 'mounts' });
export const patchMount = (index, patch) => setMounts(mounts => mounts.map((mount, position) => (position === index ? { ...mount, ...patch } : mount)));

/* Nútený pochod v sedle sa nepodaril: zviera ochromelo a dnes ďalej nejde (str. 147). */
export const lameMount = (index) => {
    const name = mountName(getChar().mounts?.[index]);
    updateChar(char => ({
        ...char,
        journey: { ...char.journey, mounted: false },
        mounts: char.mounts.map((mount, position) => (position === index ? { ...mount, lame: true } : mount))
    }), { label: name });
    logEvent('injury', `${name} kulhá po nuceném pochodu`);
    buzz('error');
    return name;
};

const care = (index, { title, description, saved, lost, heal }) => openRoll({
    kind: 'skill', skill: 'animalHandling', title, description, resolveLabel: 'Vyhodnotit'
}, {
    onResolve: (successes) => {
        const name = mountName(getChar().mounts?.[index]);
        if (successes > 0) {
            patchMount(index, heal);
            logEvent('heal', `${name}: ${saved}`);
            toast(`${name} ${saved}.`);
        } else {
            patchMount(index, { lost: true });
            logEvent('injury', `${name}: ${lost}`);
            toast(`${name} ${lost}.`, 'error');
        }
    }
});
export const treatLame = (index) => care(index, {
    title: 'Postavit zvíře na nohy', description: 'Jeden pokus. Úspěch: zítra může zase jít. Neúspěch: už mu není pomoci.',
    saved: 'se zítra zase postaví na nohy', lost: 'už se nepostaví', heal: { lame: 'healing' }
});
export const saveMount = (index) => care(index, {
    title: 'Zachránit zvíře', description: 'Do hodiny od chvíle, kdy mu Síla klesla na nulu. Neúspěch: zvíře umírá.',
    saved: 'přežije', lost: 'umírá, pomoc přišla pozdě', heal: { strength: 1 }
});
