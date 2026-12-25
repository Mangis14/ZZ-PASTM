/* Kniha talentov: vlastné povolanie navrchu, potom všetky ostatné. */
import React, { useDeferredValue, useMemo, useState } from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import { KIN_TALENTS } from '../data/kin_talents.js';
import { MAGIC_TALENTS } from '../data/magic_talents.js';
import { PROFESSION_BY_ID } from '../data/creation.js';
import { toRoman } from '../rules/talentBonuses.js';
import { useChar, useHasChar } from '../state/characters.js';
import { openLayer } from '../state/ui.js';
import { searchItems } from '../utils/search.js';
import { tap } from '../native/haptics.js';
import Highlight, { DidYouMean } from '../ui/Highlight.jsx';
import { CatalogLoading } from '../parts/CatalogLoading.jsx';
import BookHead from '../parts/BookHead.jsx';
import RuleText from '../ui/RuleText.jsx';
import { Chip, Empty, SearchField, cx } from '../ui/kit.jsx';
import { Star } from '../ui/icons.jsx';

const text = (talent) => talent.description || talent.ranks?.[0]?.description || '';
const fields = (talent) => [
    { text: talent.name, weight: 1 },
    { text: talent.profession || talent.kin, weight: 0.6 },
    { text: (talent.ranks || []).map(rank => rank.description).join(' ') || talent.description, weight: 0.3 }
];

const Row = ({ talent, rank, query, played }) => {
    const levels = talent.ranks?.length || 1;
    return (
        <li className="border-t border-fl-border/45 first:border-0">
            <button type="button" onClick={() => { tap(); openLayer('talent', { id: talent.id, talent }); }} className="press flex min-h-[62px] w-full items-center gap-3 py-2 text-left">
                {played && <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center font-display text-[22px] font-bold leading-none', rank ? 'bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-paper' : 'hair-frame text-fl-text-muted')}>{rank ? toRoman(rank) : ''}</span>}
                <span className="min-w-0 flex-1">
                    <b className="block text-[17px] leading-tight"><Highlight text={talent.name} query={query} /></b>
                    <span className="line-clamp-2 text-[14px] leading-snug text-fl-text-muted"><RuleText>{text(talent)}</RuleText></span>
                </span>
                {levels > 1 && (
                    <span className="flex shrink-0 flex-col gap-[3px]" aria-label={`${rank} z ${levels}`}>
                        {Array.from({ length: levels }, (_, index) => <span key={index} className={cx('h-[5px] w-4 cut-block', levels - index <= rank ? 'bg-fl-primary' : 'bg-fl-border')} />)}
                    </span>
                )}
            </button>
        </li>
    );
};

const Talents = () => {
    const { talents, isReady } = useCatalog();
    const char = useChar(state => ({ talents: state.talents, profession: state.profession, kin: state.kin }));
    const played = useHasChar();
    const [shown, setShown] = useState('all');
    const [text_, setText] = useState('');
    const query = useDeferredValue(text_.trim());
    const ranks = useMemo(() => new Map((char.talents || []).map(talent => [talent.id, Number(talent.rank) || 1])), [char.talents]);

    const groups = useMemo(() => {
        const professions = new Map();
        const own = PROFESSION_BY_ID[char.profession]?.catalog || char.profession;
        [...(talents.profession || []), ...MAGIC_TALENTS].forEach(talent => {
            professions.set(talent.profession, [...(professions.get(talent.profession) || []), talent]);
        });
        const mine = [...professions].sort(([a], [b]) => (b === own) - (a === own) || a.localeCompare(b, 'cs'));
        return [
            ...mine.map(([profession, list]) => ({ id: 'profession', title: profession, own: profession === own, list })),
            { id: 'general', title: 'Obecné', list: talents.general || [] },
            { id: 'kin', title: 'Rodové', list: KIN_TALENTS }
        ];
    }, [talents, char.profession]);
    const all = useMemo(() => groups.flatMap(group => group.list), [groups]);
    const visible = groups
        .filter(group => shown === 'all' || shown === 'mine' || group.id === shown)
        .map(group => ({ ...group, list: searchItems(shown === 'mine' ? group.list.filter(talent => ranks.has(talent.id)) : group.list, query, fields) }))
        .filter(group => group.list.length > 0);

    return (
        <div className="mx-auto max-w-2xl">
            <BookHead title="Talenty" />
            <div className="sticky top-[calc(var(--app-header-height)-2px)] z-20 -mx-3.5 space-y-2 bg-fl-paper-bright px-3.5 pb-2 pt-1">
                <SearchField value={text_} onChange={setText} placeholder="Název, povolání, co umí…" />
                <div className="scrollbar-hide -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5" data-no-drag>
                    <Chip active={shown === 'all'} onClick={() => setShown('all')}>Všechny</Chip>
                    {played && <Chip active={shown === 'mine'} onClick={() => setShown('mine')}>Moje ({ranks.size})</Chip>}
                    <Chip active={shown === 'profession'} onClick={() => setShown('profession')}>Povolání</Chip>
                    <Chip active={shown === 'general'} onClick={() => setShown('general')}>Obecné</Chip>
                    <Chip active={shown === 'kin'} onClick={() => setShown('kin')}>Rodové</Chip>
                </div>
            </div>
            {!isReady && <CatalogLoading className="py-10" />}
            {visible.map(group => (
                <section key={`${group.id}-${group.title}`} className="mt-4 first:mt-0">
                    <h2 className="flex items-baseline gap-2 font-display text-[25px] font-semibold leading-tight">{group.title}{group.own && <span className="font-sans text-[14px] font-bold text-fl-primary">tvoje povolání</span>}</h2>
                    <div className="hair-line mb-1" aria-hidden="true" />
                    <ul>{group.list.map(talent => <Row key={talent.id} talent={talent} rank={ranks.get(talent.id) || 0} query={query} played={played} />)}</ul>
                </section>
            ))}
            {isReady && visible.length === 0 && (
                <Empty icon={Star} title={shown === 'mine' && !query ? 'Zatím žádný talent' : 'Takový talent tu není'}>
                    {query && <DidYouMean names={all.map(talent => talent.name)} query={query} onPick={setText} className="!text-[16px]" />}
                </Empty>
            )}
        </div>
    );
};

export default Talents;
