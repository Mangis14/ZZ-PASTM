/* Zima, jed, nemoc, pád, voda a tma: hod aj následky na jedno ťuknutie. */
import { changeAttribute } from '../../rules/attributes.js';
import { getTalentRank } from '../../utils/talents.js';
import { afflictionsOf, createAffliction, diseaseResisted, poisonOutcome, POISONS } from '../../rules/hazards.js';
import { buzz } from '../../native/haptics.js';
import { getChar, updateChar } from '../characters.js';
import { logEvent } from '../chronicle.js';
import { toast } from '../ui.js';
import { openRoll } from './rolls.js';
import { adjustAttribute } from './vitals.js';

/* Zima, nemoc a topenie nemajú kritické zranenie, len vlastné následky (str. 109). */
const hurt = (attribute, amount, reason, { damageType = 'none', note } = {}) => adjustAttribute(attribute, -amount, { reason, damageType, note, merge: null });
const poisonHurt = (poison, full) => hurt(poison.attribute, 1, 'jed', { damageType: poison.damageType, note: full ? poison.end : undefined });

/* Neúspech pri odolávaní zime: Prochladlý a hneď −1 Síla a −1 Bystrost. */
export const getCold = () => {
    updateChar(char => ({ ...char, conditions: { ...char.conditions, cold: true } }), { label: 'Prochladlý' });
    logEvent('condition', 'Prochladlý');
    buzz('warning');
    hurt('strength', 1, 'zima');
    hurt('wits', 1, 'zima');
};
/* Teplokrevný I hádže len na polovicu hodov: po každom hodenom jeden vynechá. */
const setColdRolled = (coldRolled, options) => updateChar(char => ({ ...char, talentState: { ...char.talentState, coldRolled } }), options);
export const resistCold = ({ title = 'Odolat zimě', difficulty = 0, then } = {}) => {
    const warm = getTalentRank(getChar(), 'teplokrevny') > 0;
    if (warm && getChar().talentState?.coldRolled) {
        setColdRolled(false, { label: 'Teplokrevný' });
        logEvent('talent', 'Teplokrevný – tenhle hod na zimu vynechán');
        toast('Teplokrevný: házíš jen každý druhý hod na zimu, tenhle vynecháváš.');
        then?.();
        return;
    }
    openRoll({
        kind: 'skill', skill: 'endurance', activity: 'cold', title, difficulty,
        description: 'Neúspěch: jsi Prochladlý a hned ztratíš 1 Sílu a 1 Bystrost. Deka nebo plášť přidají kostky vybavení.', resolveLabel: 'Vyhodnotit'
    }, {
        onThrow: () => { if (warm) setColdRolled(true, { merge: 'cold' }); },
        onResolve: (successes) => {
            if (successes > 0) toast('Zima tě nedostala.');
            else getCold();
            then?.();
        }
    });
};

/* --- Jed ------------------------------------------------------------------ */

export const applyPoison = (type, outcome, potency) => {
    const poison = POISONS[type];
    const full = outcome === 'full';
    const { after } = poisonHurt(poison, full);
    logEvent('injury', `${poison.name} jed (účinnost ${potency}) – ${full ? 'plný účinek' : 'jen 1 zranění'}`);
    if (!full) {
        toast('Jed tě jen oslabil: 1 zranění.', 'info');
        return;
    }
    // Hneď prvé zranenie vyradilo, ďalej už jed nemá čo brať.
    if (after === 0) return;
    updateChar(char => ({ ...char, afflictions: [...afflictionsOf(char), createAffliction('poison', { type, potency, day: Number(char.day) || 1 })] }), { label: 'Jed' });
    buzz('error');
    toast('Jed má plný účinek: každé kolo 1 zranění, dokud nepadneš nebo nevypiješ protijed.', 'error');
};
export const resistPoison = ({ type, potency, threat }) => openRoll({
    kind: 'skill', skill: 'endurance', activity: 'disease', title: 'Odolat jedu', needed: Math.max(1, threat),
    description: `Jed hodil ${threat} ⚔. Když jich máš aspoň tolik, utržíš jen 1 zranění.`, resolveLabel: 'Vyhodnotit'
}, { onResolve: (successes) => applyPoison(type, poisonOutcome(threat, successes), potency) });

export const cureAffliction = (id, reason = 'pryč') => {
    const found = afflictionsOf(getChar()).find(item => item.id === id);
    updateChar(char => ({ ...char, afflictions: afflictionsOf(char).filter(item => item.id !== id) }), { label: found?.kind === 'disease' ? 'Nemoc' : 'Jed' });
    if (found) logEvent('heal', `${found.kind === 'disease' ? 'Nemoc' : `${POISONS[found.type]?.name || ''} jed`} – ${reason}`);
};

