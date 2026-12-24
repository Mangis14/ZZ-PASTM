/* Hod: podnos s kockami, príprava s vysvetlenými modifikátormi, výsledok,
   zkoušení štěstí s automatickými následkami a Hrdost. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DiceStage, { highlightStates } from '../dice3d/DiceStage.jsx';
import { ATTRIBUTE_BY_ID, SKILLS } from '../rules/attributes.js';
import { RANGES, RANGE_BY_ID, ACTION_BY_ID, afterHitTaken, afterHitTalents, attackDamage, parryChoices } from '../rules/combat.js';
import { CRIT_TYPES } from '../data/crit_tables.js';
import { DIFFICULTIES, createDraft, resolveDraft, toggleGear, toggleModifier, withoutPaid } from '../rules/draft.js';
import { effectsOf } from '../rules/effects.js';
import { POISONS, rollThreat } from '../rules/hazards.js';
import { addDieToRoll, canPush, handOf, isRerolledOnPush, poolSize, pushRoll, rollPool, successChance, summarizeRoll } from '../rules/dice.js';
import { activitiesFor } from '../rules/tools.js';
import { attackTypesFor, UNARMED, weaponTraits } from '../rules/weapons.js';
import { counted } from '../utils/format.js';
import { isEmptyItem } from '../utils/gear.js';
import { getTalentRank } from '../utils/talents.js';
import { effectiveWillpower, hasPsychicPower } from '../utils/kinModel.js';
import { reveal } from '../utils/motion.js';
import { getChar, useChar } from '../state/characters.js';
import { getSettings, useSettings } from '../state/settings.js';
import { applyPushConsequences, gearBanesByItem, logRoll, losePride, markSkillUsed, usePride } from '../state/actions/rolls.js';
import { spendWillpower } from '../state/actions/vitals.js';
import { needsAmmoRoll, openAttack, rollAmmo } from '../state/actions/combat.js';
import { spendRollEffects, useVenom } from '../state/actions/effects.js';
import { openLayer } from '../state/ui.js';
import useCentered from '../hooks/useCentered.js';
import useShake from '../hooks/useShake.js';
import { buzz, tap } from '../native/haptics.js';
import { playFail, playSuccess, primeAudio } from '../ui/sound.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import { DieChip } from '../ui/FlatDie.jsx';
import Flask from '../ui/Flask.jsx';
import Sheet from '../ui/Sheet.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Segmented, SourceTag, Stepper, cx } from '../ui/kit.jsx';
import { ChevronDown, Dices, RotateCcw, Skull, Swords } from '../ui/icons.jsx';

const percent = (value) => `${Math.round(value * 100)} %`;
const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0');
const throwing = (count) => counted(count, ['kostku', 'kostky', 'kostek']);
const swordsWord = (count) => (count === 1 ? 'úspěch' : count >= 2 && count <= 4 ? 'úspěchy' : 'úspěchů');

/* Zachová, čo hráč prepol, keď sa zmení vzdialenosť, druh útoku alebo účel.
   `forget` = čo sa predošlým hodom minulo (míření, nápřah). */
const carryOver = (fresh, old, forget = []) => {
    const states = new Map([...old.modifiers, ...old.gear].filter(item => !forget.includes(item.id)).map(item => [item.id, item.on]));
    const keep = (item) => (item.locked || !states.has(item.id) ? item : { ...item, on: states.get(item.id) });
    return { ...fresh, modifiers: fresh.modifiers.map(keep), gear: fresh.gear, difficulty: old.difficulty, help: old.help, manual: old.manual, artifacts: old.artifacts, needed: old.needed };
};

/* Zteč je akcia, nie zbraň – ktorou ju spraví, si hráč vyberie až v hárku. */
const CHARGES = ['charge', 'mountedCharge'];
const chargeWeapons = (char, action) => (CHARGES.includes(action)
    ? (char.weapons || []).flatMap((item, index) => (isEmptyItem(item) || !weaponTraits(item).melee ? [] : [{ id: index, label: item.name }]))
    : []);

