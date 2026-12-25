/* Postavy odinakiaľ: skopírovaný text alebo súbor. Prečítané dostane `onRead`.
   `all` = sťahujú sa sem všetky, nie jedna. */
import React, { useEffect, useRef, useState } from 'react';
import { readFile } from '../native/files.js';
import { readBackup } from '../state/backup.js';
import { Button, RowButton } from '../ui/kit.jsx';
import { PenLine, Upload } from '../ui/icons.jsx';

const BackupInput = ({ onRead, all = false }) => {
    const input = useRef(null);
    const asked = useRef(null); // otázka na schránku, na ktorú sa ešte čaká
    const [pasting, setPasting] = useState(false);
    const [text, setText] = useState('');
    const [problem, setProblem] = useState(null); // { at: 'text' | 'file', why }
    useEffect(() => () => { asked.current = null; }, []);

    const read = (source, at) => {
        const { characters, error } = readBackup(source);
        setProblem(error ? { at, why: error } : null);
        if (error) return;
        asked.current = null;
        setPasting(false);
        setText('');
        onRead(characters);
    };
    const pick = async (event) => {
        const [file] = event.target.files;
        event.target.value = '';
        if (!file) return;
        try {
            read(await readFile(file), 'file');
        } catch {
            setProblem({ at: 'file', why: 'Soubor se nepodařilo přečíst.' });
        }
    };
    /* Skopírovaná záloha sa načíta rovno zo schránky. Keď ju prehliadač nepustí alebo je
       v nej niečo iné, hráč vloží text do poľa sám. */
    const paste = async () => {
        const question = pasting ? null : {};
        asked.current = question;
        setPasting(!pasting);
        if (!question) return;
        const copied = await navigator.clipboard?.readText?.().catch(() => '');
        if (asked.current === question && copied && !readBackup(copied).error) read(copied, 'text');
    };
    const trouble = (at) => problem?.at === at && <span role="alert" className="font-bold leading-snug text-fl-blood">{problem.why}</span>;
    return (
        <div className="divide-y divide-fl-border/45">
            <div>
                <RowButton icon={PenLine} title="Vložit text" text={`Ve staré appce: Menu, Export, ${all ? 'Celá záloha, ' : ''}Kopírovat text`} expanded={pasting} onClick={paste} />
                {pasting && (
                    <div className="animate-ink-in pb-3">
                        <textarea value={text} onChange={event => { setText(event.target.value); setProblem(null); }} rows={4} aria-label="Text zálohy" placeholder="Sem vlož zkopírovanou zálohu" className="ink-frame w-full resize-none bg-transparent px-2 py-1.5 text-[16px] leading-snug outline-none placeholder:text-fl-text-muted" />
                        {trouble('text') && <p className="py-1 text-[15px]">{trouble('text')}</p>}
                        <Button kind="ember" className="mt-1.5 w-full" disabled={!text.trim()} onClick={() => read(text, 'text')}>Načíst</Button>
                    </div>
                )}
            </div>
            <div>
                <input ref={input} type="file" accept="application/json,.json,text/plain,.txt" onChange={pick} className="hidden" />
                <RowButton icon={Upload} title="Ze souboru" text={trouble('file') || `V deníku na jiném zařízení: Knihy, Postavy, ${all ? 'Všechny postavy' : 'ťuknout na ni a Poslat'}`} onClick={() => input.current?.click()} />
            </div>
        </div>
    );
};

export default BackupInput;
