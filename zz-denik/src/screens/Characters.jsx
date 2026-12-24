/* Postavy: prepnutie, zdvojenie, zmazanie, zálohy a prenos medzi zariadeniami. */
import React, { useRef, useState } from 'react';
import { brokenAttributes } from '../rules/attributes.js';
import { exportAll, exportOne, lastBackup, legacyBackup, markBackup, readBackup } from '../state/backup.js';
import { addCharacter, addCharacters, openCharacter, removeCharacter, replaceAllCharacters, useCharacters } from '../state/characters.js';
import { navigate, openLayer, toast } from '../state/ui.js';
import { DAYS, counted, plural } from '../utils/format.js';
import { copyText } from '../native/clipboard.js';
import { readFile, sendFile } from '../native/files.js';
import { tap } from '../native/haptics.js';
import { confirmAction } from '../shell/Confirm.jsx';
import { byLastUse, createBlank, whereabouts } from '../layers/CharactersSheet.jsx';
import BookHead from '../parts/BookHead.jsx';
import Sigil from '../ui/Sigil.jsx';
import { Button, Empty, Hint, RowButton, Section, cx } from '../ui/kit.jsx';
import { ArrowRight, Check, ChevronDown, Copy, Download, PenLine, Plus, Share2, Trash2, Upload, Users } from '../ui/icons.jsx';

/* Oboje vráti true, len keď záloha naozaj odišla. */
const send = async ({ name, text }, title) => {
    try {
        const result = await sendFile(name, text, title);
        if (result === 'cancelled') return false;
        toast(result === 'saved' ? `Uloženo jako ${name}.` : 'Odesláno.');
        return true;
    } catch (error) {
        console.error('Záloha zlyhala', error);
        toast('Zálohu se nepodařilo uložit. Zkus ji zkopírovat.', 'error');
        return false;
    }
};
const copy = async (text) => {
    try {
        await copyText(text);
        toast('Zkopírováno. Vlož to v druhém zařízení do „Vložit text“.');
        return true;
    } catch (error) {
        console.error('Kopírovanie zlyhalo', error);
        toast('Zkopírovat se to nepovedlo. Pošli zálohu jako soubor.', 'error');
        return false;
    }
};

const Person = ({ char, current, open, onToggle }) => {
    const remove = async () => {
        const sure = await confirmAction({ title: `Smazat ${char.name || 'postavu'}?`, message: 'Zmizí i s kronikou a nepůjde vrátit. Radši si ji předtím pošli jako zálohu.', confirmLabel: 'Smazat navždy', danger: true });
        if (!sure) return;
        removeCharacter(char.id);
        toast(`${char.name || 'Postava'} je pryč.`, 'info');
    };
    const double = () => {
        const { id: _id, ...rest } = char;
        addCharacter({ ...rest, name: `${char.name || 'Bezejmenný'} (kopie)` });
        toast('Kopie je otevřená.');
    };
    return (
        <li className="border-t border-fl-border/45 first:border-0">
            <button type="button" aria-expanded={open} onClick={() => { tap(); onToggle(); }} className="press flex min-h-[72px] w-full items-center gap-3 py-2 text-left">
                <Sigil char={char} size={46} className="shrink-0" />
                <span className="min-w-0 flex-1">
                    <b className="block truncate font-display text-[24px] font-semibold leading-none">{char.name || 'Bezejmenný'}</b>
                    <span className="mt-1 block truncate text-[15px] font-bold leading-tight">{[char.kin, char.profession].filter(Boolean).join(' · ') || 'Nepopsaný list'}</span>
                    <span className={cx('block truncate text-[14px] leading-tight', brokenAttributes(char).length ? 'text-fl-blood' : 'text-fl-text-muted')}>{whereabouts(char)}</span>
                </span>
                {current && <Check size={22} className="shrink-0 text-fl-primary" aria-label="otevřená" />}
                <ChevronDown size={19} className={cx('shrink-0 text-fl-text-muted transition-transform duration-200', open && 'rotate-180')} />
            </button>
            {open && (
                <div className="grid animate-ink-in grid-cols-2 gap-2 pb-3 pt-0.5 sm:grid-cols-4">
                    <Button size="sm" kind="ink" className="min-h-[44px]" icon={ArrowRight} onClick={() => { openCharacter(char.id); navigate('sheet'); }}>Otevřít</Button>
                    <Button size="sm" kind="paper" className="min-h-[44px]" icon={Share2} onClick={() => send(exportOne(char.id), char.name || 'Postava')}>Poslat</Button>
                    <Button size="sm" kind="paper" className="min-h-[44px]" icon={Copy} onClick={double}>Zdvojit</Button>
                    <Button size="sm" kind="paper" className="min-h-[44px] !text-fl-blood" icon={Trash2} onClick={remove}>Smazat</Button>
                </div>
            )}
        </li>
    );
};

