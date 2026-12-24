/* Koniec sedenia: otázky z Příručky, zkušenosti a tvrz. */
import React, { useState } from 'react';
import { SESSION_QUESTIONS } from '../rules/advancement.js';
import { counted } from '../utils/format.js';
import { EXPERIENCE_MAX } from '../utils/resources.js';
import { useChar } from '../state/characters.js';
import { endSession } from '../state/actions/learn.js';
import { adjustWillpower } from '../state/actions/vitals.js';
import { openLayer } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import { playStamp } from '../ui/sound.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Stamp, Switch, cx } from '../ui/kit.jsx';
import { Bookmark, Check, Flag } from '../ui/icons.jsx';

const NO_SESSION = {};
const points = (count) => counted(count, ['zkušenost', 'zkušenosti', 'zkušeností']);

const SessionSheet = ({ onClose }) => {
    const { session, experience, pride, hold } = useChar(char => ({ session: char.session || NO_SESSION, experience: Number(char.experience) || 0, pride: char.pride, hold: char.stronghold }));
    const [answers, setAnswers] = useState({ played: true, pride: Boolean(session.prideUsed) });
    const [home, setHome] = useState(false);
    const [done, setDone] = useState(null);
    const count = SESSION_QUESTIONS.filter(question => answers[question.id]).length;
    const finish = () => {
        const number = Number(session.number) || 1;
        const erased = Boolean(session.prideErased && pride);
        const result = endSession(answers);
        if (home) adjustWillpower(1, 'návrat do tvrze');
        setDone({ ...result, number, erased, chooseNew: Boolean(session.prideGap) && !pride });
    };
    if (done) {
        return (
            <Sheet title={`${done.number}. sezení je za tebou`} onClose={onClose} footer={(close) => (
                <div className="flex flex-wrap gap-2">
                    <Button kind="paper" size="lg" className="flex-1" onClick={() => close()}>Hotovo</Button>
                    <Button kind="ember" size="lg" icon={Bookmark} className="flex-1" onClick={() => close(() => openLayer('advance'))}>Učit se</Button>
                </div>
            )}>
                <div className="py-6 text-center">
                    <Stamp tone="text-fl-primary" className="!px-5 !text-[60px]">+{done.gained}</Stamp>
                    <p className="mt-4 font-display text-[25px] font-semibold leading-tight">Máš {points(experience)}</p>
                    {done.capped && <p className="mt-1 text-[15px] font-bold text-fl-blood">Strop je {EXPERIENCE_MAX}, zbytek propadl. Utrať něco.</p>}
                    {done.erased && <p className="mt-2 text-[15px] leading-snug">Hrdost tě zklamala. Příští sezení odehraješ bez ní a pak si zvolíš novou.</p>}
                    {done.chooseNew && <p className="mt-2 text-[15px] leading-snug">Sezení bez Hrdosti máš za sebou. Zvol si novou v záložce Postava.</p>}
                </div>
            </Sheet>
        );
    }
    return (
        <Sheet tall title="Konec sezení" subtitle={`${session.number || 1}. sezení. Za každé ano 1 zkušenost.`} onClose={onClose} footer={
            <Button kind="ember" size="lg" icon={Flag} className="w-full" onClick={finish}>Zapsat {points(count)}</Button>
        }>
            <ul>
                {SESSION_QUESTIONS.map(question => {
                    const on = Boolean(answers[question.id]);
                    return (
                        <li key={question.id} className="border-b border-fl-border/45">
                            <button type="button" aria-pressed={on} onClick={() => { tap(on ? 'light' : 'medium'); if (!on) playStamp(); setAnswers(current => ({ ...current, [question.id]: !on })); }} className="press flex min-h-[56px] w-full items-center gap-3 py-2 text-left">
                                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center', on ? 'bg-fl-primary text-white cut-block' : 'hair-frame')}>{on && <Check size={22} className="animate-stamp-in" />}</span>
                                <span className={cx('text-[16.5px] leading-snug', on && 'font-bold')}>{question.text}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            {!hold && <Switch checked={home} onChange={setHome} label="Vrátil ses do vlastní tvrze?" hint="Domov vrátí 1 Vůli." />}
            <Hint className="mt-1">Dovednosti použité v tomhle sezení a Hrdost se po zapsání vynulují.</Hint>
        </Sheet>
    );
};

export default SessionSheet;
