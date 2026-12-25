/* Sesielanie: Vůle → sila, pomôcka, grimoár, bezpečné kúzlenie cez Vystupování,
   hod, prípadná nehoda. Domáce pravidlá majú prednosť pred Příručkou. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { effectTime, spellDuration } from '../rules/effects.js';
import { castPlan, castResult, ingredientFate, ingredientHelps, isPowerWord, isRitual, reducedDice, rollMagicMishap, spellBook } from '../rules/magic.js';
import { rollDie } from '../rules/dice.js';
import { toRoman } from '../rules/talentBonuses.js';
import { useSpellText } from '../hooks/useSpellText.js';
import { useChar } from '../state/characters.js';
import { useSettings } from '../state/settings.js';
import { spendWillpower } from '../state/actions/vitals.js';
import { spendFightAction } from '../state/actions/combat.js';
import { startEffect } from '../state/actions/effects.js';
import { openRoll } from '../state/actions/rolls.js';
import { logEvent } from '../state/chronicle.js';
import { navigate, openLayer, toast } from '../state/ui.js';
import { DICE, counted, willPrice } from '../utils/format.js';
import { reveal } from '../utils/motion.js';
import { buzz, tap } from '../native/haptics.js';
import { playSuccess } from '../ui/sound.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import MishapCard from '../parts/MishapCard.jsx';
import Sheet from '../ui/Sheet.jsx';
import SpellCircle from '../ui/SpellCircle.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Empty, Hint, SearchField, SourceTag, Switch, cx } from '../ui/kit.jsx';
import { searchItems } from '../utils/search.js';
import { BookOpen, Check, Flame, Hourglass, Minus, Plus, RotateCcw, Shield, Skull, Sparkles, Wand2 } from '../ui/icons.jsx';


const mishapFor = (skulls) => {
    const next = rollMagicMishap(skulls);
    logEvent('magic', `Magická nehoda ${next.value}: ${next.entry?.title}`);
    return next;
};
/* Kto list zavrie, kým sa kocky kutáľajú, dozvie sa výsledok aspoň správou. */
const report = ({ name, power, skulls }) => toast(
    `${name}: síla ${power}${skulls ? ' a magická nehoda' : ''}.`, skulls ? 'error' : 'info',
    skulls ? { label: 'Hodit nehodu', onAction: () => openLayer('mishap', { result: mishapFor(skulls) }) } : null
);

