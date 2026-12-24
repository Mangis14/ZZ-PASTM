/* Talenty postavy. Tie, ktoré sa dajú použiť, majú tlačidlo rovno v zozname. */
import React from 'react';
import { useChar } from '../../state/characters.js';
import { definitionOf } from '../../state/actions/learn.js';
import { browseRecipes } from '../../state/goods.js';
import { navigate, openLayer } from '../../state/ui.js';
import { recipesOf, talentUses } from '../../rules/paths.js';
import { toRoman } from '../../rules/talentBonuses.js';
import { KIN_TALENTS } from '../../data/kin_talents.js';
import { tap } from '../../native/haptics.js';
import { Button, Empty, cx } from '../../ui/kit.jsx';
import RuleText from '../../ui/RuleText.jsx';
import { Bookmark, Hammer, Sparkles, Star } from '../../ui/icons.jsx';

const groupOf = (talent) => {
    if (KIN_TALENTS.some(item => item.id === talent.id)) return 'kin';
    return talent.profession || definitionOf(talent)?.profession ? 'profession' : 'general';
};
const GROUPS = [['kin', 'Rod'], ['profession', 'Povolání'], ['general', 'Obecné']];

const TalentRow = ({ talent, willpower }) => {
    const definition = definitionOf(talent);
    const description = definition?.ranks?.[talent.rank - 1]?.description || talent.description;
    const usable = talentUses(talent).length > 0;
    const recipes = recipesOf(talent);
    return (
        <li className="flex items-stretch gap-1 border-t border-fl-border/45 first:border-0">
            <button type="button" onClick={() => { tap(); openLayer('talent', { id: talent.id }); }} className="press flex min-w-0 flex-1 gap-3 py-2.5 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-fl-nav font-display text-[20px] font-bold leading-none text-[#e7b25c] cut-block dark:bg-fl-paper">{toRoman(talent.rank)}</span>
                <span className="min-w-0 flex-1">
                    <b className="block font-display text-[20px] font-semibold leading-tight">{talent.name}</b>
                    <span className="line-clamp-2 text-[14.5px] leading-snug text-fl-text-muted"><RuleText>{description}</RuleText></span>
                </span>
            </button>
            {recipes && <button type="button" onClick={() => { tap('medium'); browseRecipes(recipes); navigate('zbozi'); }} aria-label={`Co vyrobí ${talent.name}`} className="press flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 text-fl-primary"><Hammer size={22} /><b className="text-[12.5px] leading-none">Vyrobit</b></button>}
            {usable && <button type="button" disabled={willpower < 1} onClick={() => { tap('medium'); openLayer('talent', { id: talent.id, use: true }); }} aria-label={`Použít ${talent.name}`} className="press flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 text-fl-will disabled:opacity-30"><Sparkles size={22} /><b className="text-[12.5px] leading-none">Použít</b></button>}
        </li>
    );
};

const Talents = () => {
    const talents = useChar(char => char.talents || []);
    const willpower = useChar(char => Number(char.willpower) || 0);
    return (
        <div className="space-y-4">
            {talents.length === 0 && <Empty icon={Star} title="Zatím žádný talent">Talenty jsou v knize talentů. Za zkušenosti si koupíš další.</Empty>}
            {GROUPS.map(([id, label]) => {
                const items = talents.filter(talent => groupOf(talent) === id);
                if (items.length === 0) return null;
                return (
                    <div key={id}>
                        <h3 className={cx('text-[14px] font-bold leading-none text-fl-primary')}>{label}</h3>
                        <ul>{items.map(talent => <TalentRow key={talent.id} talent={talent} willpower={willpower} />)}</ul>
                    </div>
                );
            })}
            <div className="flex gap-2">
                <Button kind="ink" icon={Star} className="flex-1" onClick={() => navigate('talents')}>Kniha talentů</Button>
                <Button kind="paper" icon={Bookmark} className="flex-1" onClick={() => openLayer('advance')}>Za zkušenosti</Button>
            </div>
        </div>
    );
};

export default Talents;
