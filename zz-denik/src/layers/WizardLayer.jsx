/* Nová postava: kniha, v ktorej sa strana po strane píše, kto postava je.
   Rozpísaná postava prežije aj zatvorenie appky. */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useDialog from '../hooks/useDialog.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { buildCharacter, createNewCharacterDraft, missingIn, stepsFor } from '../rules/newCharacter.js';
import { createDefaultCharacter } from '../state/characterModel.js';
import { welcomeNew } from '../state/actions/party.js';
import { addCharacter } from '../state/characters.js';
import { logEvent } from '../state/chronicle.js';
import { navigate, toast } from '../state/ui.js';
import { buzz, tap } from '../native/haptics.js';
import { playPage, playStamp } from '../ui/sound.js';
import { confirmAction } from '../shell/Confirm.jsx';
import Sigil from '../ui/Sigil.jsx';
import { Button, IconButton, cx } from '../ui/kit.jsx';
import { ArrowLeft, ArrowRight, Check, RotateCcw, X } from '../ui/icons.jsx';
import WhoStep from './wizard/WhoStep.jsx';
import AttributesStep from './wizard/AttributesStep.jsx';
import SkillsStep from './wizard/SkillsStep.jsx';
import TalentsStep from './wizard/TalentsStep.jsx';
import SpellsStep from './wizard/SpellsStep.jsx';
import GearStep from './wizard/GearStep.jsx';
import StoryStep from './wizard/StoryStep.jsx';

const KEY = 'fl_wizard_draft';
const PAGE = { who: WhoStep, attributes: AttributesStep, skills: SkillsStep, talents: TalentsStep, spells: SpellsStep, gear: GearStep, story: StoryStep };

const load = () => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        return saved?.version === 1 ? { ...createNewCharacterDraft(), ...saved } : createNewCharacterDraft();
    } catch {
        return createNewCharacterDraft();
    }
};
const store = (draft) => {
    try {
        if (draft) localStorage.setItem(KEY, JSON.stringify(draft));
        else localStorage.removeItem(KEY);
    } catch { /* bez miesta sa rozpísaná postava len neuloží */ }
};

const WizardLayer = ({ onClose }) => {
    const catalog = useCatalog();
    const [draft, setDraft] = useState(load);
    const [turn, setTurn] = useState('next');
    const [shake, setShake] = useState(0);
    const body = useRef(null);
    const steps = stepsFor(draft);
    const position = Math.min(draft.step, steps.length - 1);
    const step = steps[position];
    const missing = missingIn(draft, step.id);
    const last = position === steps.length - 1;
    const Page = PAGE[step.id];
    const started = Boolean(draft.kin || draft.profession || draft.name);

    useEffect(() => { store(started ? draft : null); }, [draft, started]);
    const change = (patch) => setDraft(state => (typeof patch === 'function' ? patch(state) : { ...state, ...patch }));
    const go = (target) => {
        if (target === position) return;
        setTurn(target > position ? 'next' : 'back');
        playPage();
        change({ step: target });
        body.current?.scrollTo(0, 0);
    };
    const back = () => (position > 0 ? go(position - 1) : onClose());
    const panel = useDialog(back);

    const finish = () => {
        const gap = steps.findIndex(item => missingIn(draft, item.id));
        if (gap !== -1) {
            go(gap);
            toast(`Ještě něco chybí: ${missingIn(draft, steps[gap].id).toLocaleLowerCase('cs')}.`, 'info');
            return;
        }
        const char = addCharacter(buildCharacter(draft, { ...createDefaultCharacter(), id: Date.now().toString() }, { talents: catalog.talents, spells: catalog.spells, items: catalog.allItems }));
        logEvent('note', `${char.name} vyráží do Zapovězených zemí.`);
        store(null);
        playStamp();
        buzz('success');
        onClose();
        navigate('sheet');
        toast(`${char.name} je na cestě.`);
        welcomeNew(char.id);
    };
    const next = () => {
        if (missing) {
            setShake(count => count + 1);
            buzz('warning');
            return;
        }
        if (last) finish();
        else { tap('medium'); go(position + 1); }
    };
    const restart = async () => {
        if (await confirmAction({ title: 'Začít od prázdného listu?', message: 'Rozepsaná postava zmizí.', confirmLabel: 'Začít znovu', danger: true })) {
            setDraft(createNewCharacterDraft());
            body.current?.scrollTo(0, 0);
        }
    };

    return createPortal(
        <div ref={panel} role="dialog" aria-modal="true" aria-label={`Nová postava: ${step.title}`} tabIndex={-1} className="wizard-in fixed inset-0 z-[110] flex flex-col bg-fl-card text-fl-surface outline-none">
            <header className="dark shrink-0 bg-[#17110b] px-3 pb-2.5 pt-[calc(var(--safe-top)+8px)] text-[#f1e6cd]">
                <div className="mx-auto flex max-w-2xl items-center gap-2.5">
                    <Sigil char={draft} size={40} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold leading-tight opacity-75">{[draft.name.trim() || 'Nová postava', draft.kin, draft.profession].filter(Boolean).join(', ')}</p>
                        <h2 className="font-display text-[27px] font-semibold leading-none">{step.title}</h2>
                    </div>
                    {started && <IconButton icon={RotateCcw} label="Začít znovu" onClick={restart} className="opacity-75" />}
                    <IconButton icon={X} size={23} label="Zavřít, rozepsané zůstane" onClick={onClose} />
                </div>
                <nav aria-label="Kroky" className="mx-auto mt-2 flex max-w-2xl gap-1">
                    {steps.map((item, index) => {
                        const reachable = index <= position || steps.slice(0, index).every(before => !missingIn(draft, before.id));
                        return (
                            <button key={item.id} type="button" disabled={!reachable} aria-current={index === position ? 'step' : undefined} aria-label={item.title} onClick={() => { tap(); go(index); }} className="group flex h-6 flex-1 items-center">
                                <span className={cx('block h-[7px] w-full -skew-x-12 transition-colors duration-300', index === position ? 'bg-[#e7b25c]' : index < position ? 'bg-[#a8752e]' : 'bg-white/15')} />
                            </button>
                        );
                    })}
                </nav>
            </header>
            <div ref={body} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
                <div key={step.id} className={cx('mx-auto max-w-2xl px-4 pb-8 pt-4', turn === 'next' ? 'wizard-next' : 'wizard-back')}><Page draft={draft} change={change} /></div>
            </div>
            <footer className="shrink-0 bg-fl-card px-4 pb-[calc(var(--safe-bottom)+12px)] pt-2.5 shadow-[0_-10px_18px_-12px_rgb(var(--fl-shade-rgb)/0.45)]">
                <div className="mx-auto flex max-w-2xl items-center gap-2.5">
                    {position > 0 && <Button kind="paper" size="lg" icon={ArrowLeft} aria-label="Zpět" className="!px-4" onClick={back} />}
                    <Button key={shake} kind={last && !missing ? 'ember' : 'ink'} size="lg" icon={last ? Check : undefined} feel={null} className={cx('flex-1', missing && 'opacity-60', shake > 0 && missing && 'animate-shake-hard')} onClick={next}>
                        {missing || (last ? 'Vyrazit' : <>{steps[position + 1].title}<ArrowRight size={21} /></>)}
                    </Button>
                </div>
            </footer>
        </div>,
        document.body
    );
};

export default WizardLayer;
