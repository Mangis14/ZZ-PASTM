/* Kúzla postavy podľa škôl, limit a rýchle seslanie. */
import React, { useMemo } from 'react';
import { useSpellText } from '../../hooks/useSpellText.js';
import { magicSchools, schoolRank, spellBook } from '../../rules/magic.js';
import { toRoman } from '../../rules/talentBonuses.js';
import { useChar } from '../../state/characters.js';
import { useSettings } from '../../state/settings.js';
import { navigate, openLayer } from '../../state/ui.js';
import { tap } from '../../native/haptics.js';
import { Button, Empty, Hint, cx } from '../../ui/kit.jsx';
import { BookOpen, Flame, Wand2 } from '../../ui/icons.jsx';

const SpellRow = ({ spell, status }) => (
    <li className="flex items-stretch gap-1 border-t border-fl-border/45 first:border-0">
        <button type="button" onClick={() => { tap(); openLayer('spell', { spell }); }} className="press flex min-h-[54px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left">
            <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center font-display text-[19px] font-bold leading-none cut-block', status === 'upcast' ? 'bg-[#8f2416] text-[#fbeee0]' : 'bg-[#54397f] text-[#f1eafc]')}>{toRoman(Number(spell.rank) || 1)}</span>
            <span className="min-w-0 flex-1">
                <b className="block truncate text-[16.5px] leading-tight">{spell.name}</b>
                <span className="block truncate text-[13.5px] leading-tight text-fl-text-muted">{[spell.range, spell.duration, spell.ingredient && `pomůcka: ${spell.ingredient}`].filter(Boolean).join(' · ')}</span>
                {status === 'upcast' && <span className="block text-[13px] font-bold leading-tight text-fl-blood">nad tvůj stupeň: +2 lebky</span>}
            </span>
        </button>
        <button type="button" onClick={() => { tap('medium'); openLayer('cast', { spell }); }} aria-label={`Seslat ${spell.name}`} className="press flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 text-fl-will"><Flame size={23} /><b className="text-[12.5px] leading-none">Seslat</b></button>
    </li>
);

const Spells = () => {
    const char = useChar();
    const countRanks = useSettings(state => state.spellLimitByRank);
    const current = useSpellText();
    const spells = useMemo(() => (char.spells || []).map(current), [char.spells, current]);
    const book = spellBook(char, { countRanks });
    const upcast = new Set(book.upcast.map(spell => spell.id));
    const schools = [...new Set([...Object.keys(magicSchools(char)), ...spells.map(spell => spell.school)])];
    return (
        <div className="space-y-4">
            {book.limit > 0 && (
                <div>
                    <div className="flex items-baseline justify-between"><b className="text-[15px]">Zapsaná kouzla</b><span className={cx('font-display text-[21px] font-semibold leading-none', book.over && 'text-fl-blood')}>{book.used}<span className="text-[15px] opacity-75">/{book.limit}</span></span></div>
                    {book.over && <Hint className="mt-1 font-bold !text-fl-blood">Nad limit. Zapomeň některé, nebo zvyš Bystrost či magický talent.</Hint>}
                </div>
            )}
            {spells.length === 0 && <Empty icon={Wand2} title="Kniha kouzel je prázdná">Kouzla se učíš hodem na Bystrost, nebo je dostaneš s novým stupněm školy.</Empty>}
            {schools.map(school => {
                const items = spells.filter(spell => spell.school === school).sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'cs'));
                if (items.length === 0) return null;
                const rank = schoolRank(char, school);
                return (
                    <div key={school}>
                        <h3 className="text-[14px] font-bold leading-none text-fl-will">{school}{rank > 0 && ` ${toRoman(rank)}`}</h3>
                        <ul>{items.map(spell => <SpellRow key={spell.id} spell={spell} status={upcast.has(spell.id) ? 'upcast' : null} />)}</ul>
                    </div>
                );
            })}
            <Button kind="ink" icon={BookOpen} className="w-full" onClick={() => navigate('spells')}>Kniha kouzel</Button>
        </div>
    );
};

export default Spells;
