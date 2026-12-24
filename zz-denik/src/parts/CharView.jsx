/* Cudzia postava na čítanie. Dostane len to, čo smie vidieť ten, kto sa pozerá
   (party/privacy.js); zámok pri veci hovorí Vypravěčovi, že ju družina nevidí. */
import React from 'react';
import { ATTRIBUTES, CONDITIONS, SKILLS } from '../rules/attributes.js';
import { describeInjury } from '../rules/criticals.js';
import { effectsOf, effectText, effectTime } from '../rules/effects.js';
import { afflictionsOf, POISONS } from '../rules/hazards.js';
import { JOURNEY_ACTIVITY_BY_ID } from '../rules/journey.js';
import { mountName } from '../rules/mounts.js';
import { dieSides } from '../rules/rest.js';
import { toRoman } from '../rules/talentBonuses.js';
import { definitionOf } from '../state/actions/learn.js';
import { SUPPLIES } from '../state/actions/vitals.js';
import { isHidden } from '../party/privacy.js';
import { isDamaged, isEmptyItem } from '../utils/gear.js';
import { itemQty, stackWeight } from '../utils/items.js';
import { formatQty } from '../utils/format.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { ATTRIBUTE_ICON, CONDITION_ICON } from '../shell/Header.jsx';
import { ATTRIBUTE_BLOCK } from '../screens/diary/AttributeBoard.jsx';
import { COINS, Coin } from '../screens/diary/Supplies.jsx';
import GodSign from '../ui/GodSign.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Section, cx } from '../ui/kit.jsx';
import { Armor, Backpack, Blood, Bow, Coins, CookingPot, FlaskConical, Helmet, Horse, Lock, Package, Shield, Skull, Sparkles, Star, Sword, Swords, Wand2 } from '../ui/icons.jsx';
import { ACTIVITY_ICON } from './activities.js';
import { itemLine } from './CatalogStats.js';
import { SupplyDie } from './SupplyRow.jsx';

export const VIEW_TABS = [{ id: 'state', label: 'Stav' }, { id: 'gear', label: 'Výbava' }, { id: 'arts', label: 'Umění' }, { id: 'about', label: 'O postavě' }];

const Closed = ({ children }) => <p className="flex items-center gap-2 py-2 text-[15px] font-bold leading-snug text-fl-text-muted"><Lock size={17} className="shrink-0" />{children}</p>;
/* Pre Vypravěče: toto spoluhráči nevidia, neprezraď to. */
const Hushed = ({ children }) => <p className="flex items-center gap-1.5 py-1.5 text-[13.5px] font-bold leading-tight text-fl-primary"><Lock size={14} className="shrink-0" />{children}</p>;
const Nothing = ({ children }) => <p className="py-2 text-[15px] leading-snug text-fl-text-muted">{children}</p>;

/* --- Stav ----------------------------------------------------------------- */