const ChoiceStrip = ({ label, value, options, onChange }) => {
    const row = useCentered(value);
    return (
        <div ref={row} className="scrollbar-hide -mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4" data-no-drag role="radiogroup" aria-label={label}>
            {options.map(option => (
                <button key={option.id ?? 'none'} type="button" role="radio" aria-checked={value === option.id} onClick={() => { tap(); onChange(option.id); }} className={cx('press min-h-[40px] shrink-0 px-3 text-[14.5px] font-bold cut-block-alt', value === option.id ? 'bg-fl-primary text-[#17120a]' : 'bg-white/[0.07]')}>{option.label}</button>
            ))}
        </div>
    );
};

/* „+2“, „k8“ alebo oboje: vec s artefaktovou kockou má aj obyčajný bonus. */
const diceText = ({ dice, die }) => [(dice > 0 || (dice === 0 && !die)) && `+${dice}`, die > 0 && `k${die}`].filter(Boolean).join(' ');

const ModifierChip = ({ item, onToggle }) => {
    const badge = item.badge || diceText(item) || (item.value ? signed(item.value) : item.damage ? `+${item.damage}` : '±0');
    const negative = item.value < 0;
    return (
        <button
            type="button"
            aria-pressed={item.on}
            disabled={item.locked}
            onClick={() => { tap(); onToggle(item.id); }}
            className={cx(
                'press flex min-h-[48px] w-full items-center gap-2.5 px-2.5 py-1.5 text-left cut-block-alt',
                item.on ? 'bg-fl-paper text-fl-surface' : 'bg-white/[0.05] text-fl-text-muted'
            )}
        >
            <span className={cx('flex h-8 min-w-[34px] shrink-0 items-center justify-center px-1 font-display text-[19px] font-bold leading-none cut-block',
                item.on ? (negative ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-fl-primary text-[#17120a]') : 'bg-white/10')}
            >{badge}</span>
            <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[15px] font-bold leading-tight">{item.label}</span>
                {item.hint && <span className="line-clamp-2 text-[12.5px] leading-tight opacity-75">{item.hint}</span>}
            </span>
            {item.source && item.source !== 'manual' && <SourceTag source={item.source} />}
        </button>
    );
};

const PoolLine = ({ pool, chance, onAdjust, open }) => (
    <button type="button" onClick={() => { tap(); onAdjust(); }} className="press flex w-full items-center gap-3 py-2 text-left" aria-expanded={open} aria-label="Upravit kostky ručně">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            {[['base', pool.base], ['skill', pool.skill], ['negative', pool.negative], ['gear', pool.gear]].filter(([, amount]) => amount > 0).map(([kind, amount]) => (
                <span key={kind} className="flex items-center gap-1.5"><DieChip kind={kind} size={20} /><b className="font-display text-[21px] leading-none">{amount}</b></span>
            ))}
            {pool.artifacts.map((sides, index) => <span key={`${sides}-${index}`} className="flex items-center gap-1"><DieChip kind="artifact" sides={sides} size={21} /><b className="text-[14px]">k{sides}</b></span>)}
            <ChevronDown size={15} className={cx('opacity-60 transition-transform', open && 'rotate-180')} />
        </span>
        <span className="shrink-0 text-right leading-none">
            <span className="block font-display text-[25px] font-semibold">{percent(chance.first)}</span>
            <span className="mt-0.5 block text-[12.5px] text-fl-text-muted">se štěstím {percent(chance.pushed)}</span>
        </span>
    </button>
);

const Result = ({ draft, summary, successes, effects, damage, blocked, setBlocked, skullsAhead, pushed }) => {
    const failed = successes < 1;
    const { inverted } = draft.meta || {};
    const notes = [...new Set([...draft.notes, ...draft.modifiers.filter(item => item.on && item.note).map(item => item.note)])];
    const headline = inverted
        ? (failed ? 'Ruka se nezachvěla' : 'Soucit')
        : draft.kind === 'attack' ? (failed ? 'Mimo' : 'Zásah')
            : draft.kind === 'parry' || draft.kind === 'dodge' ? (failed ? 'Nevyšlo to' : draft.kind === 'dodge' ? 'Uhnul jsi' : 'Odraženo')
                : failed ? 'Nevyšlo to' : successes >= 3 ? 'Mistrně' : successes === 2 ? 'Výborně' : 'Povedlo se';
    return (
        <div className="pt-3" aria-live="polite">
            <div className="flex items-center gap-4">
                <div key={`${successes}-${pushed}`} className={cx('flex h-[84px] w-[84px] shrink-0 animate-stamp-in flex-col items-center justify-center cut-block', failed ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-fl-primary text-[#17120a]')}>
                    {failed ? <Skull size={44} /> : <><span className="font-display text-[46px] font-bold leading-[0.8]">{successes}</span><Swords size={19} className="mt-1.5" /></>}
                </div>
                <div className="min-w-0 flex-1">
                    <p className="font-display text-[31px] font-semibold leading-none">{headline}</p>
                    <p className="mt-1.5 text-[14.5px] leading-snug text-fl-text-muted">
                        {failed ? 'Žádný úspěch.' : `${successes} ${swordsWord(successes)}.`}
                        {summary.cancelled > 0 && ` Záporné kostky zrušily ${summary.cancelled}.`}
                        {(draft.kind === 'parry' || draft.kind === 'dodge') && !failed && ` Zrušíš tolik úspěchů útočníka.`}
                    </p>
                </div>
            </div>

            {effects.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                    {effects.map((effect, index) => (
                        <li key={`${effect.id}-${index}`} style={{ animationDelay: `${index * 90}ms` }} className={cx('animate-stamp-in border-2 border-current px-2 pb-0.5 pt-1 font-display text-[18px] font-bold leading-none', effect.tone === 'bad' ? '-rotate-2 text-fl-blood' : effect.tone === 'good' ? 'rotate-2 text-fl-will' : 'text-fl-text-muted')}>{effect.text}</li>
                    ))}
                </ul>
            )}

            {draft.kind === 'attack' && !draft.quarry && !failed && (
                <div className="mt-4 bg-fl-paper p-3 cut-block-alt">
                    <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                            <p className="text-[15px] font-bold leading-tight">Zranění Síly</p>
                            <p className="text-[13px] leading-snug text-fl-text-muted">Kritická tabulka: {CRIT_TYPES.find(type => type.id === draft.critTable)?.label.toLocaleLowerCase('cs') || 'tupá'}</p>
                        </div>
                        <span key={damage} className="animate-press-in font-display text-[52px] font-bold leading-[0.8] text-fl-blood">{damage}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-fl-border/60 pt-2">
                        <span className="text-[14.5px] font-bold leading-tight"><RuleText>Soupeř zrušil ⚔</RuleText></span>
                        <Stepper compact label="Zrušené úspěchy" value={blocked} min={0} max={summary.successes} onChange={setBlocked} />
                    </div>
                </div>
            )}
            {notes.length > 0 && !failed && (
                <ul className="mt-3 space-y-1 text-[14.5px] leading-snug text-fl-text-muted">
                    {notes.map(note => <li key={note}><RuleText>{note}</RuleText></li>)}
                </ul>
            )}
            {skullsAhead && <p className="mt-3 text-[15px] leading-snug text-fl-text-muted"><RuleText>{skullsAhead}</RuleText></p>}
        </div>
    );
};

/* Otrávená zbraň: jed hádže proti Výdrži cieľa (str. 113). */
const VenomRoll = ({ poison }) => {
    const row = useDiceRow();
    const [threat, setThreat] = useState(null);
    const info = POISONS[poison.type];
    const roll = async () => {
        const next = rollThreat(poison.potency);
        await row.roll(next.values, { kind: 'base' });
        setThreat(next.successes);
    };
    return (
        <div className="mt-2 bg-[#3d3a1c] p-3 text-[#f0ecc9] cut-block-alt">
            <div className="flex items-center gap-3">
                <Flask mini tone="venom" className="h-[34px] w-[26px] shrink-0" />
                <span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight">{info.name} jed, účinnost {poison.potency}</b><span className="block text-[13.5px] leading-snug opacity-80">když rána způsobí aspoň 1 zranění</span></span>
                {row.dice.length === 0 && <Button size="sm" kind="onDark" feel={null} onClick={roll}>Hodit jed</Button>}
            </div>
            {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} size={38} className="mt-2.5" />}
            {threat !== null && <p className="mt-2 animate-ink-in text-[15px] leading-snug"><RuleText>{threat > 0 ? `Cíl potřebuje na Výdrži aspoň ${threat} ⚔, pak ztratí jen 1 (${ATTRIBUTE_BY_ID[info.attribute].name}). Jinak ztrácí 1 každé kolo, dokud nepadne.` : `Slabá dávka: cíl ztratí jen 1 (${ATTRIBUTE_BY_ID[info.attribute].name}).`}</RuleText></p>}
        </div>
    );
};

const RollSheet = ({ request, onThrow, onResolve, onClose }) => {
    const char = useChar();
    const [ask, setAsk] = useState(request);
    const [draft, setDraft] = useState(() => createDraft(getChar(), request, { round: getChar().combat }));
    const resolved = useMemo(() => resolveDraft(draft), [draft]);
    const [roll, setRoll] = useState(null);
    const [phase, setPhase] = useState('ready');
    const [effects, setEffects] = useState([]);
    const [bonus, setBonus] = useState(0);
    const [blocked, setBlocked] = useState(0);
    const [afterHit, setAfterHit] = useState({});
    const [adjust, setAdjust] = useState(false);
    const [more, setMore] = useState(false);
    const [venom, setVenom] = useState(null);
    const applied = useRef({ base: 0, gear: new Map() });
    const done = useRef(false);
    const busy = useRef(false);
    const stage = useRef(null);
    const shakeOn = useSettings(state => state.shakeToRoll);

    const size = poolSize(resolved.pool);
    const handKey = JSON.stringify(resolved.pool);
    useEffect(() => {
        if (phase === 'ready') stage.current?.setHand(handOf(resolved.pool));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [handKey, phase]);

    const change = useCallback((patch) => {
        const next = { ...ask, ...patch };
        setAsk(next);
        setDraft(old => {
            const fresh = carryOver(createDraft(getChar(), next, { round: getChar().combat }), old);
            return patch.attack && fresh.weapon && !next.offer ? { ...fresh, title: `${ACTION_BY_ID[next.action || patch.attack]?.name} – ${fresh.weapon.name}` } : fresh;
        });
    }, [ask]);

    const settle = (rolled) => {
        const { successes } = summarizeRoll(rolled);
        stage.current?.highlight(highlightStates(rolled.dice));
        if (successes > 0) { playSuccess(successes); buzz('success'); markSkillUsed(draft.skill); } else { playFail(); tap('heavy'); }
        setPhase('result');
        busy.current = false;
    };

    const held = draft.kind === 'attack' && draft.weaponIndex !== null ? char.weapons?.[draft.weaponIndex] : null;
    const poisoned = held ? effectsOf(char, 'venom').find(effect => effect.weapon === held.id) : null;

    const throwNow = async () => {
        if (busy.current || size === 0) return;
        busy.current = true;
        // Hod, na ktorý chýba Vůle, sa nekoná.
        if (onThrow?.(draft) === false) {
            busy.current = false;
            return;
        }
        primeAudio();
        tap('medium');
        const rolled = rollPool(resolved.pool);
        setRoll(rolled);
        setPhase('rolling');
        spendRollEffects(draft.modifiers);
        // Otrávený šíp je preč po výstrele, čepeľ až po zásahu.
        setVenom(poisoned ? { ...poisoned.poison, id: poisoned.id } : null);
        if (poisoned && draft.weapon.traits.needsAmmo) useVenom(poisoned.id);
        await stage.current?.throwDice(rolled.dice);
        settle(rolled);
    };

    const stubborn = getTalentRank(char, 'houzevnatost') > 0;
    const pushable = canPush(roll, { allowed: draft.canPush, maxPushes: stubborn ? 99 : 1 });
    const pushPrice = roll?.pushes >= 1 ? 1 : 0;

    const pushNow = async () => {
        if (busy.current || !pushable) return;
        if (pushPrice && !spendWillpower(1, 'Houževnatost')) return;
        busy.current = true;
        tap('heavy');
        const next = pushRoll(roll);
        setRoll(next);
        setPhase('rolling');
        await stage.current?.throwDice(next.dice, { push: true });
        const summary = summarizeRoll(next);
        const gear = gearBanesByItem(next.dice, resolved.gearItems)
            .map(entry => ({ ...entry, total: entry.amount, amount: entry.amount - (applied.current.gear.get(entry.item.id) || 0) }))
            .filter(entry => entry.amount > 0);
        const list = applyPushConsequences({ attribute: draft.attribute, beast: draft.beast, baseBanes: summary.baseBanes - applied.current.base, gear, title: draft.title });
        applied.current = { base: summary.baseBanes, gear: new Map([...applied.current.gear, ...gear.map(entry => [entry.item.id, entry.total])]) };
        setEffects(current => [...current, ...list]);
        settle(next);
    };

    const summary = roll ? summarizeRoll(roll) : null;
    const successes = summary ? summary.successes + bonus : 0;
    const psychic = hasPsychicPower(char);
    const fighting = draft.kind === 'attack' && !draft.quarry;
    const hitTalents = fighting ? afterHitTalents(char, draft.weapon?.traits, ask.offer) : [];
    const extraDamage = hitTalents.reduce((sum, option) => sum + (option.ignoreArmor ? 0 : effectiveWillpower(afterHit[option.id] || 0, psychic)), 0);
    const damage = fighting && summary
        ? attackDamage({ successes: successes - blocked, weaponDamage: draft.weapon?.damage || 0, bonus: resolved.damageBonus + extraDamage })
        : 0;

    const prideReady = phase === 'result' && successes < 1 && char.pride?.trim() && !char.session?.prideUsed && !char.session?.prideGap && !draft.meta?.inverted && draft.canPush;
    const prideNow = async () => {
        if (busy.current) return;
        busy.current = true;
        usePride();
        const next = addDieToRoll(roll, 12);
        setRoll(next);
        setPhase('rolling');
        await stage.current?.throwDice(next.dice.map(die => ({ ...die, rerolled: false })), { push: true });
        if (summarizeRoll(next).successes < 1) losePride();
        settle(next);
    };

    const finish = useCallback(() => {
        if (done.current || !roll) return;
        done.current = true;
        const total = { ...summarizeRoll(roll) };
        total.successes += bonus;
        const text = draft.kind !== 'attack' ? '' : total.successes < 1 ? 'mimo' : draft.quarry ? '' : `zranění ${damage}`;
        logRoll({ title: draft.title, roll, summary: total, text });
        if (venom && total.successes > 0) useVenom(venom.id);
        onResolve?.(total.successes, { roll, draft, pushed: roll.pushes > 0, damage });
    }, [roll, bonus, draft, damage, venom, onResolve]);

    const close = () => { finish(); onClose(); };
    const again = () => {
        finish();
        done.current = false;
        applied.current = { base: 0, gear: new Map() };
        setRoll(null);
        setEffects([]);
        setBonus(0);
        setBlocked(0);
        setAfterHit({});
        setVenom(null);
        const next = withoutPaid(ask);
        setAsk(next);
        setDraft(old => carryOver(createDraft(getChar(), next, { round: getChar().combat }), old, ['aim', 'swing']));
        setPhase('ready');
    };

    const buyAfterHit = (option) => {
        if (!spendWillpower(1, option.label)) return;
        setAfterHit(current => ({ ...current, [option.id]: (current[option.id] || 0) + 1 }));
    };

    useShake(shakeOn && phase === 'ready' && size > 0, throwNow);
    useEffect(() => {
        if (!getSettings().quickRoll || request.careful) return undefined;
        const timer = setTimeout(throwNow, 350);
        return () => clearTimeout(timer);
        // Rýchly hod sa spustí raz, hneď po otvorení.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const attribute = ATTRIBUTE_BY_ID[draft.attribute];
    const parts = [
        attribute && `${attribute.name} ${draft.base}`,
        draft.beast && `${draft.beast.label} ${draft.base}`,
        draft.skill && `${SKILLS[draft.skill].name} ${draft.skillLevel}`,
        ...resolved.gearItems.filter(item => item.locked).map(item => `${item.label} ${[item.dice || '', item.die ? `k${item.die}` : ''].filter(Boolean).join(' a ')}`)
    ].filter(Boolean);
    // Účel sa vyberá len pri obyčajnom hode na dovednosť, hod s vlastným názvom ho už má.
    const activities = draft.kind === 'skill' && !request.activity && !request.action && !request.title ? activitiesFor(char).filter(activity => activity.skill === request.skill) : [];
    const weapon = draft.kind === 'attack' ? (ask.weaponIndex === null || ask.weaponIndex === undefined ? ask.weapon || UNARMED : char.weapons?.[ask.weaponIndex]) : null;
    const attackTypes = weapon ? attackTypesFor(weapon) : [];
    const weaponChoice = chargeWeapons(char, ask.action);
    const guards = draft.kind === 'parry' ? parryChoices(char) : [];
    const shownModifiers = draft.modifiers.filter(item => item.on || item.locked);
    const otherModifiers = draft.modifiers.filter(item => !item.on && !item.locked);
    const tools = draft.gear.filter(item => !item.locked);
    const rerolled = roll ? roll.dice.filter(isRerolledOnPush) : [];
    const pushChance = rerolled.length ? successChance({
        base: rerolled.filter(die => die.kind === 'base').length,
        skill: rerolled.filter(die => die.kind === 'skill').length,
        gear: rerolled.filter(die => die.kind === 'gear').length,
        artifacts: rerolled.filter(die => die.kind === 'artifact').map(die => die.sides)
    }).first : 0;
    const skulls = summary ? summary.baseBanes - applied.current.base : 0;
    const gearSkulls = summary ? summary.gearBanes - [...applied.current.gear.values()].reduce((sum, value) => sum + value, 0) : 0;
    const skullsAhead = phase === 'result' && pushable
        ? `Štěstí hodí znovu ${throwing(rerolled.length)} (šance na další ⚔ ${percent(pushChance)}).${skulls > 0 && attribute ? ` Už teď by stálo ${skulls} ${attribute.genitive}.` : ''}${skulls > 0 && draft.beast ? ` ${draft.beast.name} by ztratil ${skulls}.` : ''}${gearSkulls > 0 ? ` Výbava by ztratila ${gearSkulls}.` : ''}`
        : null;

    const footer = (dismiss) => (phase === 'result' ? (
        <div className="space-y-2">
            {prideReady && <Button kind="onDark" className="w-full" onClick={prideNow}><DieChip kind="artifact" sides={12} size={22} /> Hrdost: přidat k12</Button>}
            <div className="flex flex-wrap gap-2">
                {!onResolve && <Button kind="ghost" onClick={again} aria-label="Hodit znovu totéž" className="!px-3"><RotateCcw size={21} /></Button>}
                {pushable && <Button kind={successes > 0 ? 'onDark' : 'blood'} size="lg" className="flex-1 !px-3" feel="heavy" onClick={pushNow}>{pushPrice ? 'Štěstí za 1 Vůli' : 'Zkusit štěstí'}</Button>}
                <Button kind={successes > 0 || !pushable ? 'ember' : 'onDark'} size="lg" className="flex-1 !px-3" onClick={() => dismiss()}>{draft.resolveLabel || 'Hotovo'}</Button>
            </div>
        </div>
    ) : (
        <Button kind="ember" size="lg" className="w-full !min-h-[62px] !text-[21px]" disabled={phase === 'rolling' || size === 0} onClick={throwNow} feel={null}>
            <Dices size={25} />
            {phase === 'rolling' ? 'Kostky letí…' : size === 0 ? 'Nemáš čím házet' : `Hodit ${throwing(size)}`}
        </Button>
    ));

    return (
        <Sheet
            dark
            tall
            wide
            label={draft.title}
            onClose={close}
            footer={footer}
            bodyClass="!px-0 low:!overflow-hidden low:!pb-0"
            title={draft.title}
            subtitle={parts.join(' · ') || draft.description}
        >
            {(dismiss) => <div className="low:grid low:h-full low:grid-cols-2">
            <DiceStage ref={stage} className="h-[calc(var(--screen)*0.42)] max-h-[430px] min-h-[min(220px,calc(var(--screen)*0.5))] w-full low:h-full low:max-h-none low:min-h-0" label={roll ? `Padlo: ${roll.dice.map(die => die.value).join(', ')}` : `V ruce ${size} kostek`} />
            <div className="px-4 low:overflow-y-auto low:pb-3">
                {phase === 'result' ? (
                    <>
                        <Result draft={draft} summary={summary} successes={successes} effects={effects} damage={damage} blocked={blocked} setBlocked={setBlocked} skullsAhead={skullsAhead} pushed={roll.pushes} />
                        {successes > 0 && venom && fighting && <VenomRoll poison={venom} />}
                        {successes > 0 && hitTalents.map(option => (
                            <button key={option.id} type="button" disabled={Boolean(option.ignoreArmor && afterHit[option.id]) || afterHitTaken(option, afterHit)} onClick={() => { tap(); buyAfterHit(option); }} className="press mt-2 flex min-h-[48px] w-full items-center justify-between gap-3 bg-white/[0.06] px-3 py-2 text-left cut-block-alt disabled:opacity-60">
                                <span className="text-[15px] font-bold leading-tight">{option.label}</span>
                                <span className="shrink-0 text-[14px] font-bold text-fl-will">{afterHit[option.id] ? (option.ignoreArmor ? 'platí' : `+${effectiveWillpower(afterHit[option.id], psychic)}`) : '1 Vůle'}</span>
                            </button>
                        ))}
                        {draft.options.map(option => (
                            <Button key={option.id} kind="onDark" className="mt-2 w-full" onClick={() => { if (spendWillpower(1, option.label)) { setBonus(value => value + 1); playSuccess(1); } }}><RuleText>{`${option.label}: +1 ⚔ za 1 Vůli`}</RuleText></Button>
                        ))}
                        {needsAmmoRoll(draft) && !effects.some(effect => effect.id === 'ammo') && (
                            <Button kind="onDark" className="mt-2 w-full" onClick={() => {
                                const result = rollAmmo();
                                if (result) setEffects(current => [...current, { id: 'ammo', text: `Šípy ${result.value}${result.dropped ? (result.nextSides ? ` → k${result.nextSides}` : ' – došly') : ' – drží'}`, tone: result.dropped ? 'bad' : 'muted' }]);
                            }}>Hodit na šípy ({String(char.consumables?.arrows).toLowerCase()})</Button>
                        )}
                        {fighting && (
                            <div className="mt-2 flex gap-2 empty:hidden">
                                {draft.action === 'slash' && draft.weapon?.traits.sword && !ask.offer?.second && getTalentRank(char, 'sermir') >= 2 && (
                                    <Button kind="onDark" className="flex-1 !px-2" onClick={() => dismiss(() => openAttack({ weaponIndex: draft.weaponIndex, attack: 'slash', offer: { name: `Druhý cíl – ${draft.weapon.name}`, speed: 'free', second: true } }))}>Seknout i druhého</Button>
                                )}
                                {successes > 0 && <Button kind="onDark" icon={Skull} className="flex-1 !px-2" onClick={() => dismiss(() => openLayer('critical', { enemy: true, table: draft.critTable }))}>Soupeř padl</Button>}
                            </div>
                        )}
                    </>
                ) : (
                    <div className={cx('transition-opacity', phase === 'rolling' && 'pointer-events-none opacity-40')}>
                        <PoolLine pool={resolved.pool} chance={resolved.chance} open={adjust} onAdjust={() => setAdjust(value => !value)} />
                        {adjust && (
                            <div className="mb-2 grid grid-cols-2 gap-x-4 gap-y-1 bg-white/[0.05] p-3 cut-block-alt">
                                {[['base', 'Vlastnost'], ['skill', 'Dovednost'], ['gear', 'Vybavení']].map(([key, label]) => (
                                    <div key={key} className="flex items-center justify-between gap-1">
                                        <span className="text-[14px] font-bold">{label}</span>
                                        <Stepper compact label={label} value={draft.manual[key]} display={signed(draft.manual[key])} min={-12} max={12} onChange={value => setDraft(old => ({ ...old, manual: { ...old.manual, [key]: value } }))} />
                                    </div>
                                ))}
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-[14px] font-bold"><RuleText>Stačí ⚔</RuleText></span>
                                    <Stepper compact label="Potřebné úspěchy" value={draft.needed} min={1} max={9} onChange={value => setDraft(old => ({ ...old, needed: value }))} />
                                </div>
                                <div className="col-span-2 mt-1 flex gap-2">
                                    {[8, 10, 12].map(sides => (
                                        <button key={sides} type="button" onClick={() => { tap(); setDraft(old => ({ ...old, artifacts: [...old.artifacts, sides] })); }} className="press flex min-h-[44px] flex-1 items-center justify-center gap-1.5 bg-white/[0.07] text-[15px] font-bold cut-block-alt"><DieChip kind="artifact" sides={sides} size={20} />+k{sides}</button>
                                    ))}
                                    {draft.artifacts.length > 0 && <button type="button" onClick={() => { tap(); setDraft(old => ({ ...old, artifacts: old.artifacts.slice(0, -1) })); }} className="press min-h-[44px] px-3 text-[14px] font-bold text-fl-text-muted">Ubrat</button>}
                                </div>
                            </div>
                        )}

                        {weaponChoice.length > 1 && <ChoiceStrip label="Čím útočíš" value={ask.weaponIndex} options={weaponChoice} onChange={weaponIndex => change({ weaponIndex, attack: attackTypesFor(char.weapons[weaponIndex])[0] })} />}
                        {guards.length > 1 && <ChoiceStrip label="Čím odrážíš" value={ask.source === 'shield' ? 'shield' : `weapon-${ask.weaponIndex}`} options={guards} onChange={id => { const pick = guards.find(item => item.id === id); change({ source: pick.source, weaponIndex: pick.weaponIndex, title: `Odražení – ${pick.label}` }); }} />}
                        {attackTypes.length > 1 && <Segmented className="mb-2" label="Druh útoku" value={ask.attack} options={attackTypes.map(id => ({ id, label: ACTION_BY_ID[id].name }))} onChange={attack => change({ attack })} dark />}
                        {draft.range && (
                            <Segmented
                                className="mb-2" dark label="Vzdálenost" value={draft.range} onChange={range => change({ range })}
                                options={RANGES.filter(range => !draft.ranges || draft.ranges.includes(range.id)).map(range => ({ id: range.id, label: range.short, disabled: draft.maxRange ? RANGES.indexOf(range) > RANGES.indexOf(RANGE_BY_ID[draft.maxRange]) : false }))}
                            />
                        )}
                        {poisoned && <p className="mb-2 flex items-center gap-2.5 bg-[#3d3a1c] px-3 py-2 text-[15px] font-bold leading-tight text-[#f0ecc9] cut-block-alt"><Flask mini tone="venom" className="h-[28px] w-[22px] shrink-0" />{POISONS[poisoned.poison.type].name} jed na zbrani, účinnost {poisoned.poison.potency}</p>}
                        {activities.length > 0 && <ChoiceStrip label="Na co házíš" value={ask.activity || null} options={[{ id: null, label: 'Obecně' }, ...activities]} onChange={activity => change({ activity })} />}

                        <div className="flex items-center justify-between gap-2 py-1">
                            <span className="min-w-0"><span className="block text-[15.5px] font-bold leading-tight">Obtížnost</span><span className="block text-[13px] leading-tight text-fl-text-muted">{DIFFICULTIES.find(item => item.value === draft.difficulty)?.label}</span></span>
                            <Stepper label="Obtížnost" value={draft.difficulty} display={signed(draft.difficulty)} min={-3} max={3} onChange={difficulty => setDraft(old => ({ ...old, difficulty }))} tone={draft.difficulty < 0 ? 'text-fl-blood' : draft.difficulty > 0 ? 'text-fl-good' : ''} />
                        </div>
                        <div className="flex items-center justify-between gap-2 py-1">
                            <span className="min-w-0"><span className="block text-[15.5px] font-bold leading-tight">Pomoc společníků</span><span className="block text-[13px] leading-tight text-fl-text-muted">+1 za každého, nejvýš +3</span></span>
                            <Stepper label="Pomoc" value={draft.help} display={signed(draft.help)} min={0} max={3} onChange={help => setDraft(old => ({ ...old, help }))} />
                        </div>

                        {(shownModifiers.length > 0 || tools.length > 0) && (
                            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                {shownModifiers.map(item => <ModifierChip key={item.id} item={item} onToggle={id => setDraft(old => toggleModifier(old, id))} />)}
                                {tools.map(item => <ModifierChip key={item.id} item={{ ...item, source: 'gear' }} onToggle={id => setDraft(old => toggleGear(old, id))} />)}
                            </div>
                        )}
                        {otherModifiers.length > 0 && (
                            <>
                                <button type="button" onClick={() => { tap(); setMore(value => !value); }} aria-expanded={more} className="press mt-1 flex min-h-[46px] w-full items-center gap-2 text-left text-[15px] font-bold text-fl-text-muted">
                                    <ChevronDown size={17} className={cx('transition-transform', more && 'rotate-180')} />
                                    Další okolnosti ({otherModifiers.length})
                                </button>
                                {more && <div ref={reveal} className="grid animate-ink-in grid-cols-1 gap-1.5 sm:grid-cols-2">{otherModifiers.map(item => <ModifierChip key={item.id} item={item} onToggle={id => setDraft(old => toggleModifier(old, id))} />)}</div>}
                            </>
                        )}
                        {draft.description && parts.length > 0 && <p className="mt-3 pb-1 text-[14px] leading-snug text-fl-text-muted"><RuleText>{draft.description}</RuleText></p>}
                    </div>
                )}
            </div>
            </div>}
        </Sheet>
    );
};

export default RollSheet;