const Import = ({ first }) => {
    const input = useRef(null);
    const [pasting, setPasting] = useState(false);
    const [text, setText] = useState('');
    const [found, setFound] = useState(null);
    const finish = (message) => { toast(message); setFound(null); setPasting(false); setText(''); };
    const read = (source) => {
        const { characters, error } = readBackup(source);
        if (error) { toast(error, 'error'); return; }
        if (characters.length > 1) { setFound(characters); return; }
        addCharacters(characters);
        finish(`${characters[0].name || 'Postava'} je v deníku.`);
    };
    const pick = async (event) => {
        const [file] = event.target.files;
        event.target.value = '';
        if (!file) return;
        try {
            read(await readFile(file));
        } catch {
            toast('Soubor se nepodařilo přečíst.', 'error');
        }
    };
    const replace = async () => {
        const sure = await confirmAction({ title: 'Nahradit všechny postavy?', message: `Všechny současné postavy zmizí a nahradí je záloha (${counted(found.length, ['postava', 'postavy', 'postav'])}).`, confirmLabel: 'Nahradit', danger: true });
        if (sure) finish(`Obnoveno: ${replaceAllCharacters(found)}.`);
    };
    return (
        <Section title="Načíst" icon={Upload}>
            <input ref={input} type="file" accept="application/json,.json,text/plain,.txt" onChange={pick} className="hidden" />
            {found ? (
                <div className="animate-ink-in bg-fl-paper px-3.5 py-3 cut-block-alt">
                    <p className="text-[16px] font-bold leading-snug">V záloze {plural(found.length, ['je', 'jsou', 'je'])} {counted(found.length, ['postava', 'postavy', 'postav'])}: {found.map(char => char.name || 'Bezejmenný').join(', ')}.</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                        <Button kind="ember" className="flex-1" onClick={() => { addCharacters(found); finish(`Přidáno: ${found.length}.`); }}>Přidat k mým</Button>
                        <Button kind="ink" className="flex-1" onClick={replace}>Nahradit moje</Button>
                        <Button kind="ghost" onClick={() => setFound(null)}>Nechat být</Button>
                    </div>
                </div>
            ) : (
                <>
                    {first && <Hint className="mb-2">Máš postavy ve staré appce? Otevři v ní Menu, Export a Celou zálohu a dej Kopírovat text. Tady ho pak vlož.</Hint>}
                    <div className="flex gap-2">
                        <Button kind="ink" icon={Upload} className="flex-1" onClick={() => input.current?.click()}>Ze souboru</Button>
                        <Button kind="paper" icon={PenLine} className="flex-1" aria-expanded={pasting} onClick={() => setPasting(value => !value)}>Vložit text</Button>
                    </div>
                    {pasting && (
                        <div className="mt-2 animate-ink-in">
                            <textarea value={text} onChange={event => setText(event.target.value)} rows={4} aria-label="Text zálohy" placeholder="Sem vlož zkopírovanou zálohu" className="ink-frame w-full resize-none bg-transparent px-2 py-1.5 text-[14px] leading-snug outline-none placeholder:text-fl-text-muted" />
                            <Button kind="ember" className="mt-1.5 w-full" disabled={!text.trim()} onClick={() => read(text)}>Načíst</Button>
                        </div>
                    )}
                </>
            )}
        </Section>
    );
};

const Characters = () => {
    const { saved, char } = useCharacters(state => ({ saved: state.saved, char: state.char }));
    const [open, setOpen] = useState(null);
    const list = byLastUse(saved, char);
    const [last, setLast] = useState(lastBackup);
    const backUp = async (done) => { if (await done) { markBackup(); setLast(lastBackup()); } };
    const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
    const old = legacyBackup();
    return (
        <div className="mx-auto max-w-2xl space-y-6">
            <div>
                <BookHead title="Postavy" />
                <ul>{list.map(entry => <Person key={entry.id} char={entry} current={entry.id === char.id} open={open === entry.id} onToggle={() => setOpen(value => (value === entry.id ? null : entry.id))} />)}</ul>
                {list.length === 0 && <Empty icon={Users} title="Zatím nikdo">Vytvoř postavu, nebo si ji načti ze zálohy.</Empty>}
                <div className="mt-2 flex gap-2">
                    <Button kind="ember" icon={Plus} className="flex-[1.5]" onClick={() => openLayer('wizard')}>Nová postava</Button>
                    <Button kind="paper" icon={PenLine} className="flex-1 !px-3" onClick={createBlank}>Prázdný list</Button>
                </div>
            </div>
            {list.length > 0 && (
                <Section title="Zálohovat" icon={Download}>
                    <Hint className="mb-2">Postavy jsou jen v tomhle zařízení. {days === null ? 'Zálohu ještě nemáš.' : days < 1 ? 'Poslední záloha je dnešní.' : `Poslední záloha je stará ${counted(days, DAYS)}.`}</Hint>
                    <div className="flex gap-2">
                        <Button kind="ink" icon={Share2} className="flex-1" onClick={() => backUp(send(exportAll(), 'Záloha deníku'))}>Všechny postavy</Button>
                        <Button kind="paper" icon={Copy} className="flex-1" onClick={() => backUp(copy(exportAll().text))}>Kopírovat text</Button>
                    </div>
                    {old && <RowButton icon={Download} title="Data ze staré verze" text="Jak vypadala před převodem výbavy" className="mt-1" onClick={() => send({ name: 'zz_stara_data.json', text: old }, 'Data ze staré verze')} />}
                </Section>
            )}
            <Import first={list.length === 0} />
        </div>
    );
};

export default Characters;
