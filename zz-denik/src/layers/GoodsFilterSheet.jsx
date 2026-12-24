/* Všetky ďalšie filtre zboží na jednom mieste. */
import React, { useMemo } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { activeFilterCount, browseGoods, goodsFilterGroups, knownFilters } from '../goods/browse.js';
import { MANY_THINGS_MAX_WP, MANY_THINGS_RANKS, MANY_THINGS_RANK_HINTS } from '../goods/manyThings.js';
import { useChar } from '../state/characters.js';
import { clearFilters, setBrowse, useBrowse } from '../state/goods.js';
import { toRoman } from '../rules/talentBonuses.js';
import { counted, craftTime } from '../utils/format.js';
import { effectiveWillpower, hasPsychicPower } from '../utils/kinModel.js';
import { moneyToCopper } from '../utils/money.js';
import { capital } from '../utils/prose.js';
import { getTalentRank } from '../utils/talents.js';
import Sheet from '../ui/Sheet.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Button, Chip, Hint, Segmented, Stepper } from '../ui/kit.jsx';

const toggled = (list, value) => (list.includes(value) ? list.filter(entry => entry !== value) : [...list, value]);

const Group = ({ group }) => {
    const toggle = (value) => setBrowse(state => ({ [group.state]: toggled(state[group.state], value) }));
    const onlyMine = group.mine.length > 0 && group.mine.length === group.selected.length && group.mine.every(value => group.selected.includes(value));
    const chips = (options) => (
        <div className="flex flex-wrap gap-1.5">
            {options.map(option => {
                const { value, label, hint } = typeof option === 'object' ? option : { value: option, label: group.key === 'time' ? <RuleText>{capital(craftTime(option))}</RuleText> : option };
                return <Chip key={value} active={group.selected.includes(value)} onClick={() => toggle(value)}>{label}{hint && <span className="font-medium opacity-75">{hint}</span>}</Chip>;
            })}
        </div>
    );
    return (
        <section>
            <div className="mb-1 flex min-h-[34px] items-center justify-between">
                <h3 className="font-display text-[21px] font-semibold leading-none">{group.label}</h3>
                {group.mine.length > 0 && <Chip active={onlyMine} className="!min-h-[34px] !text-[13.5px]" onClick={() => setBrowse({ [group.state]: onlyMine ? [] : group.mine })}>Jen moje talenty</Chip>}
            </div>
            {group.sections ? group.sections.map(section => (
                <div key={section.key} className="mb-2">
                    <h4 className="mb-1 text-[13.5px] font-bold text-fl-text-muted">{section.label}</h4>
                    {chips(section.options)}
                </div>
            )) : chips(group.options)}
        </section>
    );
};

const GoodsFilterSheet = ({ onClose }) => {
    const { itemsByCategory, allItems } = useCatalog();
    const char = useChar();
    const saved = useBrowse();
    const catalog = useMemo(() => ({ itemsByCategory, allItems }), [itemsByCategory, allItems]);
    const state = useMemo(() => knownFilters(saved, allItems), [saved, allItems]);
    const groups = useMemo(() => goodsFilterGroups(state, catalog, char), [state, catalog, char]);
    const psychicPower = hasPsychicPower(char);
    const found = useMemo(() => browseGoods(state, catalog, { char, purse: moneyToCopper(char.money), psychicPower }).list.length, [state, catalog, char, psychicPower]);
    const rank = getTalentRank(char, 'path_of_many_things');
    const setRank = (value) => setBrowse({ manyThingsRank: value, manyThingsWp: null });

    return (
        <Sheet tall title="Co hledáš?" onClose={onClose} footer={(close) => (
            <div className="flex flex-wrap gap-2">
                <Button kind="paper" disabled={activeFilterCount(state) === 0} onClick={clearFilters}>Zrušit filtry</Button>
                <Button kind="ember" className="flex-1" onClick={() => close()}>{found === 0 ? 'Nic takového není' : `Ukázat ${counted(found, ['věc', 'věci', 'věcí'])}`}</Button>
            </div>
        )}>
            <div className="space-y-5 pb-2">
                {groups.map(group => <Group key={group.key} group={group} />)}
                <section>
                    <h3 className="mb-1 font-display text-[21px] font-semibold leading-none">Cesta mnoha věcí</h3>
                    <Hint className="mb-1.5">{state.manyThingsRank ? `${MANY_THINGS_RANK_HINTS[state.manyThingsRank]}.` : 'Ukáže jen to, co Kupec vytáhne z tlumoku.'}</Hint>
                    <Segmented label="Úroveň talentu" value={state.manyThingsRank} onChange={setRank} options={[{ id: 0, label: 'Vypnuto' }, ...MANY_THINGS_RANKS.map(value => ({ id: value, label: `${toRoman(value)}${value === rank ? ' (tvoje)' : ''}` }))]} />
                    {state.manyThingsRank > 0 && (
                        <div className="mt-1.5 flex items-center justify-between gap-3">
                            <span className="min-w-0"><b className="block text-[16px] leading-tight">Nejvýš Vůle</b><span className="block text-[14px] text-fl-text-muted">{state.manyThingsWp === null ? 'cokoli do deseti' : `do ${effectiveWillpower(state.manyThingsWp, psychicPower)} ${state.manyThingsRank === 3 ? 'zlatých' : 'stříbrných'}`}</span></span>
                            <Stepper label="Vůle" value={state.manyThingsWp ?? MANY_THINGS_MAX_WP} min={1} max={MANY_THINGS_MAX_WP} onChange={value => setBrowse({ manyThingsWp: value === MANY_THINGS_MAX_WP ? null : value })} />
                        </div>
                    )}
                </section>
            </div>
        </Sheet>
    );
};

export default GoodsFilterSheet;
