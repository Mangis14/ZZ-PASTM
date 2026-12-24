/* Zbraň s rovno pripravenými útokmi: počet kociek je spočítaný aj s talentami. */
import React from 'react';
import { ACTION_BY_ID } from '../rules/combat.js';
import { poolOf } from '../rules/draft.js';
import { smallKinWeaponIssue } from '../rules/kinRules.js';
import { attackTypesFor, isUnfinished, UNARMED, weaponTraits } from '../rules/weapons.js';
import { openAttack, openParry } from '../state/actions/combat.js';
import { openLayer } from '../state/ui.js';
import { isEmptyItem } from '../utils/gear.js';
import { DICE, counted } from '../utils/format.js';
import { parseGearValue } from '../utils/items.js';
import { tap } from '../native/haptics.js';
import { cx } from '../ui/kit.jsx';
import { rangeText, traitsText } from './CatalogStats.js';
import { SeenSign } from './SeenPick.jsx';
import { AlertTriangle, Bow, Fist, Plus, Shield, Swords } from '../ui/icons.jsx';

const diceFor = (char, request) => poolOf(char, request, { round: char.combat || {} }).power;

/* Bonus ako vrypy: plné platia, preškrtnuté sú stratené opotrebovaním. */
export const WearPips = ({ value, max, className }) => {
    const current = parseGearValue(value);
    const limit = Math.max(parseGearValue(max) ?? 0, current ?? 0);
    if (current === null || limit < 1 || limit > 12) return null;
    return (
        <svg viewBox={`0 0 ${limit * 9} 16`} width={limit * 9} height="16" className={cx('shrink-0', className)} role="img" aria-label={`${current} z ${limit}`}>
            {Array.from({ length: limit }, (_, index) => {
                const x = index * 9 + 1;
                return index < current
                    ? <path key={index} d={`M${x} 1.4 ${x + 5.2} .8 ${x + 5.8} 15 ${x + .6} 15.4Z`} fill="currentColor" />
                    : <path key={index} d={`M${x + .8} 2 ${x + 5} 1.8 ${x + 5.2} 14.4 ${x + 1} 14.6Z`} fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.2" />;
            })}
        </svg>
    );
};

const AttackButton = ({ label, dice, onClick, tone = 'bg-fl-nav text-fl-nav-ink dark:bg-[#0c0a08]', icon: Icon }) => (
    <button type="button" onClick={() => { tap('medium'); onClick(); }} aria-label={`${label}, ${counted(dice, DICE)}`} className={cx('press flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1.5 px-2 cut-block', tone)}>
        {Icon && <Icon size={16} className="shrink-0 opacity-80" />}
        <span className="truncate text-[15px] font-bold leading-none">{label}</span>
        <span className="font-display text-[19px] font-semibold leading-none text-[#e7b25c]">{dice}</span>
    </button>
);

export const WeaponCard = ({ char, index }) => {
    const weapon = index === null ? UNARMED : char.weapons?.[index];
    if (index !== null && isEmptyItem(weapon)) return null;
    const traits = weaponTraits(weapon);
    const attacks = attackTypesFor(weapon);
    const issue = smallKinWeaponIssue(char, weapon);
    const stats = [
        weapon.damage && `zranění ${weapon.damage}`,
        !weapon.unarmed && rangeText(weapon.range),
        /^\s*2/.test(weapon.hands || '') && 'obouruční',
        !weapon.unarmed && traitsText(weapon.properties)
    ].filter(Boolean).join(' · ');
    return (
        <div className="py-2.5">
            <button type="button" disabled={index === null} onClick={() => { tap(); openLayer('item', { target: { slot: 'weapons', index } }); }} className="press flex w-full items-center gap-2 text-left">
                {weapon.unarmed ? <Fist size={20} className="shrink-0 text-fl-primary" /> : traits.ranged ? <Bow size={20} className="shrink-0 text-fl-primary" /> : <Swords size={20} className="shrink-0 text-fl-primary" />}
                <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                        <b className="truncate font-display text-[21px] font-semibold leading-none">{weapon.name}</b>
                        <WearPips value={weapon.bonus} max={weapon.bonusMax} className="text-fl-primary" />
                        {index !== null && <SeenSign item={weapon} />}
                    </span>
                    <span className="mt-1 block text-[14px] leading-[1.15] text-fl-text-muted">{stats}</span>
                </span>
            </button>
            {isUnfinished(weapon) && <p className="mt-1 text-[13.5px] font-bold leading-snug text-fl-primary">Bonus a zranění jsou zatím „X“. Ťukni na zbraň a dopiš čísla luku, ze kterého vznikla.</p>}
            {issue && <p className="mt-1 flex items-start gap-1.5 text-[13.5px] font-bold leading-snug text-fl-blood"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{issue.text}</p>}
            <div className="mt-2 flex gap-1.5">
                {attacks.map(attack => (
                    <AttackButton key={attack} label={ACTION_BY_ID[attack].name} dice={diceFor(char, { kind: 'attack', weaponIndex: index, weapon: index === null ? UNARMED : undefined, attack })} onClick={() => openAttack({ weaponIndex: index, attack })} />
                ))}
                {!traits.ranged && !weapon.unarmed && (
                    <AttackButton label="Odrazit" icon={Shield} tone="bg-fl-paper text-fl-surface [&>span:last-child]:text-fl-primary" dice={diceFor(char, { kind: 'parry', source: 'weapon', weaponIndex: index })} onClick={() => openParry({ source: 'weapon', weaponIndex: index })} />
                )}
            </div>
        </div>
    );
};

export const EmptySlot = ({ label, onClick, icon: Icon = Plus }) => (
    <button type="button" onClick={() => { tap(); onClick(); }} className="press flex min-h-[48px] w-full items-center gap-2 text-left text-[15.5px] font-bold text-fl-primary">
        <Icon size={18} className="shrink-0" />{label}
    </button>
);

export { AttackButton, diceFor };