/* Ubehlo kolo: jed si vezme svoje; keď vlastnosť padne, prestane účinkovať. */
export const tickPoison = (only = null) => {
    afflictionsOf(getChar(), 'poison').filter(({ id }) => !only || id === only).forEach(affliction => {
        const poison = POISONS[affliction.type];
        if (!poison) return;
        const { after } = poisonHurt(poison, true);
        if (after === 0) cureAffliction(affliction.id, `vyřazen. ${poison.end}`);
    });
};

/* --- Nemoc ---------------------------------------------------------------- */

const fallSick = (potency) => {
    updateChar(char => ({ ...char, afflictions: [...afflictionsOf(char).filter(item => item.kind !== 'disease'), createAffliction('disease', { potency, day: Number(char.day) || 1 })] }), { label: 'Nemoc' });
    logEvent('injury', `Nakazil ses (nakažlivost ${potency})`);
    buzz('error');
    toast('Nakazil ses. Nemoc propukne zítra: 1 zranění Síly i Obratnosti.', 'error');
};
export const resistDisease = ({ potency, threat, affliction = null }) => openRoll({
    kind: 'skill', skill: 'endurance', activity: 'disease', title: 'Hod na nemoc', needed: threat + 1,
    description: `Nemoc hodila ${threat} ⚔. Potřebuješ aspoň o jeden víc. Léčitel může hodit na Léčení místo tebe.`, resolveLabel: 'Vyhodnotit'
}, {
    onResolve: (successes) => {
        if (diseaseResisted(threat, successes)) {
            if (affliction) cureAffliction(affliction.id, 'uzdravil ses');
            toast(affliction ? 'Uzdravil ses!' : 'Nemoc tě minula.');
            return;
        }
        if (!affliction) { fallSick(potency); return; }
        hurt('strength', 1, 'nemoc');
        hurt('agility', 1, 'nemoc');
        logEvent('injury', 'Nemoc se zhoršila');
    }
});

/* Deň po nákaze nemoc prepukne; ďalej sa hádže raz denne. */
export const breakOutDisease = (char, day) => {
    const fresh = afflictionsOf(char, 'disease').filter(item => item.day === day - 1);
    if (fresh.length === 0) return { char, sick: afflictionsOf(char, 'disease').length > 0, hit: false };
    const first = changeAttribute(char, 'strength', -1);
    const second = changeAttribute(first.char, 'agility', -1);
    return { char: second.char, sick: true, hit: true, pain: first.before - first.after, broken: first.broken ? 'strength' : second.broken ? 'agility' : null };
};

/* --- Voda a tma ----------------------------------------------------------- */

export const treadWater = () => openRoll({
    kind: 'skill', skill: 'endurance', title: 'Udržet se nad vodou', resolveLabel: 'Vyhodnotit',
    description: 'Jednou za směnu, v kovové zbroji každé kolo. Neúspěch: jdeš ke dnu.'
}, { onResolve: (successes) => toast(successes > 0 ? 'Držíš se nad hladinou.' : 'Jdeš ke dnu. Každé kolo zadržuj dech.', successes > 0 ? 'success' : 'error') });
export const holdBreath = () => openRoll({
    kind: 'skill', skill: 'endurance', title: 'Zadržet dech', resolveLabel: 'Vyhodnotit',
    description: 'Pod vodou každé kolo. Neúspěch: topíš se a ztratíš 1 Sílu. Vyřazený tonoucí umírá za k6 minut.'
}, { onResolve: (successes) => { if (successes > 0) toast('Vydržel jsi.'); else hurt('strength', 1, 'topení', { note: 'Topíš se: do k6 minut zemřeš, když tě nikdo nevytáhne.' }); } });
export const runInDark = () => openRoll({
    kind: 'skill', skill: 'move', title: 'Běžet ve tmě', resolveLabel: 'Vyhodnotit',
    description: 'V úplné tmě a bez nočního vidění. Neúspěch: 1 zranění Síly.'
}, { onResolve: (successes) => { if (successes > 0) toast('Doběhl jsi celý.'); else hurt('strength', 1, 'náraz ve tmě', { damageType: 'blunt' }); } });
export const scoutInDark = () => openRoll({
    kind: 'skill', skill: 'scouting', title: 'Najít cíl ve tmě',
    description: 'Než ve tmě zaútočíš na délku paže. Nestojí to akci. Střílet jde nejdál na krátkou vzdálenost a s −2.'
});
