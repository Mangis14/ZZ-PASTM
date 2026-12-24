/* Rýchly hod: šestnásť dovedností na dosah palca, posledné hody, voľná hŕstka
   a samostatné kocky. */
import React, { useState } from 'react';
import { ATTRIBUTES, SKILLS, getAttribute } from '../rules/attributes.js';
import { rollDie } from '../rules/dice.js';
import { useChar, useHasChar } from '../state/characters.js';
import { openPool, openRoll, recentRolls } from '../state/actions/rolls.js';
import { openAttack, openDodge, openParry } from '../state/actions/combat.js';
import { SUPPLIES } from '../state/actions/vitals.js';
import { logEvent } from '../state/chronicle.js';
import { isEmptyItem } from '../utils/gear.js';
import { ACTION_BY_ID } from '../rules/combat.js';
import { attackTypesFor } from '../rules/weapons.js';
import { diceFor } from '../parts/WeaponCard.jsx';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import SupplyRow from '../parts/SupplyRow.jsx';
import { ATTRIBUTE_BLOCK } from '../screens/diary/AttributeBoard.jsx';
import { ATTRIBUTE_ICON } from '../shell/Header.jsx';
import { DieChip } from '../ui/FlatDie.jsx';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Segmented, Stepper, cx } from '../ui/kit.jsx';
import { Dices, RotateCcw } from '../ui/icons.jsx';

const LOOSE = [{ id: 'd6', label: 'k6', sides: 6 }, { id: 'd8', label: 'k8', sides: 8 }, { id: 'd10', label: 'k10', sides: 10 }, { id: 'd12', label: 'k12', sides: 12 }, { id: 'd66', label: 'k66', sides: 6 }];

const recentLabel = ({ request }, char) => {
    if (request.kind === 'attack') return `${ACTION_BY_ID[request.attack]?.name || 'Útok'}${request.weaponIndex !== null && request.weaponIndex !== undefined && char.weapons?.[request.weaponIndex]?.name ? `: ${char.weapons[request.weaponIndex].name}` : ''}`;
    if (request.kind === 'parry') return 'Odražení';
    if (request.kind === 'dodge') return 'Úhyb';
    return request.title || SKILLS[request.skill]?.name || ATTRIBUTES.find(attribute => attribute.id === request.attribute)?.name;
};
const repeat = ({ request }) => {
    if (request.kind === 'attack') return openAttack(request);
    if (request.kind === 'parry') return openParry(request);
    if (request.kind === 'dodge') return openDodge(request);
    return openRoll(request);
};

const Skills = ({ close }) => {
    const char = useChar();
    return (
        <div className="grid grid-cols-2 gap-2">
            {ATTRIBUTES.map(attribute => {
                const Icon = ATTRIBUTE_ICON[attribute.id];
                const { current, max } = getAttribute(char, attribute.id);
                return (
                    <div key={attribute.id} className={cx('dark min-w-0 p-1 text-[#fdf3dd] cut-block', ATTRIBUTE_BLOCK[attribute.id])}>
                        <button type="button" onClick={() => { tap(); close(() => openRoll({ kind: 'skill', attribute: attribute.id, title: attribute.name })); }} className="press flex min-h-[38px] w-full items-center gap-1.5 px-1.5 text-left">
                            <Icon size={18} className="shrink-0 opacity-85" /><span className="min-w-0 flex-1 truncate font-display text-[calc(19px/var(--text-zoom,1))] font-semibold leading-none">{attribute.name}</span><span className="font-display text-[19px] font-bold leading-none">{current}<span className="text-[13px] opacity-80">/{max}</span></span>
                        </button>
                        {attribute.skills.map(id => (
                            <button key={id} type="button" onClick={() => { tap('medium'); close(() => openRoll({ kind: 'skill', skill: id })); }} className="press flex min-h-[44px] w-full items-center justify-between gap-1 border-t border-current/20 px-1.5 text-left">
                                <span className="min-w-0 truncate text-[16px] font-bold leading-none">{SKILLS[id].name}</span>
                                <b className="font-display text-[21px] font-semibold leading-none">{diceFor(char, { kind: 'skill', skill: id })}</b>
                            </button>
                        ))}
                    </div>
                );
            })}
        </div>
    );
};

const FreePool = ({ close }) => {
    const [pool, setPool] = useState({ base: 3, skill: 0, gear: 0, d8: 0, d10: 0, d12: 0 });
    const set = (key) => (value) => setPool(current => ({ ...current, [key]: value }));
    const total = Object.values(pool).reduce((sum, value) => sum + value, 0);
    const rows = [['base', 'Vlastnost', 'base', 6], ['skill', 'Dovednost', 'skill', 6], ['gear', 'Vybavení', 'gear', 6], ['d8', 'Artefakt k8', 'artifact', 8], ['d10', 'Artefakt k10', 'artifact', 10], ['d12', 'Artefakt k12', 'artifact', 12]];
    return (
        <>
            {rows.map(([key, label, kind, sides]) => (
                <div key={key} className="flex items-center gap-3 border-b border-fl-border/45">
                    <DieChip kind={kind} sides={sides} size={28} />
                    <span className="min-w-0 flex-1 text-[16.5px] font-bold">{label}</span>
                    <Stepper label={label} value={pool[key]} max={sides === 6 ? 20 : 3} onChange={set(key)} />
                </div>
            ))}
            <Button kind="ember" size="lg" icon={Dices} className="mt-3 w-full" disabled={total < 1} onClick={() => close(() => openPool({ title: 'Volný hod', base: pool.base, skill: pool.skill, gear: pool.gear, artifacts: [...Array(pool.d8).fill(8), ...Array(pool.d10).fill(10), ...Array(pool.d12).fill(12)] }))}>Hodit {total} {total === 1 ? 'kostkou' : 'kostkami'}</Button>
        </>
    );
};

