/* Nebezpečenstvá mimo boja (Příručka str. 111–115): pád, zima, jed, nemoc,
   topenie a tma. Čísla sú tu, hody a zápis robí state/actions/hazards.js. */
import { changeAttribute, getAttribute } from './attributes.js';
import { rollDie } from './dice.js';

/* Pád z aspoň troch metrov: útok toľkými kockami, koľko je metrov mínus 2. */
export const fallDice = (meters) => (Number(meters) >= 3 ? Math.floor(Number(meters)) - 2 : 0);

/* Kovová zbroj pri páde nechráni. */
export const isMetalArmor = (item) => /kroužk|plát|železn|ocel|šupin/i.test(String(item?.name || ''));

/* Kritické zranenie prináša len smrteľný jed, ostatné vyradia bez neho. */
export const POISONS = {
    deadly: { id: 'deadly', name: 'Smrtelný', attribute: 'strength', damageType: 'other', end: 'Kritické zranění se počítá jako netypické.' },
    paralyzing: { id: 'paralyzing', name: 'Ochromující', attribute: 'agility', damageType: 'none', end: 'Bez kritického zranění.' },
    sleeping: { id: 'sleeping', name: 'Uspávací', attribute: 'wits', damageType: 'none', end: 'Usneš na k6 hodin, bez kritického zranění.' },
    hallucinogenic: { id: 'hallucinogenic', name: 'Halucinogenní', attribute: 'empathy', damageType: 'none', end: 'Bez kritického zranění.' }
};

/* Sila proti tebe sa hádže kockami vlastnosti: počet ⚔. */
export const rollThreat = (dice, random) => {
    const values = Array.from({ length: Math.max(0, Math.floor(Number(dice) || 0)) }, () => rollDie(6, random));
    return { values, successes: values.filter(value => value === 6).length };
};

/* Jed vyhrá, keď má viac ⚔ než ty; pri rovnosti platí obmedzený účinok. */
export const poisonOutcome = (threat, yours) => (threat > yours ? 'full' : 'limited');
/* Nemoc odoženieš, len keď ti po odčítaní jej ⚔ aspoň jeden zostane. */
export const diseaseResisted = (threat, yours) => yours - threat >= 1;

export const createAffliction = (kind, { type = null, potency = 3, day = 1 } = {}) => ({
    id: `${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, kind, type, potency, day
});
export const afflictionsOf = (char, kind) => (Array.isArray(char?.afflictions) ? char.afflictions : []).filter(item => !kind || item.kind === kind);
/* Čtvrtden trvá dlhšie než ktorýkoľvek jed: kto nedostal protijed, toho medzitým
   vyradí. `pain` = koľko Síly to stálo. */
export const poisonRunsOut = (char) => {
    const list = afflictionsOf(char, 'poison').map(({ type }) => POISONS[type]).filter(Boolean);
    if (list.length === 0) return { char, notes: [], fallen: null, pain: 0 };
    let next = { ...char, afflictions: afflictionsOf(char).filter(item => item.kind !== 'poison') };
    const felled = list.filter(poison => {
        const { current } = getAttribute(next, poison.attribute);
        next = changeAttribute(next, poison.attribute, -current).char;
        return current > 0;
    });
    return {
        char: next,
        notes: felled.map(poison => `${poison.name.toLocaleLowerCase('cs')} jed tě vyřadil`),
        fallen: felled[0] || null,
        pain: felled.some(poison => poison.attribute === 'strength') ? getAttribute(char, 'strength').current : 0
    };
};
export const isSick = (char) => afflictionsOf(char, 'disease').length > 0;
