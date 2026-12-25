/* Čím sa varí. Na ohni pripraví Kuchař za čtvrtden k6 jedál, s lepším riadom viac;
   koľko, hovorí účinok veci v Zboží („uvařit za čtvrtden k6+2 jednotek jídla“). */
import { effectOf } from './tools.js';

const POT = /uvařit za čtvrtden (\d*)k6(?:\s*\+\s*(\d+))?/i;
const average = ({ dice, plus }) => dice * 3.5 + plus;

/* Najlepší riad, ktorý postava alebo jej zviera nesie. */
export const cookwareOf = (char, describe = effectOf) => (
    [...(char?.inventory || []), ...(char?.mounts || []).flatMap(mount => mount?.inventory || [])].flatMap(item => {
        const match = String((item?.name && describe(item)) || '').match(POT);
        return match ? [{ name: item.name, dice: Number(match[1]) || 1, plus: Number(match[2]) || 0 }] : [];
    }).reduce((best, pot) => (average(pot) > average(best) ? pot : best), { name: null, dice: 1, plus: 0 })
);

export const potText = ({ dice, plus }) => `${dice > 1 ? dice : ''}k6${plus ? `+${plus}` : ''}`;