const Choose = ({ spells, upcast, onPick }) => {
    const [query, setQuery] = useState('');
    const shown = searchItems([...spells].sort((a, b) => a.school.localeCompare(b.school, 'cs') || a.rank - b.rank), query, spell => [{ text: spell.name, weight: 1 }, { text: spell.school, weight: 0.5 }]);
    return (
        <>
            {spells.length > 8 && <SearchField value={query} onChange={setQuery} placeholder="Hledat kouzlo" className="mb-2" />}
            <ul>
                {shown.map(spell => (
                    <li key={spell.id} className="border-t border-fl-border/45 first:border-0">
                        <button type="button" onClick={() => { tap(); onPick(spell); }} className="press flex min-h-[56px] w-full items-center gap-3 py-1.5 text-left">
                            <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center font-display text-[19px] font-bold leading-none cut-block', upcast.has(spell.id) ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-[#54397f] text-[#f1eafc]')}>{toRoman(Number(spell.rank) || 1)}</span>
                            <span className="min-w-0 flex-1"><b className="block truncate text-[17px] leading-tight">{spell.name}</b><span className="block truncate text-[14px] leading-tight text-fl-text-muted">{spell.school} · {spell.range}</span></span>
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
};

const CastSheet = ({ spell: initial = null, onClose }) => {
    const char = useChar();
    const countRanks = useSettings(state => state.spellLimitByRank);
    const [picked, setSpell] = useState(initial);
    const current = useSpellText();
    const spell = useMemo(() => current(picked), [current, picked]);
    const [spent, setSpent] = useState(1);
    const [ingredient, setIngredient] = useState(false);
    const [grimoire, setGrimoire] = useState(false);
    const [safe, setSafe] = useState(null);
    const [result, setResult] = useState(null);
    const [mishap, setMishap] = useState(null);
    const [watched, setWatched] = useState(false);
    const paid = useRef(0);
    const flying = useRef(null);
    useEffect(() => () => { if (flying.current) report(flying.current); }, []);
    const row = useDiceRow();
    const mishapRow = useDiceRow();

    const spells = useMemo(() => (char.spells || []).map(current), [char.spells, current]);
    const upcast = useMemo(() => new Set(spellBook(char, { countRanks }).upcast.map(item => item.id)), [char, countRanks]);
    const willpower = Number(char.willpower) || 0;

    if (!spell) {
        return (
            <Sheet title="Co sesíláš?" subtitle={`Vůle ${willpower}`} onClose={onClose} tall={spells.length > 6}>
                {(close) => (spells.length === 0
                    ? <Empty icon={Wand2} title="Kniha kouzel je prázdná"><Button kind="ink" icon={BookOpen} className="mt-3" onClick={() => close(() => navigate('spells'))}>Otevřít knihu kouzel</Button></Empty>
                    : <Choose spells={spells} upcast={upcast} onPick={setSpell} />)}
            </Sheet>
        );
    }

    const amount = Math.max(1, Math.min(spent, result ? paid.current : Math.max(1, willpower)));
    const plan = castPlan(char, spell, { spent: amount, grimoire, ingredient });
    const dice = reducedDice(plan, safe || 0);
    const sure = plan.powerFromWill + plan.ingredientPower;
    const locked = Boolean(result) || row.rolling;
    const lasts = result ? spellDuration(spell.duration, result.power, spell.description, plan.powerFromWill) : null;
    const reset = () => { setResult(null); setMishap(null); setSafe(null); setWatched(false); row.clear(); mishapRow.clear(); };

    const rollSafe = () => openRoll({
        kind: 'skill', skill: 'performance', activity: 'safeCast', title: 'Bezpečné kouzlení',
        description: `Každý úspěch ubere jednu kostku, nejvýš ${plan.maxReduction}.`,
        modifiers: [
            ...(plan.safeBonus ? [{ id: 'known', label: 'Vyšší kouzla školy', value: plan.safeBonus, on: true, source: 'homebrew', hint: `${plan.safeBonus}× +1` }] : []),
            ...(ingredient ? [{ id: 'ingredient', label: 'Pomůcka', value: 1, on: true, source: 'homebrew', hint: spell.ingredient }] : [])
        ],
        resolveLabel: 'Použít'
    }, { onResolve: (successes) => setSafe(Math.min(plan.maxReduction, successes)) });

    const cast = async () => {
        if (!spendWillpower(amount, spell.name)) return;
        paid.current = amount;
        spendFightAction('cast', { speed: isPowerWord(spell) ? 'fast' : 'slow', label: spell.name });
        const values = Array.from({ length: dice }, () => rollDie(6));
        const outcome = castResult(plan, values);
        logEvent('magic', `${spell.name} – síla ${outcome.power}${outcome.skulls ? `, lebky ${outcome.skulls}` : ''}`, { dice: values.map(value => ['number', 6, value]) });
        flying.current = { name: spell.name, ...outcome };
        if (values.length) await row.roll(values, { kind: 'number' });
        flying.current = null;
        setResult(outcome);
        buzz(outcome.skulls ? 'warning' : 'success');
        playSuccess(Math.max(1, outcome.swords));
    };
    const rollMishap = async () => {
        const next = mishapFor(result.skulls);
        await mishapRow.roll([Math.floor(next.rolled / 10), next.rolled % 10], { kind: 'number' });
        setMishap(next);
        buzz('error');
    };

    return (
        <Sheet
            tall
            onClose={onClose}
            label={spell.name}
            header={<div><h2 className="font-display text-[29px] font-semibold leading-none">{spell.name}</h2><p className="mt-1 text-[14.5px] font-bold leading-snug text-fl-will">{spell.school}, {toRoman(plan.spellRank)}. stupeň{isPowerWord(spell) ? ' · kouzelné slůvko' : isRitual(spell) ? ' · rituál' : ''}</p></div>}
            footer={(close) => (result ? (
                <div className="flex flex-wrap gap-2">
                    <Button kind="paper" size="lg" icon={RotateCcw} aria-label="Seslat znovu" className="!px-4" onClick={reset} />
                    {result.skulls > 0 && !mishap
                        ? <Button kind="blood" size="lg" icon={Skull} className="flex-1" disabled={mishapRow.rolling} feel={null} onClick={rollMishap}>Magická nehoda</Button>
                        : <Button kind="ember" size="lg" className="flex-1" onClick={() => close()}>Hotovo</Button>}
                </div>
            ) : (
                <Button kind="ember" size="lg" icon={Flame} className="w-full !min-h-[60px] !text-[20px]" disabled={willpower < 1 || row.rolling} feel={null} onClick={cast}>{willpower < 1 ? 'Nemáš Vůli' : `Seslat za ${willPrice(amount)}`}</Button>
            ))}
        >
            <p className="text-[14.5px] leading-snug text-fl-text-muted">{[spell.range && `Dosah: ${spell.range}`, spell.duration && `trvání: ${spell.duration}`].filter(Boolean).join(', ')}</p>
            <div className="mt-3 bg-[#432c69] pb-3 pt-2 text-[#c7b2ee] cut-block [--circle-core:#432c69]">
                <div className={cx('flex items-stretch', locked && 'pointer-events-none')}>
                    <button type="button" aria-label="Méně Vůle" disabled={amount <= 1 || locked} onClick={() => { tap(); setSpent(amount - 1); }} className="press flex min-w-0 flex-1 items-center justify-center text-[#f6f0ff] transition-opacity disabled:opacity-20"><Minus size={32} /></button>
                    <SpellCircle name={spell.name} school={spell.school} lit={Math.min(5, result ? result.power : amount)} mood={row.rolling ? 'cast' : !result ? 'idle' : result.skulls ? 'mishap' : 'done'} className="h-[218px] w-[218px] shrink-0">
                        <p key={result ? `r${result.power}` : `p${sure}`} className="animate-press-in font-display text-[66px] font-bold leading-[0.8] text-[#f9f5ff]">{result ? result.power : sure}</p>
                    </SpellCircle>
                    <button type="button" aria-label="Více Vůle" disabled={amount >= willpower || locked} onClick={() => { tap(); setSpent(amount + 1); }} className="press flex min-w-0 flex-1 items-center justify-center text-[#f6f0ff] transition-opacity disabled:opacity-20"><Plus size={32} /></button>
                </div>
                <p className="mt-1.5 text-center text-[15px] font-bold leading-tight text-[#f6f0ff]">{result ? `Síla ${result.power}: ${[`${plan.powerFromWill} z Vůle`, plan.ingredientPower && '+1 pomůcka', result.swords && `+${result.swords} z kostek`].filter(Boolean).join(', ')}` : `Síla aspoň ${sure} za ${willPrice(amount)}, ${dice === 0 ? 'bez rizika nehody' : counted(dice, DICE)}`}</p>
            </div>

            {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} size={50} className="mt-4" />}
            {plan.upcast && <p className="mt-3 flex items-start gap-2 text-[15px] font-bold leading-snug text-fl-blood"><Skull size={18} className="mt-0.5 shrink-0" />Kouzlo je o stupeň nad tebou: 2 lebky máš jisté.</p>}

            {!locked && (
                <div className="mt-2 divide-y divide-fl-border/50">
                    {ingredientHelps(spell) && <Switch checked={ingredient} onChange={setIngredient} label={`Pomůcka: ${spell.ingredient}`} hint={`+1 síla, u bezpečného kouzlení +1 kostka. ${ingredientFate(spell)}`.trim()} />}
                    <Switch checked={grimoire} onChange={setGrimoire} label="Kouzlím z grimoáru" hint="O kostku méně, tedy menší riziko. V boji krátká akce na nalistování." />
                    {plan.safeAvailable && (
                        <div className="flex items-center gap-3 py-2.5">
                            <Shield size={24} className="shrink-0 text-fl-will" />
                            <span className="min-w-0 flex-1"><b className="flex items-center gap-1.5 text-[16px] leading-tight">Bezpečné kouzlení<SourceTag source="homebrew" /></b><span className="block text-[13.5px] leading-snug text-fl-text-muted">{safe === null ? `Vystupování${plan.safeBonus ? ` +${plan.safeBonus}` : ''}, ubere až ${plan.maxReduction}` : safe > 0 ? `O ${safe} ${safe === 1 ? 'kostku' : 'kostky'} méně` : 'Nevyšlo, házíš všemi'}</span></span>
                            <Button size="sm" kind="paper" disabled={safe !== null} onClick={rollSafe}>{safe === null ? 'Hodit' : 'Hotovo'}</Button>
                        </div>
                    )}
                </div>
            )}

            {result && !row.rolling && (
                <div className="mt-3 animate-ink-in">
                    {result.skulls > 0 ? (
                        <p className="flex items-center justify-center gap-1.5 text-[17px] font-bold text-fl-blood">{Array.from({ length: Math.min(6, result.skulls) }, (_, index) => <Skull key={index} size={24} />)}<span className="ml-1">{result.skulls === 1 ? 'Malá nehoda' : result.skulls === 2 ? 'Nehoda' : 'Vážná nehoda'}</span></p>
                    ) : <p className="flex items-center justify-center gap-2 text-[17px] font-bold text-fl-good"><Sparkles size={21} />Bez nehody</p>}
                    {lasts && (
                        <Button kind="paper" icon={watched ? Check : Hourglass} className="mt-3 w-full" disabled={watched} onClick={() => { setWatched(true); startEffect({ kind: 'spell', name: spell.name, note: `Síla ${result.power}`, ...lasts }); }}>{watched ? 'Trvání hlídá deník' : `Hlídat trvání: ${effectTime(lasts)}`}</Button>
                    )}
                    {mishapRow.dice.length > 0 && <DiceRow dice={mishapRow.dice} rolling={mishapRow.rolling} size={54} highlight={false} className="mt-3" />}
                    {mishap && !mishapRow.rolling && (
                        <div ref={reveal} className="mt-3 space-y-2 pb-1">
                            <p className="text-center text-[14px] font-bold text-fl-text-muted">Padlo {mishap.rolled}{mishap.shift ? `, podle lebek ${mishap.shift > 0 ? '+' : '−'}${Math.abs(mishap.shift)} = ${mishap.value}` : ''}</p>
                            <MishapCard result={mishap} />
                        </div>
                    )}
                </div>
            )}
            <div className="mt-4 whitespace-pre-line border-t border-fl-border pt-3 text-[15.5px] leading-relaxed prose-book"><RuleText>{spell.description}</RuleText></div>
            {!locked && <Hint className="mt-3">Lebky na kostkách znamenají nehodu: jedna mírnou, každá nad dvě horší. Kouzlo se povede vždy.</Hint>}
            {!initial && !locked && <button type="button" onClick={() => { tap(); setSpell(null); reset(); }} className="press mt-2 min-h-[44px] text-[15px] font-bold text-fl-primary">Vybrat jiné kouzlo</button>}
            {result && <span className="sr-only" aria-live="polite">Síla kouzla {result.power}, lebky {result.skulls}.</span>}
        </Sheet>
    );
};

export default CastSheet;
