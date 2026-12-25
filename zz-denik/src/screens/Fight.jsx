/* Boj: kolo a akcie hore, útoky pod palcom, rany a talenty hneď pod nimi. */
import React, { useState } from 'react';
import { ATTRIBUTE_BY_ID, brokenAttributes, SKILLS } from '../rules/attributes.js';
import { actionSpeed, COMBAT_ACTIONS, reactionCost } from '../rules/combat.js';
import { injuryRules } from '../rules/criticals.js';
import { extraAttacks } from '../rules/extraAttacks.js';
import { guardNotes } from '../rules/talentNotes.js';
import { attackTypesFor, UNARMED, weaponTraits } from '../rules/weapons.js';
import { toRoman } from '../rules/talentBonuses.js';
import { useChar } from '../state/characters.js';
import {
    advanceRound, endAmbush, endBerserk, endFight, flipToken, openAmbush, openAttack, openCoupDeGrace, openDodge, openParry, receiveFear, startFight, toggleProne, useFightAction
} from '../state/actions/combat.js';
import { openLayer } from '../state/ui.js';
import { isEmptyItem } from '../utils/gear.js';
import { getTalentRank } from '../utils/talents.js';
import { usesFor } from '../rules/paths.js';
import { confirmAction } from '../shell/Confirm.jsx';
import InitiativeCard from '../parts/InitiativeCard.jsx';
import PainPoints from '../parts/PainPoints.jsx';
import { AttackButton, diceFor, EmptySlot, WeaponCard } from '../parts/WeaponCard.jsx';
import { Afflictions, Conditions, Effects, Injuries, Willpower } from './diary/State.jsx';
import { tap } from '../native/haptics.js';
import { Button, Hint, RowButton, Section, Segmented, cx } from '../ui/kit.jsx';
import { Arrow, ArrowRight, Flag, Flame, Ghost, Shield, Skull, Sparkles, Stab, Star, Sword, Swords, Wind } from '../ui/icons.jsx';

const start = () => { startFight(); openLayer('initiative'); };

const Token = ({ label, used, wide, onClick }) => (
    <button type="button" aria-pressed={used} aria-label={`${label} akce: ${used ? 'použitá' : 'volná'}`} onClick={() => { tap('medium'); onClick(); }} className={cx('press relative flex h-[46px] min-w-0 items-center justify-center overflow-hidden px-1 cut-block transition-colors', wide ? 'flex-[1.5]' : 'flex-1', used ? 'bg-fl-border/70 text-fl-text-muted' : 'bg-fl-primary text-white')}>
        <b className="truncate text-[14.5px] leading-none">{label}</b>
        {used && <svg viewBox="0 0 100 46" preserveAspectRatio="none" className="absolute inset-0 h-full w-full animate-stamp-in" aria-hidden="true"><path d="M4 38 95 5 97 10 6 43Z" fill="currentColor" opacity="0.75" /></svg>}
    </button>
);

