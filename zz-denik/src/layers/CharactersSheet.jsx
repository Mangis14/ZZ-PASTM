/* Prepnutie postavy: erb, meno a kde v príbehu práve je. */
import React from 'react';
import { ATTRIBUTE_BY_ID, brokenAttributes } from '../rules/attributes.js';
import { dayWords } from '../rules/calendar.js';
import { QUARTERS } from '../rules/rest.js';
import { welcomeNew } from '../state/actions/party.js';
import { addCharacter, closeCharacter, openCharacter, useCharacters } from '../state/characters.js';
import { createDefaultCharacter } from '../state/characterModel.js';
import { isActive, myself, onCalendar, useParty } from '../state/party.js';
import { navigate, openLayer } from '../state/ui.js';
import { playPage } from '../ui/sound.js';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import Sigil from '../ui/Sigil.jsx';
import { Button, RowButton, cx } from '../ui/kit.jsx';
import { Check, Crown, Plus, Server, Users } from '../ui/icons.jsx';

export const byLastUse = (saved, char) => Object.values(char.id ? { ...saved, [char.id]: { ...char, lastSaved: Infinity } } : saved)
    .sort((a, b) => (Number(b.lastSaved) || 0) - (Number(a.lastSaved) || 0));

export const whereabouts = (char) => {
    const broken = brokenAttributes(char);
    const injuries = (char.criticalInjuries || []).length;
    return [
        `${dayWords(char.day, onCalendar(char.id))}, ${(QUARTERS[char.timeOfDay] || QUARTERS[0]).when}`,
        broken.length > 0 && `${ATTRIBUTE_BY_ID[broken[0]].name} na nule`,
        injuries > 0 && `zranění: ${injuries}`
    ].filter(Boolean).join(' · ');
};

export const createBlank = () => {
    const { id } = addCharacter({ ...createDefaultCharacter(), id: Date.now().toString() });
    navigate('sheet');
    welcomeNew(id);
};

const CharactersSheet = ({ onClose }) => {
    const { saved, char } = useCharacters(state => ({ saved: state.saved, char: state.char }));
    const list = byLastUse(saved, char);
    const { party, leads, going } = useParty(state => ({ party: isActive(state) ? state.shared.card?.name || 'Družina' : null, leads: Boolean(myself(state)?.dm), going: state.chars }));
    const lead = (close) => close(() => { tap('medium'); if (char.id) closeCharacter(); playPage(); navigate('party'); });
    const choose = (id, close) => {
        tap('medium');
        close(() => {
            if (id === char.id) return;
            openCharacter(id);
            playPage();
            navigate('sheet');
        });
    };
    return (
        <Sheet title="Postavy" onClose={onClose} footer={(close) => (
            <div className="flex flex-wrap gap-2">
                <Button kind="ember" size="lg" icon={Plus} className="flex-[1.5]" onClick={() => close(() => openLayer('wizard'))}>Nová postava</Button>
                <Button kind="paper" size="lg" className="flex-1 whitespace-nowrap !px-3" onClick={() => close(createBlank)}>Prázdný list</Button>
            </div>
        )}>
            {(close) => (
                <>
                    {party && leads && (
                        <button type="button" aria-current={!char.id || undefined} onClick={() => lead(close)} className="press flex min-h-[70px] w-full items-center gap-3 border-b border-fl-border/45 py-2 text-left">
                            <span className="flex h-[52px] w-12 shrink-0 items-center justify-center bg-fl-nav text-[#e7b25c] cut-block dark:bg-fl-paper"><Crown size={29} /></span>
                            <span className="min-w-0 flex-1"><b className="block truncate font-display text-[24px] font-semibold leading-none">Vypravěč</b><span className="mt-1 block truncate text-[15px] font-bold leading-tight">{party}</span></span>
                            {!char.id && <Check size={24} className="shrink-0 text-fl-primary" />}
                        </button>
                    )}
                    <ul>
                        {list.map(entry => {
                            const current = entry.id === char.id;
                            return (
                                <li key={entry.id} className="border-t border-fl-border/45 first:border-0">
                                    <button type="button" aria-current={current || undefined} onClick={() => choose(entry.id, close)} className="press flex min-h-[74px] w-full items-center gap-3 py-2 text-left">
                                        <Sigil char={entry} size={48} className="shrink-0" />
                                        <span className="min-w-0 flex-1">
                                            <b className="block truncate font-display text-[24px] font-semibold leading-none">{entry.name || 'Bezejmenný'}</b>
                                            <span className="mt-1 block truncate text-[15px] font-bold leading-tight">{[entry.kin, entry.profession].filter(Boolean).join(' · ') || 'Nepopsaný list'}</span>
                                            <span className={cx('block truncate text-[14px] leading-tight', brokenAttributes(entry).length ? 'text-fl-blood' : 'text-fl-text-muted')}>{whereabouts(entry)}</span>
                                            {party && going.includes(entry.id) && <span className="flex items-center gap-1 text-[14px] font-bold leading-tight text-fl-primary"><Users size={14} />{party}</span>}
                                        </span>
                                        {current && <Check size={24} className="shrink-0 text-fl-primary" />}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {list.length === 0 && <p className="py-6 text-center text-[16px] text-fl-text-muted">Zatím tu nikdo není. Vytvoř první postavu.</p>}
                    <RowButton icon={Server} title="Zálohy, import a sdílení" text="Přenos postav mezi zařízeními" className="mt-1 border-t border-fl-border" onClick={() => close(() => navigate('characters'))} />
                </>
            )}
        </Sheet>
    );
};

export default CharactersSheet;