const State = ({ char }) => {
    const conditions = CONDITIONS.filter(({ id }) => char.conditions?.[id]);
    const injuries = char.criticalInjuries || [];
    const activity = JOURNEY_ACTIVITY_BY_ID[char.quarter?.activity];
    const Activity = ACTIVITY_ICON[activity?.id];
    const effects = effectsOf(char);
    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2">
                {ATTRIBUTES.map(({ id, name }) => {
                    const { current = 0, max = 0 } = char.attributes?.[id] || {};
                    const Icon = ATTRIBUTE_ICON[id];
                    return (
                        <div key={id} className={cx('dark flex min-h-[54px] items-center gap-2 px-3 text-[#fdf3dd] cut-block', ATTRIBUTE_BLOCK[id], max > 0 && current <= 0 && 'opacity-70')}>
                            <Icon size={23} className="shrink-0 opacity-90" />
                            <span className="min-w-0 flex-1 truncate font-display text-[21px] font-semibold leading-none">{name}</span>
                            <span className="font-display text-[29px] font-bold leading-none tabular-nums">{current}<span className="text-[18px] font-medium opacity-90">/{max}</span></span>
                        </div>
                    );
                })}
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center">
                {[['Vůle', char.willpower], ['Zkušenosti', char.experience], ['Reputace', char.reputation]].map(([label, value]) => <div key={label}><dd className="font-display text-[27px] font-semibold leading-none">{Number(value) || 0}</dd><dt className="mt-1 text-[13px] font-bold leading-none text-fl-text-muted">{label}</dt></div>)}
            </dl>
            {activity && <p className="flex items-center gap-2 text-[16px] font-bold"><Activity size={20} className="text-fl-primary" />Teď: {activity.name.toLocaleLowerCase('cs')}</p>}
            {(conditions.length > 0 || afflictionsOf(char).length > 0) && (
                <ul className="flex flex-wrap gap-1.5">
                    {conditions.map(({ id, name }) => { const Icon = CONDITION_ICON[id]; return <li key={id} className="flex items-center gap-1.5 bg-[#8f2416] px-3 py-2 text-[15px] font-bold leading-none text-[#fbeee0] cut-block"><Icon size={18} />{name}</li>; })}
                    {afflictionsOf(char).map(item => <li key={item.id} className="flex items-center gap-1.5 bg-[#3d3a1c] px-3 py-2 text-[15px] font-bold leading-none text-[#f0ecc9] cut-block">{item.kind === 'poison' ? <FlaskConical size={18} /> : <Blood size={18} />}{item.kind === 'poison' ? `${POISONS[item.type]?.name || ''} jed` : 'Nemoc'}</li>)}
                </ul>
            )}
            {injuries.length > 0 && (
                <Section title="Zranění" icon={Skull}>
                    <ul>{injuries.map((injury, index) => {
                        const { title, note, time, dying } = describeInjury(injury);
                        return (
                            <li key={injury.id || index} className="border-t border-fl-border/45 py-2 first:border-0">
                                <b className="block text-[16.5px] leading-tight">{title}</b>
                                {note && <span className="block text-[14.5px] leading-snug text-fl-text-muted"><RuleText>{note}</RuleText></span>}
                                <b className={cx('block text-[14px] leading-snug', dying ? 'text-fl-blood' : 'text-fl-text-muted')}>{time}</b>
                            </li>
                        );
                    })}</ul>
                </Section>
            )}
            {effects.length > 0 && (
                <Section title="Co na něj působí" icon={Sparkles}>
                    <ul>{effects.map(effect => <li key={effect.id} className="border-t border-fl-border/45 py-2 first:border-0"><b className="text-[16px] leading-tight">{effect.name}</b> <span className="text-[14px] font-bold text-fl-text-muted">{effectTime(effect)}</span>{effectText(effect) && <span className="block text-[14.5px] leading-snug text-fl-text-muted">{effectText(effect)}</span>}</li>)}</ul>
                </Section>
            )}
            <Section title="Zásoby" icon={CookingPot}>
                <ul className="grid grid-cols-3 gap-2">
                    {SUPPLIES.map(({ id, name }) => <li key={id} className="flex flex-col items-center gap-1 py-1 text-center"><SupplyDie sides={dieSides(char.consumables?.[id])} size={40} /><span className="text-[13.5px] font-bold leading-none">{name}</span></li>)}
                </ul>
            </Section>
        </div>
    );
};

/* --- Výbava ----------------------------------------------------------------- */