const Loose = () => {
    const row = useDiceRow();
    const played = useHasChar();
    const [count, setCount] = useState(1);
    const [last, setLast] = useState(null);
    const roll = async (die) => {
        const values = Array.from({ length: die.id === 'd66' ? 2 : count }, () => rollDie(die.sides));
        setLast(null);
        await row.roll(values, { kind: die.sides === 6 ? 'number' : 'artifact', sides: die.sides });
        const result = die.id === 'd66' ? values.join('') : values.reduce((sum, value) => sum + value, 0);
        setLast({ die, result, count: values.length });
        logEvent('roll', `${die.id === 'd66' ? 'k66' : `${values.length > 1 ? values.length : ''}${die.label}`}: ${result}`);
    };
    return (
        <>
            <div className="flex min-h-[132px] flex-col items-center justify-center gap-2">
                {row.dice.length > 0 ? <DiceRow dice={row.dice} rolling={row.rolling} size={row.dice.length > 5 ? 44 : 60} highlight={false} /> : <p className="text-[16px] text-fl-text-muted">Vyber kostku</p>}
                {last && <p key={last.result} className="animate-stamp-in font-display text-[44px] font-bold leading-none">{last.result}</p>}
            </div>
            <div className="flex items-center justify-between"><span className="text-[16px] font-bold">Kostek najednou</span><Stepper label="Kostek" value={count} min={1} max={10} onChange={setCount} /></div>
            <div className="mt-1 grid grid-cols-5 gap-1.5">
                {LOOSE.map(die => <button key={die.id} type="button" disabled={row.rolling} onClick={() => roll(die)} className="press flex min-h-[72px] flex-col items-center justify-center gap-1 bg-fl-paper cut-block-alt disabled:opacity-50"><DieChip kind={die.sides === 6 ? 'number' : 'artifact'} sides={die.sides} size={32} /><b className="font-display text-[19px] font-semibold leading-none">{die.label}</b></button>)}
            </div>
            {played && <>
                <h3 className="mt-4 text-[14px] font-bold text-fl-primary">Zásoby</h3>
                <div className="divide-y divide-fl-border/45">{SUPPLIES.map(supply => <SupplyRow key={supply.id} id={supply.id} compact />)}</div>
            </>}
        </>
    );
};

const TABS = [{ id: 'skills', label: 'Dovednost' }, { id: 'free', label: 'Hrst kostek' }, { id: 'loose', label: 'Jedna kostka' }];

const QuickSheet = ({ onClose, tab: initial = 'skills' }) => {
    // Vypravěč bez postavy nemá dovednosti, za cudzích hádže hŕstkou.
    const played = useHasChar();
    const [tab, setTab] = useState(played || initial !== 'skills' ? initial : 'free');
    const char = useChar();
    const recent = recentRolls();
    const weapons = (char.weapons || []).map((weapon, index) => ({ weapon, index })).filter(({ weapon }) => !isEmptyItem(weapon));
    return (
        <Sheet title="Na co házíš?" onClose={onClose}>
            {(close) => (
                <>
                    <Segmented label="Druh hodu" value={tab} onChange={setTab} options={played ? TABS : TABS.slice(1)} className="mb-3" />
                    <div key={tab} className="animate-ink-in">
                        {tab === 'skills' && (
                            <>
                                {recent.length > 0 && (
                                    <div className="scrollbar-hide -mx-4 mb-2.5 flex gap-1.5 overflow-x-auto px-4" data-no-drag>
                                        {recent.map(entry => <button key={entry.key} type="button" onClick={() => { tap('medium'); close(() => repeat(entry)); }} className="press flex min-h-[42px] shrink-0 items-center gap-1.5 bg-fl-paper px-3 text-[15px] font-bold cut-block-alt"><RotateCcw size={16} className="text-fl-primary" />{recentLabel(entry, char)}</button>)}
                                    </div>
                                )}
                                <Skills close={close} />
                                {weapons.length > 0 && (
                                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                                        {weapons.flatMap(({ weapon, index }) => attackTypesFor(weapon).map(attack => (
                                            <button key={`${index}${attack}`} type="button" onClick={() => { tap('medium'); close(() => openAttack({ weaponIndex: index, attack })); }} className="press flex min-h-[48px] min-w-0 items-center justify-between gap-2 bg-fl-nav px-3 py-1 text-left text-fl-nav-ink cut-block dark:bg-[#0c0a08]">
                                                <span className="min-w-0 leading-tight"><b className="block text-[15.5px]">{ACTION_BY_ID[attack].name}</b><span className="block truncate text-[13px] opacity-75">{weapon.name}</span></span><b className="font-display text-[20px] font-semibold leading-none text-[#e7b25c]">{diceFor(char, { kind: 'attack', weaponIndex: index, attack })}</b>
                                            </button>
                                        )))}
                                    </div>
                                )}
                            </>
                        )}
                        {tab === 'free' && <FreePool close={close} />}
                        {tab === 'loose' && <Loose />}
                    </div>
                </>
            )}
        </Sheet>
    );
};

export default QuickSheet;
