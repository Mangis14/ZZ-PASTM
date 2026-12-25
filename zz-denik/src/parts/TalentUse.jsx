/* Použitie talentu: Vůle → účinok. Vybrať, koľko, a rovno zapísať. */
import React, { useMemo, useState } from 'react';
import { ATTRIBUTES, getAttribute } from '../rules/attributes.js';
import { applyTalentAction } from '../state/actions/talents.js';
import { useChar } from '../state/characters.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { getEffectiveWillpower, willpowerCost } from '../utils/talents.js';
import { unitFor, willPrice } from '../utils/format.js';
import { POISON_TYPES } from '../utils/poisons.js';
import { formatCoins, priceToCopper } from '../utils/money.js';
import { parseWeight } from '../utils/items.js';
import { searchItems } from '../utils/search.js';
import { tap } from '../native/haptics.js';
import RuleText from '../ui/RuleText.jsx';
import { Button, Hint, SearchField, Segmented, Stepper } from '../ui/kit.jsx';
import { Sparkles } from '../ui/icons.jsx';

const COMMON = new Set(['Zboží', 'Oblečení', 'Suroviny', 'Lektvary']);
const WEAPONS = new Set(['Zbraně nablízko', 'Střelné zbraně', 'Zbraně na dálku']);

const TalentUse = ({ talent, actions, action: preset, onDone }) => {
    const char = useChar();
    const { allItems } = useCatalog();
    const [actionId, setActionId] = useState(preset || actions[0].id);
    const [spent, setSpent] = useState(1);
    const [healing, setHealing] = useState({});
    const [poisonType, setPoisonType] = useState('deadly');
    const [query, setQuery] = useState('');

    const action = actions.find(item => item.id === actionId) || actions[0];
    const willpower = Number(char.willpower) || 0;
    const fixed = action.type === 'simple';
    const maxSpent = Math.min(willpower, Number(action.maxSpent) || willpower);
    const amount = fixed ? willpowerCost(char, action.cost || 1) : Math.max(1, Math.min(spent, Math.max(1, maxSpent)));
    const effective = getEffectiveWillpower(char, amount);
    const result = Math.min(action.maxResult?.(talent.rank) ?? Infinity, (action.useEffectiveWillpower === false ? amount : effective) * (Number(action.resultMultiplier) || 1));
    const { sign = '', resultLabel = '' } = action;
    const unit = unitFor(result, typeof resultLabel === 'function' ? resultLabel(talent.rank) : resultLabel);
    const fallen = ATTRIBUTES.filter(({ id }) => getAttribute(char, id).max > 0 && getAttribute(char, id).current === 0);
    const healed = Object.values(healing).reduce((sum, value) => sum + value, 0);
    const poisons = talent.id === 'path_of_poison' && talent.rank < 2 ? POISON_TYPES.slice(0, 1) : POISON_TYPES;
    const ready = willpower >= amount && (action.type !== 'heal' || healed > 0);

    const items = useMemo(() => {
        if (action.type !== 'item') return [];
        const limit = effective * (talent.rank >= 3 ? 100 : 10);
        const list = allItems
            .filter(item => COMMON.has(item.Category) || (talent.rank >= 2 && WEAPONS.has(item.Category)))
            .filter(item => parseWeight(item.Váha) < 2 && priceToCopper(item.price) > 0 && priceToCopper(item.price) <= limit);
        const found = searchItems(list, query, item => [{ text: item.Předmět, weight: 1 }, { text: item.Účinek, weight: 0.3 }]);
        return (query ? found : [...found].sort((a, b) => priceToCopper(b.price) - priceToCopper(a.price))).slice(0, 60);
    }, [action.type, allItems, effective, query, talent.rank]);

    const apply = (extra = {}) => {
        onDone(() => applyTalentAction({
            type: action.type, talentId: talent.id, actionId: action.id, rank: talent.rank, spent: amount, amount: result,
            actionLabel: action.title, resultText: unit && `${sign}${result} ${unit}`, run: action.run, description: action.description, healing, poisonType,
            quickApply: talent.rank >= 3, ...extra
        }));
    };

    return (
        <div>
            {actions.length > 1 && <Segmented wrap label="Co použiješ" value={action.id} onChange={id => { setActionId(id); setHealing({}); }} options={actions.map(item => ({ id: item.id, label: item.title }))} className="mb-3 [&>button]:basis-[45%]" />}
            <p className="text-[16px] leading-snug"><RuleText>{action.description}</RuleText></p>
            {!fixed && (
                <div className="mt-3 flex items-center justify-between gap-3 bg-[#54397f] px-4 py-3 text-[#f6f0ff] cut-block">
                    <span><span className="block text-[14px] font-bold leading-tight opacity-80">Vůle (máš {willpower})</span><Stepper label="Vůle" value={amount} min={1} max={Math.max(1, maxSpent)} onChange={value => { setSpent(value); setHealing({}); }} className="-ml-2.5" tone="!text-[36px]" /></span>
                    <span className="text-right"><b key={result} className="block animate-press-in font-display text-[50px] font-bold leading-[0.8]">{sign}{result}</b><span className="mt-1.5 block text-[14px] font-bold leading-tight opacity-80">{unit}</span></span>
                </div>
            )}
            {action.type === 'poison' && (
                <>
                    <p className="mb-1 mt-3 text-[14px] font-bold text-fl-primary">Druh jedu</p>
                    <Segmented wrap label="Druh jedu" value={poisonType} onChange={setPoisonType} options={poisons.map(poison => ({ id: poison.id, label: poison.label.replace(' jed', '') }))} className="[&>button]:basis-[45%]" />
                </>
            )}
            {action.type === 'heal' && (
                <div className="mt-3">
                    {fallen.length > 0 && <p className="text-[14px] font-bold text-fl-primary">Rozděl {result - healed} z {result}</p>}
                    {fallen.map(({ id, name }) => {
                        const { current, max } = getAttribute(char, id);
                        const free = Math.min(max - current, result - healed + (healing[id] || 0));
                        return (
                            <div key={id} className="flex items-center justify-between border-b border-fl-border/45">
                                <span className="text-[16px] font-bold">{name} <span className="font-display text-[19px] font-semibold text-fl-text-muted">{current + (healing[id] || 0)}/{max}</span></span>
                                <Stepper compact label={name} value={healing[id] || 0} min={0} max={Math.max(0, free)} onChange={value => setHealing(state => ({ ...state, [id]: value }))} />
                            </div>
                        );
                    })}
                    {fallen.length === 0 && <Hint className="font-bold !text-fl-blood">Funguje, jen když jsi vyřazený.</Hint>}
                </div>
            )}
            {action.type === 'item' ? (
                <div className="mt-3">
                    <SearchField value={query} onChange={setQuery} placeholder="Co z tašky vytáhneš?" />
                    <ul className="mt-1">
                        {items.map(item => (
                            <li key={item.id || item.Předmět} className="border-b border-fl-border/45">
                                <button type="button" disabled={!ready} onClick={() => { tap('medium'); apply({ item: { name: item.Předmět, weight: parseWeight(item.Váha) } }); }} className="press flex min-h-[50px] w-full items-center justify-between gap-3 py-1.5 text-left disabled:opacity-40">
                                    <span className="min-w-0"><b className="block truncate text-[16px] leading-tight">{item.Předmět}</b><span className="block truncate text-[13.5px] leading-tight text-fl-text-muted">{item.Účinek || item.Category}</span></span>
                                    <span className="shrink-0 text-[14px] font-bold text-fl-text-muted">{formatCoins(priceToCopper(item.price))}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                <Button kind="ember" size="lg" icon={Sparkles} className="mt-4 w-full" disabled={!ready} onClick={() => apply()}>{willpower < amount ? 'Nemáš Vůli' : `Použít za ${willPrice(amount)}`}</Button>
            )}
        </div>
    );
};

export default TalentUse;