const KIND_ICON = { weapon: Sword, armor: Armor, helmet: Helmet, shield: Shield, gear: Package };
const Thing = ({ item, action }) => {
    const Icon = item.kind === 'weapon' && item.ranged ? Bow : KIND_ICON[item.kind] || Package;
    const line = itemLine(item);
    return (
        <li className="flex items-center gap-3 border-t border-fl-border/45 py-2 first:border-0">
            <Icon size={21} className="shrink-0 text-fl-primary" />
            <span className="min-w-0 flex-1">
                <b className="flex items-center gap-1.5 text-[16.5px] leading-tight"><span className="min-w-0 break-words">{item.name}</span>{itemQty(item) > 1 && <span className="shrink-0 font-display text-[17px] font-semibold text-fl-primary">{itemQty(item)}×</span>}{isHidden(item) && <Lock size={14} className="shrink-0 text-fl-primary" />}</b>
                {(line || isDamaged(item)) && <span className="block text-[14px] leading-snug text-fl-text-muted">{isDamaged(item) && <b className="text-fl-blood">poškozeno{line && ' · '}</b>}{line}</span>}
                {isHidden(item) && <span className="block text-[13.5px] font-bold leading-tight text-fl-primary">{item.seen === 'dm' ? 'družina o tom neví' : 'vidíš jen ty'}</span>}
            </span>
            {action}
        </li>
    );
};
const filled = (list) => (Array.isArray(list) ? list : []).filter(item => item && !isEmptyItem(item));

const Gear = ({ char }) => {
    const closed = char.closed || [];
    const secret = char.secret || [];
    const worn = filled([...(char.weapons || []), char.armor, char.helmet, char.shield]);
    const pack = filled(char.inventory);
    const weight = pack.reduce((sum, item) => sum + stackWeight(item), 0);
    const total = moneyToCopper(char.money);
    return (
        <div className="space-y-5">
            <Section title="Na sobě" icon={Swords}>{worn.length ? <ul>{worn.map(item => <Thing key={item.id} item={item} />)}</ul> : <Nothing>Nic, co by bylo vidět.</Nothing>}</Section>
            <Section title="Batoh" icon={Backpack} action={!closed.includes('pack') && pack.length > 0 && <span className="text-[14px] font-bold text-fl-text-muted">váha {formatQty(weight)}</span>}>
                {secret.includes('pack') && <Hushed>družina do něj nevidí</Hushed>}
                {closed.includes('pack') ? <Closed>Co má v batohu, si nechává pro sebe.</Closed> : pack.length ? <ul>{pack.map(item => <Thing key={item.id} item={item} />)}</ul> : <Nothing>Nic, co by bylo vidět.</Nothing>}
            </Section>
            <Section title="Měšec" icon={Coins} action={!closed.includes('money') && total > 0 && <span className="text-[14px] font-bold text-fl-text-muted">celkem {formatCoins(total)}</span>}>
                {secret.includes('money') && <Hushed>družina neví, kolik má</Hushed>}
                {closed.includes('money') ? <Closed>Kolik má peněz, si nechává pro sebe.</Closed> : (
                    <div className="grid grid-cols-3 gap-2">{COINS.map(coin => <span key={coin.id} className="flex min-h-[52px] items-center justify-center gap-2 bg-fl-paper cut-block-alt"><Coin {...coin} size={26} /><b className="font-display text-[24px] font-semibold leading-none">{Number(char.money?.[coin.id]) || 0}</b></span>)}</div>
                )}
            </Section>
            {(char.mounts || []).map((mount, index) => (
                <Section key={index} title={mountName(mount)} icon={Horse} action={<span className="text-[14px] font-bold text-fl-text-muted">Síla {mount.strength}, Obratnost {mount.agility}</span>}>
                    {filled(mount.inventory).length ? <ul>{filled(mount.inventory).map(item => <Thing key={item.id} item={item} />)}</ul> : <Nothing>{closed.includes('pack') ? 'Co veze, si nechává pro sebe.' : 'Nic neveze.'}</Nothing>}
                </Section>
            ))}
        </div>
    );
};

/* --- Umění ------------------------------------------------------------------ */

const Rank = ({ rank, tone }) => <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center font-display text-[19px] font-bold leading-none cut-block', tone)}>{toRoman(Number(rank) || 1)}</span>;

