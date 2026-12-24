/* Čo treba o spojení vedieť, a iba vtedy, keď to treba vedieť. */
import React, { useState } from 'react';
import { createBlank } from '../../layers/CharactersSheet.jsx';
import { bringChar, foundAgain } from '../../state/actions/party.js';
import { getSaved, reopenCharacter, useCharacters } from '../../state/characters.js';
import { forgetParty, myself, useParty } from '../../state/party.js';
import { navigate, openLayer } from '../../state/ui.js';
import { Button, cx } from '../../ui/kit.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { AlertTriangle, Hourglass, PenLine, RefreshCw } from '../../ui/icons.jsx';

const Notice = ({ icon: Icon = AlertTriangle, title, tone = 'bg-[#8f2416] text-[#fbeee0]', children, action }) => (
    <div role="status" className={cx('animate-ink-in px-3.5 py-3 cut-block', tone)}>
        <div className="flex items-start gap-3"><Icon size={23} className="mt-px shrink-0" /><div className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{title}</b>{children && <p className="mt-0.5 text-[14.5px] leading-snug opacity-90">{children}</p>}</div></div>
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
    </div>
);

const END = {
    left: { title: 'Už k téhle družině nepatříš', text: 'Postavy ti zůstaly v deníku.' },
    stranger: { title: 'Už k téhle družině nepatříš', text: 'Vypravěč nebo zakladatel tě odhlásil. Postavy ti zůstaly v deníku.' },
    ended: { title: 'Družina skončila', text: 'Zakladatel ji ukončil. Postavy ti zůstaly v deníku.' },
    unknown: { title: 'Server tuhle družinu nezná', text: 'Asi se přestěhoval na jiný účet. Z toho, co máš v zařízení, ji jde založit znovu a ostatní pozvat.' },
    version: { title: 'Appka je moc stará', text: 'Server už mluví novější řečí. Aktualizuj appku, nic se neztratí.' }
};

const close = () => { forgetParty(); reopenCharacter(); navigate('sheet'); };

export const Ending = () => {
    const { end, chars } = useParty(state => ({ end: state.end, chars: state.chars }));
    const [problem, setProblem] = useState('');
    const [busy, setBusy] = useState(false);
    if (!end) return null;
    const { title, text } = END[end] || END.left;
    const again = async () => {
        setBusy(true);
        setProblem(await foundAgain(chars.filter(id => getSaved()[id])) || '');
        setBusy(false);
    };
    return (
        <Notice title={title} action={end !== 'version' && <>
            {end === 'unknown' && <Button size="sm" kind="onDark" icon={RefreshCw} disabled={busy} onClick={again}>Založit znovu</Button>}
            <Button size="sm" kind="onDark" onClick={close}>Zavřít kartu</Button>
            {end !== 'unknown' && <Button size="sm" kind="onDark" onClick={() => openLayer('join')}>Mám pozvánku</Button>}
        </>}>{problem || text}</Notice>
    );
};

export const Offline = () => {
    const { off, waiting } = useParty(state => ({ off: state.link === 'offline' && !state.end, waiting: state.waiting }));
    if (!off) return null;
    return <Notice icon={Hourglass} tone="bg-fl-paper text-fl-surface" title="Bez spojení">{waiting ? 'Piš dál, změny dorazí ostatním, jakmile bude signál. Podávat si věci zatím nejde.' : 'Hrát můžeš dál. Ostatní uvidíš, jak vypadali naposledy.'}</Notice>;
};

/* Otvorená postava, ktorá s družinou nejde. */
export const Outsider = () => {
    const char = useCharacters(state => state.char);
    const { chars, on } = useParty(state => ({ chars: state.chars, on: state.on && !state.end }));
    if (!on || !char.id || chars.includes(char.id)) return null;
    return (
        <div className="flex items-center gap-3 bg-fl-paper px-3 py-2.5 cut-block-alt">
            <Sigil char={char} size={40} />
            <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug">{char.name || 'Bezejmenný'} s družinou zatím nejde.</p>
            <Button size="sm" kind="ink" onClick={() => bringChar(char.id)}>Vzít s sebou</Button>
        </div>
    );
};

/* Hráč, ktorý v družine ešte nemá postavu. Nová aj hotová ide s ňou hneď. */
export const Newcomer = () => {
    const open = useCharacters(state => Boolean(state.char.id));
    const missing = useParty(state => state.on && !state.end && state.chars.length === 0 && !myself(state)?.dm);
    if (!missing || open) return null;
    return (
        <div className="bg-fl-paper px-3.5 py-3 cut-block-alt">
            <b className="block text-[16.5px] leading-tight">Ještě tu nemáš postavu</b>
            <p className="mt-0.5 text-[14.5px] leading-snug text-fl-text-muted">Vytvoř si novou, nebo přiveď tu, za kterou už hraješ. Převezme i dnešní den.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
                <Button kind="ember" icon={PenLine} className="w-full whitespace-nowrap sm:w-auto sm:flex-[1.5]" onClick={() => openLayer('wizard')}>Vytvořit postavu</Button>
                <Button kind="ink" className="flex-1 whitespace-nowrap" onClick={() => openLayer('bring', { mine: true })}>Už postavu mám</Button>
                <Button kind="ink" className="flex-1 whitespace-nowrap" onClick={createBlank}>Prázdný list</Button>
            </div>
        </div>
    );
};
