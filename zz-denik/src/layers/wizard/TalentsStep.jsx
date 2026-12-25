/* Strana 4: cesta povolania a obecné talenty. */
import React, { useDeferredValue, useState } from 'react';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { KIN_TALENT_BY_KIN } from '../../data/kin_talents.js';
import { canDeepenPath, generalTalentCount, isMagic, pathsFor } from '../../rules/newCharacter.js';
import { searchItems } from '../../utils/search.js';
import { tap } from '../../native/haptics.js';
import { playStamp } from '../../ui/sound.js';
import Highlight, { DidYouMean } from '../../ui/Highlight.jsx';
import { CatalogLoading } from '../../parts/CatalogLoading.jsx';
import RuleText from '../../ui/RuleText.jsx';
import { SearchField, Segmented, SourceTag, cx } from '../../ui/kit.jsx';
import { Check, X } from '../../ui/icons.jsx';
import { Label, Tile } from './parts.jsx';

const TalentsStep = ({ draft, change }) => {
    const { talents, isReady } = useCatalog();
    const [text, setText] = useState('');
    const query = useDeferredValue(text.trim());
    const kinTalent = KIN_TALENT_BY_KIN[draft.kin];
    const paths = pathsFor(draft, talents.profession);
    const path = paths.find(talent => talent.id === draft.path);
    const count = generalTalentCount(draft);
    const general = talents.general || [];
    const chosen = draft.general.map(id => general.find(talent => talent.id === id)).filter(Boolean);
    const full = chosen.length >= count;
    const list = searchItems(general, query, talent => [{ text: talent.name, weight: 1 }, { text: talent.ranks?.[0]?.description, weight: 0.35 }]);
    const toggle = (id) => {
        const on = draft.general.includes(id);
        if (!on && full) return;
        tap(on ? 'light' : 'medium');
        if (!on) playStamp();
        change(state => ({ ...state, general: on ? state.general.filter(item => item !== id) : [...state.general, id] }));
    };
    return (
        <>
            {kinTalent && <p className="mb-4 flex items-start gap-2.5 bg-fl-paper px-3 py-2.5 text-[15px] leading-snug cut-block-alt"><Check size={20} className="mt-px shrink-0 text-fl-good" /><span><b>{kinTalent.name}</b> máš v krvi: <RuleText>{kinTalent.ranks[0].description}</RuleText></span></p>}
            <Label className="!mt-0">{isMagic(draft) ? 'Škola magie' : 'Cesta povolání'}</Label>
            {!isReady && !isMagic(draft) && <CatalogLoading className="py-6" />}
            <div role="radiogroup" aria-label="Cesta povolání" className="space-y-1.5">
                {paths.map(talent => {
                    const active = talent.id === draft.path;
                    return (
                        <Tile key={talent.id} active={active} onClick={() => change(state => ({ ...state, path: talent.id, spells: {} }))} className="block w-full px-3.5 py-2.5">
                            <b className="block font-display text-[22px] font-semibold leading-tight">{talent.name}</b>
                            <span className="mt-0.5 block text-[15px] leading-snug opacity-90"><RuleText>{talent.magic ? talent.description : talent.ranks?.[0]?.description || talent.description}</RuleText></span>
                            {active && draft.pathRank === 2 && talent.ranks?.[1] && <span className="mt-1.5 block animate-ink-in text-[15px] leading-snug opacity-90"><b>II:</b> <RuleText>{talent.ranks[1].description}</RuleText></span>}
                        </Tile>
                    );
                })}
            </div>
            {path && canDeepenPath(draft) && (
                <div className="mt-2">
                    <Segmented label="Stupeň cesty" value={draft.pathRank} onChange={value => change(state => ({ ...state, pathRank: value, general: state.general.slice(0, generalTalentCount({ ...state, pathRank: value })) }))} options={[{ id: 1, label: 'I. stupeň' }, { id: 2, label: 'Rovnou II, o obecný méně' }]} />
                    <SourceTag source="homebrew" className="mt-1.5" />
                </div>
            )}

            <Label aside={count > 0 ? `${chosen.length} z ${count}` : undefined}>Obecné talenty</Label>
            {count === 0 ? <p className="text-[15px] leading-snug text-fl-text-muted">Vyměnil jsi je za druhý stupeň cesty.</p> : (
                <>
                    {chosen.length > 0 && <ul className="mb-2 flex flex-wrap gap-1.5">{chosen.map(talent => <li key={talent.id}><button type="button" onClick={() => toggle(talent.id)} className="press flex min-h-[42px] animate-press-in items-center gap-1.5 bg-fl-primary px-3 text-[15px] font-bold text-white cut-block">{talent.name}<X size={15} /></button></li>)}</ul>}
                    <div className="sticky top-0 z-10 -mx-4 bg-fl-card px-4 pb-2 pt-1"><SearchField value={text} onChange={setText} placeholder="Hledat mezi talenty" /></div>
                    <ul>
                        {list.map(talent => {
                            const on = draft.general.includes(talent.id);
                            return (
                                <li key={talent.id} className="border-t border-fl-border/45 first:border-0">
                                    <button type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(talent.id)} className="press flex w-full items-start gap-3 py-2.5 text-left disabled:opacity-45">
                                        <span className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center', on ? 'bg-fl-primary text-white cut-block' : 'hair-frame')}>{on && <Check size={17} />}</span>
                                        <span className="min-w-0 flex-1"><b className="block text-[17px] leading-tight"><Highlight text={talent.name} query={query} /></b><span className="block text-[14.5px] leading-snug text-fl-text-muted"><RuleText>{talent.ranks?.[0]?.description || talent.description}</RuleText></span></span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {list.length === 0 && query && <DidYouMean names={general.map(talent => talent.name)} query={query} onPick={setText} className="py-4 !text-[16px]" />}
                </>
            )}
        </>
    );
};

export default TalentsStep;
