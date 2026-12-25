/* Kto z mojich postáv pôjde s družinou, kým sa zakladá alebo sa do nej vstupuje. */
import React from 'react';
import { useCharacters } from '../../state/characters.js';
import { openLayer } from '../../state/ui.js';
import { tap } from '../../native/haptics.js';
import { Hint, RowButton, cx } from '../../ui/kit.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { Check, Upload } from '../../ui/icons.jsx';
import { byLastUse } from '../CharactersSheet.jsx';

export const useOwn = () => {
    const { saved, char } = useCharacters(state => ({ saved: state.saved, char: state.char }));
    return byLastUse(saved, char);
};

/* Postava ako riadok na ťuknutie, vpravo je jej znamienko. */
export const CharRow = ({ char, pressed, onClick, children }) => (
    <li className="border-t border-fl-border/45 first:border-0">
        <button type="button" aria-pressed={pressed} onClick={() => { tap(); onClick(); }} className="press flex min-h-[60px] w-full items-center gap-3 py-1.5 text-left">
            <Sigil char={char} size={40} className="shrink-0" />
            <span className="min-w-0 flex-1"><b className="block truncate font-display text-[21px] font-semibold leading-none">{char.name || 'Bezejmenný'}</b><span className="mt-1 block truncate text-[14px] leading-none text-fl-text-muted">{[char.kin, char.profession].filter(Boolean).join(' · ') || 'Nepopsaný list'}</span></span>
            {children}
        </button>
    </li>
);

const CharPick = ({ value, onChange }) => {
    const own = useOwn();
    const bring = () => openLayer('bring', { onPick: id => onChange(list => [...list, id]) });
    return (
        <div>
            <p className="mb-1 text-[13px] font-bold leading-none text-fl-primary">Kdo jde s družinou</p>
            {own.length > 0 && (
                <ul className="border-b border-fl-border/45">
                    {own.map(char => {
                        const on = value.includes(char.id);
                        return (
                            <CharRow key={char.id} char={char} pressed={on} onClick={() => onChange(on ? value.filter(id => id !== char.id) : [...value, char.id])}>
                                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center', on ? 'bg-fl-primary text-white cut-block' : 'hair-frame')}>{on && <Check size={21} />}</span>
                            </CharRow>
                        );
                    })}
                </ul>
            )}
            <RowButton icon={Upload} title={own.length > 0 ? 'Přivést odjinud' : 'Už postavu mám'} text="Ze staré appky, z jiného zařízení nebo ze zálohy" onClick={bring} />
            {own.length === 0 && <Hint className="mt-0.5">Novou si vytvoříš hned potom, k družině se přidá sama.</Hint>}
        </div>
    );
};

export default CharPick;
