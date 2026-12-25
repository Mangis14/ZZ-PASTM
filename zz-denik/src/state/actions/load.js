/* Přetížený (str. 37): pred behom v boji a pred každým pochodom Výdrž. Kto
   neuspeje, niečo odloží, ostane stáť, alebo ide ďalej za 1 bod Obratnosti. */
import { encumbrance } from '../../rules/encumbrance.js';
import { formatQty } from '../../utils/format.js';
import { getChar } from '../characters.js';
import { confirmAction } from '../confirm.js';
import { getSettings } from '../settings.js';
import { openRoll } from './rolls.js';
import { adjustAttribute } from './vitals.js';

const loadNow = () => encumbrance(getChar(), { countSupplies: getSettings().countSupplies });
export const isOverloaded = () => loadNow().over;

export const carryOn = (title, next) => {
    const { total, limit } = loadNow();
    openRoll({
        kind: 'skill', skill: 'endurance', activity: 'encumbered', title, resolveLabel: 'Vyhodnotit',
        description: `Neseš ${formatQty(total)} z ${formatQty(limit)}. Neúspěch: něco odložíš, zůstaneš stát, nebo jdeš dál za 1 zranění Obratnosti.`
    }, {
        onResolve: async (successes) => {
            if (successes > 0) { next(); return; }
            const go = await confirmAction({
                title: 'Náklad tě táhne k zemi', message: 'Dál můžeš jen za 1 zranění Obratnosti. Nebo zůstaň, něco odlož a zkus to znovu.',
                confirmLabel: 'Jít dál', cancelLabel: 'Zůstat'
            });
            if (go && !adjustAttribute('agility', -1, { reason: 'přetížení', merge: null }).broken) next();
        }
    });
};
