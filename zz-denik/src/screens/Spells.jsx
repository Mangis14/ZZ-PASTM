/* Kniha kúziel: školy, stupne a čo sa postava už môže naučiť. */
import React, { useDeferredValue, useMemo, useState } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { canLearnSpell, isCaster, isPowerWord, isRitual, magicSchools, spellLimit } from '../rules/magic.js';
import { toRoman } from '../rules/talentBonuses.js';
import { useChar } from '../state/characters.js';
import { useSettings } from '../state/settings.js';
import useCentered from '../hooks/useCentered.js';
import { openLayer } from '../state/ui.js';
import { searchItems } from '../utils/search.js';
import { tap } from '../native/haptics.js';
import Highlight, { DidYouMean } from '../ui/Highlight.jsx';
import { CatalogLoading } from '../parts/CatalogLoading.jsx';
import BookHead from '../parts/BookHead.jsx';
import { Chip, Empty, SearchField, cx } from '../ui/kit.jsx';
import { Check, Wand2 } from '../ui/icons.jsx';

const Row = ({ spell, owned, open, query }) => (
    <li className="border-t border-fl-border/45 first:border-0">
        <button type="button" onClick={() => { tap(); openLayer('spell', { spell }); }} className="press flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
            <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center font-display text-[22px] font-bold leading-none', owned ? 'bg-[#54397f] text-[#f1eafc] cut-block' : 'hair-frame text-fl-will')}>{toRoman(Number(spell.rank) || 1)}</span>
            <span className={cx('min-w-0 flex-1', !owned && !open && 'opacity-80')}>
                <b className="block text-[17px] leading-tight"><Highlight text={spell.name} query={query} /></b>
                <span className="line-clamp-1 text-[14px] leading-snug text-fl-text-muted">{[isPowerWord(spell) && 'kouzelné slůvko', isRitual(spell) && 'rituál', spell.range, spell.duration].filter(Boolean).join(', ')}</span>
            </span>
            {owned && <Check size={20} className="shrink-0 text-fl-good" aria-label="ovládáš" />}
        </button>
    </li>
);

const Spells = () => {
    const { spells, isReady } = useCatalog();
    const char = useChar();
    const [school, setSchool] = useState(null);
    const [rank, setRank] = useState(null);
    const [mode, setMode] = useState('all');
    const [text, setText] = useState('');
    const query = useDeferredValue(text.trim());
    const caster = isCaster(char);
    const mine = useMemo(() => new Set(Object.keys(magicSchools(char))), [char]);
    const owned = useMemo(() => new Set((char.spells || []).map(spell => spell.id)), [char.spells]);
    const countRanks = useSettings(settings => settings.spellLimitByRank);
    const { limit } = spellLimit(char, { countRanks });
    const strip = useCentered(school);
    // Ľadové kúzla skupiny majú aj štvrtý stupeň.
    const levels = useMemo(() => [...new Set(Object.values(spells).flat().map(spell => Number(spell.rank) || 1))].sort(), [spells]);

    // Vlastné školy navrchu, za nimi obecná, z ktorej berie každý kúzelník.
    const schools = useMemo(() => Object.keys(spells).filter(id => spells[id]?.length > 0)
        .sort((a, b) => (mine.has(b) - mine.has(a)) || ((b === 'Obecná') - (a === 'Obecná')) || a.localeCompare(b, 'cs')), [spells, mine]);
    const groups = schools.filter(id => !school || id === school).map(id => {
        const list = searchItems(spells[id].map(spell => ({ ...spell, school: spell.school || id })).filter(spell => (
            (!rank || Number(spell.rank) === rank)
            && (mode === 'all' || (mode === 'known' ? owned.has(spell.id) : !owned.has(spell.id) && canLearnSpell(char, spell).ok))
        )), query, spell => [{ text: spell.name, weight: 1 }, { text: spell.ingredient, weight: 0.4 }, { text: spell.description, weight: 0.3 }]);
        return { id, list: query ? list : [...list].sort((a, b) => Number(a.rank) - Number(b.rank)) };
    }).filter(group => group.list.length > 0);

    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Kouzla">{caster && <span className="shrink-0 text-right text-[14px] font-bold leading-tight text-fl-will">umíš {owned.size}<span className="block text-fl-text-muted">unese {limit}</span></span>}</BookHead>
            <div className="sticky top-[calc(var(--app-header-height)-2px)] z-20 -mx-3.5 space-y-2 bg-fl-paper-bright px-3.5 pb-2 pt-1">
                <SearchField value={text} onChange={setText} placeholder="Název, pomůcka, účinek…" />
                <div ref={strip} className="scrollbar-hide -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5" data-no-drag>
                    {levels.map(value => <Chip key={value} active={rank === value} className="!min-w-[44px] justify-center !font-display !text-[19px]" onClick={() => setRank(rank === value ? null : value)}>{toRoman(value)}</Chip>)}
                    {caster && <Chip active={mode === 'learn'} onClick={() => setMode(mode === 'learn' ? 'all' : 'learn')}>Můžu se učit</Chip>}
                    {owned.size > 0 && <Chip active={mode === 'known'} onClick={() => setMode(mode === 'known' ? 'all' : 'known')}>Umím</Chip>}
                    {schools.map(id => <Chip key={id} active={school === id} onClick={() => setSchool(school === id ? null : id)}>{id}</Chip>)}
                </div>
            </div>
            {!isReady && <CatalogLoading className="py-10" />}
            {groups.map(group => (
                <section key={group.id} className="mt-4 first:mt-0">
                    <h2 className="flex items-baseline gap-2 font-display text-[25px] font-semibold leading-tight">{group.id}{mine.has(group.id) && <span className="font-sans text-[14px] font-bold text-fl-will">tvoje škola</span>}</h2>
                    <div className="hair-line mb-1" aria-hidden="true" />
                    <ul>{group.list.map(spell => <Row key={spell.id} spell={spell} owned={owned.has(spell.id)} open={!caster || canLearnSpell(char, spell).ok} query={query} />)}</ul>
                </section>
            ))}
            {isReady && groups.length === 0 && (
                <Empty icon={Wand2} title={mode === 'learn' ? 'Teď se nemáš co učit' : 'Takové kouzlo tu není'}>
                    {mode === 'learn' ? 'Zvyš stupeň školy nebo Bystrost, ať se ti do hlavy vejde víc.' : query && <DidYouMean names={schools.flatMap(id => spells[id].map(spell => spell.name))} query={query} onPick={setText} className="!text-[16px]" />}
                </Empty>
            )}
        </div>
    );
};

export default Spells;