const RoundBar = ({ round }) => {
    const bonus = Number(round.bonusFast) || 0;
    const extra = Number(round.bonusActions) || 0;
    const extraUsed = Number(round.bonusUsed) || 0;
    const slowUsed = round.slowUsed > 0 || round.fastUsed > 1 + bonus;
    const spent = slowUsed && round.fastUsed >= 1 + bonus && extraUsed >= extra;
    // Štyri a viac žetónov sa na telefóne nezmestí vedľa karty – majú vlastný riadok.
    const crowded = bonus + extra > 1;
    return (
        <div className={cx('flex items-center gap-2 pb-2 pt-2', crowded && 'max-[480px]:flex-wrap')}>
            <button type="button" onClick={() => { tap(); if (round.ambush) endAmbush(); else openLayer('initiative', round.initiative ? { mode: 'swap' } : {}); }} aria-label={round.initiative ? `Karta iniciativy ${round.initiative}, vyměnit` : 'Táhnout kartu iniciativy'} className="press shrink-0">
                <InitiativeCard value={round.initiative} open={Boolean(round.initiative)} width={36} />
            </button>
            <span className="shrink-0 pr-1 leading-none"><span className="block font-display text-[31px] font-bold leading-[0.8] tabular-nums" key={round.round}>{round.round}.</span><span className="text-[13px] font-bold text-fl-text-muted">kolo</span></span>
            <span className={cx('flex min-w-0 flex-1 gap-1.5', crowded && 'max-[480px]:order-last max-[480px]:basis-full')}>
                <Token label="Dlouhá" wide used={slowUsed} onClick={() => flipToken('slow', round.slowUsed > 0)} />
                {Array.from({ length: 1 + bonus }, (_, index) => <Token key={index} label="Krátká" used={round.fastUsed > index} onClick={() => flipToken('fast', round.fastUsed > index)} />)}
                {Array.from({ length: extra }, (_, index) => <Token key={`extra-${index}`} label="Navíc" used={extraUsed > index} onClick={() => flipToken('bonus', extraUsed > index)} />)}
            </span>
            <button type="button" onClick={() => { tap('medium'); advanceRound(); }} aria-label="Další kolo" className={cx('press ml-auto flex h-[46px] w-[52px] shrink-0 items-center justify-center cut-block', spent ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-fl-nav text-fl-nav-ink dark:bg-fl-paper')}><ArrowRight size={23} /></button>
        </div>
    );
};

const Opening = () => (
    <div className="mb-4 flex items-center gap-4 bg-fl-nav px-4 py-4 text-fl-nav-ink cut-block dark:bg-fl-paper">
        <Swords size={54} className="shrink-0 text-[#e7b25c]" />
        <div className="min-w-0 flex-1">
            <h1 className="font-display text-[27px] font-semibold leading-none">Kdo hraje první?</h1>
            <p className="mb-2.5 mt-1 text-[14.5px] leading-snug opacity-75">Táhni kartu a deník ti pohlídá akce, kola i jed.</p>
            <div className="flex gap-2">
                <Button kind="ember" className="flex-[1.4] !px-3 !text-[#17120a] !bg-[#e39a48]" onClick={start} feel="heavy">Začít boj</Button>
                <Button kind="onDark" className="flex-1 !px-3" onClick={openAmbush}>Ze zálohy</Button>
            </div>
        </div>
    </div>
);

const EXTRA_ICON = { Swords, Stab, Shield, Ghost, Arrow };
/* Druhá ruka, štít, zákeřný útok… len to, na čo má postava talent aj zbraň. */
const ExtraAttacks = ({ char, round }) => {
    const offers = extraAttacks(char, round);
    if (offers.length === 0) return null;
    return (
        <ul className="mt-1 divide-y divide-fl-border/45 border-t border-fl-border/60">
            {offers.map(offer => {
                const Icon = EXTRA_ICON[offer.icon] || Swords;
                const request = { kind: 'attack', weaponIndex: offer.weaponIndex ?? null, weapon: offer.weapon, skill: offer.skill, attack: offer.attack, modifiers: offer.modifiers };
                return (
                    <li key={offer.id}>
                        <button type="button" disabled={Boolean(offer.will) && (Number(char.willpower) || 0) < offer.will} onClick={() => { tap('medium'); openAttack({ weaponIndex: offer.weaponIndex ?? null, attack: offer.attack, offer }); }} className={cx('press flex min-h-[54px] w-full items-center gap-3 py-1.5 text-left disabled:opacity-40', offer.used && 'opacity-50')}>
                            <Icon size={23} className="shrink-0 text-fl-primary" />
                            <span className="min-w-0 flex-1"><b className="block truncate text-[16.5px] leading-tight">{offer.name}</b><span className="block text-[14px] leading-snug text-fl-text-muted">{offer.used ? 'v tomhle kole už padlo' : offer.hint}</span></span>
                            <b className="shrink-0 font-display text-[22px] font-semibold leading-none">{diceFor(char, request)}</b>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
};

const Defense = ({ char, round }) => {
    const shield = !isEmptyItem(char.shield);
    const guard = guardNotes(char, (char.weapons || []).filter(weapon => !isEmptyItem(weapon)).map(weaponTraits));
    const free = (kind) => (getTalentRank(char, kind === 'dodge' ? 'hbite_nohy' : 'obrance') > 0 && reactionCost(char, round, kind) === 0);
    return (
        <div>
            <div className="flex gap-1.5">
                <AttackButton label="Uhnout" icon={Wind} dice={diceFor(char, { kind: 'dodge' })} onClick={() => openDodge()} />
                {shield && <AttackButton label="Odrazit štítem" icon={Shield} dice={diceFor(char, { kind: 'parry', source: 'shield' })} onClick={() => openParry({ source: 'shield' })} />}
            </div>
            {round.active && (free('dodge') || free('parry')) && <Hint className="mt-1.5 font-bold !text-fl-good">{[free('dodge') && 'Úhyb', free('parry') && 'odražení'].filter(Boolean).join(' i ')} teď zdarma díky talentu.</Hint>}
            {guard.length > 0 && <Hint className="mt-1.5">{guard.join(' ')}</Hint>}
        </div>
    );
};

const Wounds = () => (
    <div className="grid grid-cols-3 gap-1.5">
        {[
            { label: 'Zásah', icon: Shield, run: () => openLayer('hit') },
            { label: 'Strach', icon: Ghost, run: receiveFear },
            { label: 'Kritické', icon: Skull, run: () => openLayer('critical') }
        ].map(({ label, icon: Icon, run }) => (
            <button key={label} type="button" onClick={() => { tap('heavy'); run(); }} className="press flex min-h-[70px] flex-col items-center justify-center gap-1.5 bg-[#8f2416] text-[#fbeee0] cut-block"><Icon size={27} /><b className="text-[15.5px] leading-none">{label}</b></button>
        ))}
    </div>
);

/* Talenty, ktoré sa v boji spúšťajú rozhodnutím hráča. */
const FightTalents = ({ char }) => {
    const state = char.talentState || {};
    const will = Number(char.willpower) || 0;
    const uses = usesFor(char, 'fight');
    if (!state.isBerserking && uses.length === 0) return null;
    return (
        <Section title="Talenty za Vůli" icon={Star}>
            <div className="divide-y divide-fl-border/45">
                {state.isBerserking && <RowButton icon={Flame} tone="text-fl-blood" title="Ukončit běsnění" text="Až padne poslední protivník, zuřivost opadne." onClick={endBerserk} arrow={false} />}
                {uses.map(({ talent, action }) => <RowButton key={action.id} icon={Sparkles} disabled={will < 1} title={action.title} text={`${talent.name} ${toRoman(action.minRank)}`} onClick={() => openLayer('talent', { id: talent.id, use: true, action: action.id })} />)}
            </div>
        </Section>
    );
};

const DIRECT = new Set(['slash', 'stab', 'punch', 'shoot', 'dodge', 'parry']);
const GROUPS = [
    { id: 'foe', label: 'Na soupeře', has: action => ['attack', 'defense'].includes(action.group) },
    { id: 'move', label: 'Pohyb a věci', has: action => action.group === 'move' },
    { id: 'words', label: 'Slova a magie', has: action => ['social', 'magic'].includes(action.group) }
];
const PACE = { slow: 'dlouhá', fast: 'krátká', free: 'zdarma' };

/* Zbraň, na ktorú sa akcia viaže. Kto nemá kušu, nemusí čítať o jej nabíjaní. */
const NEEDS = {
    heavy: traits => traits.heavy && traits.melee,
    ranged: traits => traits.ranged,
    ammo: traits => traits.needsAmmo && !traits.crossbow,
    crossbow: traits => traits.crossbow,
    melee: traits => traits.melee
};
const Actions = ({ char }) => {
    const [group, setGroup] = useState('foe');
    const armed = (char.weapons || []).map((weapon, index) => ({ index, traits: isEmptyItem(weapon) ? null : weaponTraits(weapon) })).filter(({ traits }) => traits);
    const holder = (need) => armed.find(({ traits }) => NEEDS[need || 'melee'](traits)) || null;
    const list = COMBAT_ACTIONS.filter(action => !DIRECT.has(action.id)
        && GROUPS.find(item => item.id === group).has(action)
        && (!action.requires || getTalentRank(char, action.requires) >= (action.rank || 1))
        && (!action.needs || holder(action.needs)));
    const dice = (action) => {
        if (action.id !== 'charge' && action.id !== 'mountedCharge') return diceFor(char, { kind: 'skill', skill: action.skill, action: action.id });
        const index = holder()?.index ?? null;
        return diceFor(char, { kind: 'attack', weaponIndex: index, weapon: index === null ? UNARMED : undefined, attack: index === null ? 'punch' : attackTypesFor(char.weapons[index])[0], action: action.id });
    };
    const run = (action) => {
        if (action.id === 'cast' || action.id === 'powerWord') { openLayer('cast'); return; }
        if (action.id === 'useItem') { openLayer('use'); return; }
        // V boji otočí postavu už samotná akcia.
        if (action.id === 'getUp' && !char.combat?.active) toggleProne();
        useFightAction(action.id);
    };
    return (
        <Section title="Další akce" icon={Sword}>
            <Segmented label="Skupina akcí" value={group} onChange={setGroup} options={GROUPS} className="mb-1" />
            <ul key={group} className="animate-ink-in divide-y divide-fl-border/45">
                {list.map(action => (
                    <li key={action.id}>
                        <button type="button" onClick={() => { tap(); run(action); }} className="press flex min-h-[56px] w-full items-center gap-3 py-2 text-left">
                            <span className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{action.name}</b><span className="block text-[14px] leading-snug text-fl-text-muted">{action.text}</span></span>
                            <span className="shrink-0 text-right leading-none">
                                {action.skill && <b className="block font-display text-[21px] font-semibold leading-none" title={SKILLS[action.skill].name}>{dice(action)}</b>}
                                <span className="text-[13px] font-bold text-fl-primary">{PACE[actionSpeed(char, action.id, holder(action.needs)?.traits || weaponTraits(UNARMED))]}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </Section>
    );
};

const Fight = () => {
    const char = useChar();
    const round = char.combat || {};
    const state = char.talentState || {};
    const active = Boolean(round.active);
    const broken = brokenAttributes(char);
    const rules = injuryRules(char);
    const weapons = (char.weapons || []).map((weapon, index) => ({ weapon, index })).filter(({ weapon }) => !isEmptyItem(weapon));
    const freeSlot = (char.weapons || []).findIndex(weapon => isEmptyItem(weapon));
    const ready = [
        round.aimed && 'zamířeno: +1 k výstřelu',
        round.swinging && `nápřah: +${round.swingDamage ?? 1} zranění`,
        state.berserkerRise && 'běsnění: v příštím kole vstaneš',
        round.initiativeBefore && `příští kolo zase karta ${round.initiativeBefore}`,
        state.boost && `${state.boost.label}: ${state.boost.die ? `+k${state.boost.die}` : `+${state.boost.value}`}`,
        state.extraAttackReady && 'útok navíc připravený'
    ].filter(Boolean);
    const finish = async () => {
        if (await confirmAction({ title: 'Ukončit boj?', message: 'Kola, karta a připravené efekty se smažou. Zranění zůstanou.', confirmLabel: 'Ukončit' })) endFight();
    };
    return (
        <div className="mx-auto max-w-2xl pt-[46px] lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-x-10">
            {active
                ? <div className="sticky top-[calc(var(--app-header-height)+45px)] z-30 -mx-3.5 mb-3 bg-fl-paper-bright px-3.5 md:mx-0 md:px-0 lg:col-span-2"><RoundBar round={round} /></div>
                : <div className="pt-2 lg:col-span-2"><Opening /></div>}
            <div className="space-y-5">
                {(active || ready.length > 0 || broken.length > 0 || state.isBerserking) && (
                    <div className="space-y-2">
                        {state.isBerserking && <p className="flex items-center justify-center gap-2 bg-[#8f2416] py-2 font-display text-[20px] font-semibold leading-none text-[#fbeee0] cut-block"><Flame size={20} className="animate-ember" />Běsníš: musíš útočit zblízka</p>}
                        {round.ambush && <p className="flex items-center justify-center gap-2 bg-[#17110b] px-3 py-2.5 text-center text-[16px] font-bold leading-snug text-[#f7e7cd] cut-block"><Ghost size={22} className="shrink-0 text-[#e7b25c]" />Ze zálohy: jedna akce zdarma, soupeř neuhne ani neodrazí. Pak táhni kartu.</p>}
                        {active && !round.initiative && !round.ambush && <Button kind="ember" className="w-full" onClick={() => openLayer('initiative')}>Táhnout kartu iniciativy</Button>}
                        {broken.map(id => (
                            <button key={id} type="button" onClick={() => { tap('medium'); openLayer('broken', { attribute: id }); }} className="press flex min-h-[58px] w-full items-center gap-3 bg-[#8f2416] px-4 text-left text-[#fbeee0] cut-block">
                                <Skull size={26} className="shrink-0" />
                                <span className="min-w-0 flex-1"><b className="block font-display text-[21px] font-semibold leading-none">Vyřazen: {ATTRIBUTE_BY_ID[id].name}</b><span className="mt-1 block text-[14px] leading-none opacity-80">talent, pomoc nebo vlastní síly</span></span><ArrowRight size={20} />
                            </button>
                        ))}
                        {active && (
                            <button type="button" aria-pressed={Boolean(round.prone)} onClick={() => { tap(); toggleProne(); }} className={cx('press flex min-h-[44px] w-full items-center justify-center gap-2 text-[15.5px] font-bold', round.prone ? 'bg-[#8f2416] text-[#fbeee0] cut-block' : 'hair-frame text-fl-text-muted')}>{round.prone ? 'Ležíš: soupeři mají +2, nejdřív vstaň' : 'Stojíš na nohou'}</button>
                        )}
                        <PainPoints />
                        {ready.map(text => <p key={text} className="text-center text-[15px] font-bold text-fl-good first-letter:uppercase">{text}</p>)}
                    </div>
                )}
                <Section title="Útok" icon={Swords}>
                    {rules.noTwoHanded && <Hint className="!text-fl-blood font-bold">Zranění ti nedovolí obouruční zbraň.</Hint>}
                    <div className="divide-y divide-fl-border/60">
                        {weapons.map(({ index }) => <WeaponCard key={index} char={char} index={index} />)}
                        <WeaponCard char={char} index={null} />
                    </div>
                    <ExtraAttacks char={char} round={round} />
                    {weapons.length === 0 && freeSlot >= 0 && <EmptySlot label="Vybrat zbraň" onClick={() => openLayer('picker', { target: { slot: 'weapons', index: freeSlot } })} />}
                </Section>
                <Section title="Obrana" icon={Shield}><Defense char={char} round={round} /></Section>
                <Section title="Dostal jsi ránu" icon={Skull}><Wounds /></Section>
                <div className="space-y-3"><Afflictions /><Injuries /></div>
            </div>
            <div className="mt-6 space-y-5 lg:mt-0">
                <Willpower />
                <Effects />
                <FightTalents char={char} />
                <Actions char={char} />
                <Section title="Soupeř padl" icon={Skull}>
                    <div className="grid grid-cols-2 gap-2">
                        <Button kind="ink" className="!px-2" onClick={() => openLayer('critical', { enemy: true })}>Kritické soupeři</Button>
                        <Button kind="ink" className="!px-2" onClick={openCoupDeGrace}>Rána z milosti</Button>
                    </div>
                </Section>
                <Conditions />
                {active && (round.log || []).length > 0 && (
                    <div>
                        <p className="text-[14px] font-bold text-fl-primary">V tomhle boji</p>
                        <p className="text-[15px] leading-snug text-fl-text-muted">{[...round.log].reverse().map(entry => `${entry.round}. ${entry.label?.toLocaleLowerCase('cs')}`).join(' · ')}</p>
                    </div>
                )}
                {active && <Button kind="paper" size="lg" icon={Flag} className="w-full" onClick={finish}>Ukončit boj</Button>}
            </div>
        </div>
    );
};

export default Fight;