const Arts = ({ char }) => {
    const talents = char.talents || [];
    const spells = char.spells || [];
    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                {ATTRIBUTES.map(({ id, name, skills }) => (
                    <div key={id}>
                        <h3 className="font-display text-[19px] font-semibold leading-none text-fl-primary">{name}</h3>
                        <ul className="mt-1">{skills.map(skill => { const level = Number(char.skills?.[skill]) || 0; return <li key={skill} className={cx('flex items-baseline justify-between gap-2 border-t border-fl-border/45 py-1.5 text-[15px] leading-none first:border-0', level ? 'font-bold' : 'text-fl-text-muted')}><span className="truncate">{SKILLS[skill].name}</span><span className="font-display text-[19px] font-semibold leading-none">{level || '–'}</span></li>; })}</ul>
                    </div>
                ))}
            </div>
            <Section title="Talenty" icon={Star}>{talents.length ? <ul>{talents.map(talent => {
                const text = definitionOf(talent)?.ranks?.[talent.rank - 1]?.description || talent.description;
                return <li key={talent.id} className="flex gap-3 border-t border-fl-border/45 py-2 first:border-0"><Rank rank={talent.rank} tone="bg-fl-nav text-[#e7b25c] dark:bg-fl-paper" /><span className="min-w-0"><b className="block text-[16.5px] leading-tight">{talent.name}</b><span className="block text-[14.5px] leading-snug text-fl-text-muted"><RuleText>{text || ''}</RuleText></span></span></li>;
            })}</ul> : <Nothing>Zatím žádný.</Nothing>}</Section>
            {spells.length > 0 && <Section title="Kouzla" icon={Wand2}><ul>{spells.map(spell => <li key={spell.id || spell.name} className="flex items-center gap-3 border-t border-fl-border/45 py-2 first:border-0"><Rank rank={spell.rank} tone="bg-[#54397f] text-[#f1eafc]" /><span className="min-w-0"><b className="block text-[16.5px] leading-tight">{spell.name}</b><span className="block text-[14px] leading-snug text-fl-text-muted">{[spell.school, spell.range].filter(Boolean).join(' · ')}</span></span></li>)}</ul></Section>}
        </div>
    );
};

/* --- O postavě -------------------------------------------------------------- */

const Line = ({ label, locked, children }) => <div className="border-t border-fl-border/45 py-2.5 first:border-0"><dt className="flex items-center gap-1.5 text-[13px] font-bold leading-none text-fl-primary">{label}{locked && <Lock size={12} />}</dt><dd className="prose-book mt-1 whitespace-pre-line text-[17px] leading-snug">{children}</dd></div>;

const About = ({ char }) => {
    const relationships = (char.relationships || []).filter(Boolean);
    const secret = new Set(char.secret || []);
    const lines = [
        ['Věk', [char.age && `${char.age} let`, char.ageGroup && char.ageGroup.toLocaleLowerCase('cs')].filter(Boolean).join(', ')],
        ['Vzhled', char.appearance],
        ['Hrdost', char.pride],
        ['Temné tajemství', char.darkSecret, 'darkSecret'],
        ['Vztahy k družině', relationships.join('\n'), 'relationships'],
        ['Poznámky', char.notes, 'notes']
    ].filter(([, text]) => text);
    return (
        <>
            {char.god && <div className="flex items-center gap-3 pb-2"><GodSign god={char.god} size={46} className="text-fl-primary" /><span><span className="block text-[13px] font-bold leading-tight text-fl-primary">Bůh</span><b className="font-display text-[21px] font-semibold leading-tight">{char.god}</b></span></div>}
            {lines.length ? <dl>{lines.map(([label, text, part]) => <Line key={label} label={label} locked={secret.has(part)}>{text}</Line>)}</dl> : !char.god && <Nothing>Zatím o sobě nic neprozradil.</Nothing>}
        </>
    );
};

const VIEW = { state: State, gear: Gear, arts: Arts, about: About };
const CharView = ({ char, tab }) => {
    const View = VIEW[tab];
    return <View char={char} />;
};

export default CharView;
