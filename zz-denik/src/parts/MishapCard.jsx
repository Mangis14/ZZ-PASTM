/* Nehoda: text a tlačidlá, ktoré jej následky rovno zapíšu. */
import React, { useState } from 'react';
import { ATTRIBUTE_BY_ID, CONDITION_BY_ID, SKILLS } from '../rules/attributes.js';
import { findCritical } from '../rules/criticals.js';
import { rollThreat } from '../rules/hazards.js';
import { recordCritical } from '../state/actions/combat.js';
import { resistCold } from '../state/actions/hazards.js';
import { openRoll } from '../state/actions/rolls.js';
import { adjustAttribute, SUPPLY_BY_ID, stepSupply } from '../state/actions/vitals.js';
import { getChar, updateChar } from '../state/characters.js';
import { logEvent } from '../state/chronicle.js';
import { openLayer, toast } from '../state/ui.js';
import DiceRow, { useDiceRow } from './DiceRow.jsx';
import { Button, cx } from '../ui/kit.jsx';
import { Check, Crown, Dices, HeartPulse, Minus, Skull, Snowflake } from '../ui/icons.jsx';

/* Zoznam krokov, ktoré nehoda žiada. Krok = { id, label, icon, run }. */
const stepsFor = ({ entry, extra }, attack) => {
    const effects = entry?.effects || {};
    const steps = [];
    if (effects.damage) {
        const list = Object.entries(effects.damage);
        steps.push({
            id: 'damage', icon: Minus, label: `Odečíst ${list.map(([id, amount]) => `${amount} ${ATTRIBUTE_BY_ID[id].accusative}`).join(' a ')}`,
            run: () => list.forEach(([id, amount]) => adjustAttribute(id, -amount, { reason: entry.title.toLocaleLowerCase('cs'), damageType: 'other', merge: null }))
        });
    }
    if (effects.conditions) {
        steps.push({
            id: 'conditions', icon: Check, label: `Zapsat stav: ${effects.conditions.map(id => CONDITION_BY_ID[id].name.toLocaleLowerCase('cs')).join(', ')}`,
            run: () => {
                updateChar(char => ({ ...char, conditions: { ...char.conditions, ...Object.fromEntries(effects.conditions.map(id => [id, true])) } }), { label: entry.title });
                logEvent('condition', `${effects.conditions.map(id => CONDITION_BY_ID[id].name).join(', ')} – ${entry.title}`);
            }
        });
    }
    if (effects.supplies) {
        steps.push({
            id: 'supplies', icon: Minus, label: `${Object.keys(effects.supplies).map(id => SUPPLY_BY_ID[id].name).join(', ')}: o stupeň dolů`,
            run: () => Object.entries(effects.supplies).forEach(([id, delta]) => { stepSupply(id, delta); logEvent('supply', `${SUPPLY_BY_ID[id].name} o stupeň dolů – ${entry.title}`); })
        });
    }
    if (effects.crit) steps.push({ id: 'crit', icon: Skull, label: 'Hodit kritické zranění', run: () => openLayer('critical', { table: effects.crit }) });
    if (effects.critFixed) {
        const injury = findCritical(effects.critFixed.table, effects.critFixed.roll);
        steps.push({ id: 'critFixed', icon: Skull, label: `Zapsat zranění: ${injury?.effect}`, run: () => { recordCritical(injury); toast(`${injury.effect} – zapsáno.`, 'info'); } });
    }
    if (effects.attack) steps.push({ id: 'attack', icon: Dices, label: `Útok ${effects.attack.dice} kostkami`, run: () => attack(effects.attack), keep: true });
    if (effects.cold) steps.push({ id: 'cold', icon: Snowflake, label: 'Hodit proti zimě', run: () => resistCold() });
    if (typeof effects.roll === 'string') {
        steps.push({
            id: 'roll', icon: Dices, label: `Hodit na ${SKILLS[effects.roll].name}`,
            run: () => openRoll({ kind: 'skill', skill: effects.roll, title: entry.title, description: entry.text }, {
                onResolve: (successes) => {
                    if (successes > 0 || !effects.failDamage) return;
                    Object.entries(effects.failDamage).forEach(([id, amount]) => adjustAttribute(id, -amount, { reason: entry.title.toLocaleLowerCase('cs'), damageType: 'other', merge: null }));
                }
            }),
            keep: true
        });
    }
    if (effects.disease) {
        const known = Number(effects.disease);
        steps.push({ id: 'disease', icon: HeartPulse, label: 'Hod na nemoc', run: () => openLayer('hazard', { kind: 'disease', potency: known || 7 }) });
    }
    if (effects.reputation) {
        steps.push({
            id: 'reputation', icon: Crown, label: `Reputace +${effects.reputation}`,
            run: () => { updateChar(char => ({ ...char, reputation: (Number(char.reputation) || 0) + effects.reputation }), { label: 'Reputace' }); logEvent('note', `Reputace +${effects.reputation}`); }
        });
    }
    return { steps, extra: extra ? `${extra} ${effects.roll?.label || ''}`.trim() : '' };
};

const MishapCard = ({ result, dark = false }) => {
    const [used, setUsed] = useState({});
    const [hit, setHit] = useState(null);
    const row = useDiceRow();
    const { entry } = result;
    if (!entry) return null;

    const attack = async (info) => {
        const { values, successes } = rollThreat(info.dice);
        await row.roll(values, { kind: 'negative' });
        const damage = successes > 0 ? (info.damage || 1) + successes - 1 : 0;
        setHit({ damage });
        if (damage > 0) openLayer('hit', { attribute: info.attribute, damage, damageType: info.table || 'other' });
    };
    const { steps, extra } = stepsFor(result, attack);
    const fatal = entry.effects?.fatal;
    return (
        <div className={cx('animate-stamp-in p-3.5 cut-block-alt', fatal ? 'bg-black text-[#f7e7cd]' : dark ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-[#8f2416] text-[#fbeee0]')}>
            <p className="flex items-baseline gap-2.5"><b className="font-display text-[26px] font-bold leading-none opacity-75">{result.value}</b><b className="font-display text-[26px] font-semibold leading-[1.05]">{entry.title}</b></p>
            <p className="mt-1.5 text-[15.5px] leading-snug">{entry.text}{extra && <b> Padlo: {extra}.</b>}</p>
            {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} size={40} className="mt-3" />}
            {hit && !row.rolling && <p className="mt-1 text-center text-[15px] font-bold">{hit.damage > 0 ? `Zásah za ${hit.damage}.` : 'Útok minul.'}</p>}
            {steps.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2">
                    {steps.map(step => (
                        <Button key={step.id} kind="onDark" icon={used[step.id] ? Check : step.icon} disabled={Boolean(used[step.id]) && !step.keep} onClick={() => { setUsed(current => ({ ...current, [step.id]: true })); step.run(); }}>{used[step.id] && !step.keep ? 'Zapsáno' : step.label}</Button>
                    ))}
                </div>
            )}
            {fatal && <p className="mt-2 text-[14px] font-bold">Rozhodněte s Vypravěčem, co bude dál. Deník {getChar().name || 'postavy'} zůstane uložený.</p>}
        </div>
    );
};

export default MishapCard;
