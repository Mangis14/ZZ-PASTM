/* Vstup do družiny: kód alebo odkaz, krátky pohľad na to, kto tam je, a potom
   meno a postava. */
import React, { useEffect, useRef, useState } from 'react';
import { insideOf, isAndroid, isApple } from '../../native/browser.js';
import { copyText } from '../../native/clipboard.js';
import { isNativePlatform } from '../../native/platform.js';
import { appLink, hostOf, inviteLink, readInvite, readServer, sayCode } from '../../party/code.js';
import { APP_SCHEME, enterParty, findServer, peekInvite, settleIn } from '../../state/actions/party.js';
import { getChar } from '../../state/characters.js';
import { getParty, isActive, useParty } from '../../state/party.js';
import { getSettings, setSetting } from '../../state/settings.js';
import { openLayer, toast } from '../../state/ui.js';
import Sheet from '../../ui/Sheet.jsx';
import { Button, Field, Hint } from '../../ui/kit.jsx';
import { ArrowUpRight, Copy, Crown, User, Users } from '../../ui/icons.jsx';
import CharPick from './CharPick.jsx';
import { NoServer } from './FoundPartySheet.jsx';

const onAndroid = !isNativePlatform && isAndroid(navigator.userAgent);
const inside = isNativePlatform ? null : insideOf(navigator.userAgent);
/* Safari a deník pridaný na plochu iPhonu majú každý svoje postavy. */
const inSafari = !isNativePlatform && inside === null && isApple(navigator.userAgent, navigator.maxTouchPoints) && !navigator.standalone;

/* Pozvánka sa má otvoriť inde: odkaz si tam hráč prenesie v schránke. */
const TakeAlong = ({ invite, kind, where }) => {
    const copy = async () => {
        try { await copyText(inviteLink(invite.server, invite)); toast(`Odkaz je ve schránce. Vlož ho ${where}.`); } catch { toast('Zkopírovat se to nepodařilo. Zkopíruj odkaz ze zprávy.', 'error'); }
    };
    return <Button kind={kind} size="sm" icon={Copy} className="mt-2.5" onClick={copy}>Zkopírovat odkaz</Button>;
};
/* Okno vo vnútri Messengera: postava by ostala len v ňom. */
const Inside = ({ invite }) => (
    <div role="note" className="mb-4 bg-fl-paper p-3 cut-block-alt">
        <p className="text-[16px] font-bold leading-snug">{inside ? `Tohle okno patří appce ${inside}` : 'Tohle okno patří jiné appce'}</p>
        <p className="mt-1 text-[15px] leading-snug">Deník by zůstal jen v ní. Otevři pozvánku v běžném prohlížeči: bývá to v nabídce s tečkami, nebo si odkaz zkopíruj.</p>
        <TakeAlong invite={invite} kind="ember" where="do prohlížeče" />
    </div>
);
/* Pozvánka otvorená v prehliadači sa dá poslať do nainštalovanej appky. */
const Elsewhere = ({ invite }) => (
    <>
        {onAndroid && <a href={appLink(APP_SCHEME, invite.server, invite)} className="press mt-4 flex min-h-[48px] items-center justify-center gap-2 bg-fl-paper px-4 text-[16px] font-bold cut-block-alt"><ArrowUpRight size={19} className="text-fl-primary" />Mám appku, otevřít v ní</a>}
        {inSafari && (
            <div className="mt-4">
                <Hint>Chceš mít deník na ploše jako appku? Dej v Safari Sdílet a Přidat na plochu, otevři ho odtud a teprve tam vlož pozvánku. Safari a plocha mají každé svoje postavy.</Hint>
                <TakeAlong invite={invite} kind="paper" where="do deníku na ploše" />
            </div>
        )}
    </>
);

const JoinSheet = ({ text = '', onClose }) => {
    const current = useParty(state => (isActive(state) ? { name: state.shared.card?.name, last: state.members.length === 1 } : null));
    const [code, setCode] = useState(() => { const invite = readInvite(text); return invite && !invite.server ? sayCode(invite) : text; });
    const [address, setAddress] = useState('');
    const [lost, setLost] = useState(false); // server sa nenašiel, treba adresu
    const [found, setFound] = useState(null); // { invite, kind, name, members, as }
    const [name, setName] = useState(getSettings().playerName || '');
    const [chars, setChars] = useState(() => [getChar().id].filter(Boolean));
    const [problem, setProblem] = useState('');
    const [busy, setBusy] = useState(false);
    const invite = readInvite(code);

    const look = async (raw) => {
        const wanted = readInvite(raw);
        if (!wanted) { setProblem('Tohle nevypadá jako kód ani odkaz.'); return; }
        setBusy(true);
        setProblem('');
        const server = wanted.server || readServer(address) || await findServer();
        if (!server) { setLost(true); setBusy(false); return; }
        const answer = await peekInvite({ ...wanted, server });
        setBusy(false);
        if (answer.problem) { setProblem(answer.problem); return; }
        // Druhé zariadenie tej istej družiny je v poriadku, vlastná pozvánka nie.
        if (isActive() && getParty().id === wanted.party) { setProblem(`V družině ${answer.name} už jsi.`); return; }
        setFound({ ...answer, invite: { ...wanted, server } });
    };
    // Pozvánka z odkazu sa otvorí rovno.
    const started = useRef(false);
    useEffect(() => { if (text && !started.current) { started.current = true; look(text); } });

    const paste = async () => {
        try {
            const said = await navigator.clipboard.readText();
            setCode(said.trim());
            look(said);
        } catch { setProblem('Schránka se nedá přečíst. Podrž prst v poli a vlož kód ručně.'); }
    };
    const enter = async (close) => {
        setBusy(true);
        setProblem('');
        const known = found.kind === 'pair';
        const going = known || found.kind === 'dm' ? [] : chars;
        const wrong = await enterParty({ ...found.invite, name: name.trim(), chars: going });
        setBusy(false);
        if (wrong) { setProblem(wrong); return; }
        if (!known) setSetting('playerName', name.trim());
        close(() => { settleIn(going, { known }); if (going.length > 0) openLayer('privacy'); });
    };

    if (!found) {
        return (
            <Sheet title="Přidat se k družině" onClose={onClose} footer={() => <Button kind="ember" size="lg" className="w-full" disabled={!invite || busy || (lost && !readServer(address))} onClick={() => look(code)}>{busy ? 'Hledá se…' : 'Najít družinu'}</Button>}>
                <div className="space-y-4">
                    <Field label="Kód nebo odkaz z pozvánky" value={code} onChange={value => { setCode(value); setProblem(''); }} autoFocus={!text} autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" inputClass="!text-[20px] !font-bold tracking-wide" onKeyDown={event => { if (event.key === 'Enter' && invite) look(code); }} />
                    {typeof navigator.clipboard?.readText === 'function' && <Button kind="paper" icon={Copy} className="w-full" onClick={paste}>Vložit ze schránky</Button>}
                    {lost && <NoServer value={address} onChange={setAddress} />}
                    {problem ? <p role="alert" className="text-[15.5px] font-bold leading-snug text-fl-blood">{problem}</p> : <Hint>Kód ti řekne ten, kdo družinu založil. Najde ho na kartě družiny pod „Pozvat do družiny“.</Hint>}
                </div>
            </Sheet>
        );
    }

    const known = found.kind === 'pair';
    const lead = found.kind === 'dm';
    return (
        <Sheet title={found.name || 'Družina'} subtitle={known ? 'Pokračuješ na dalším zařízení' : lead ? 'Pozvánka pro Vypravěče' : 'Pozvánka pro hráče'} onClose={onClose} footer={(close) => (
            <>
                {problem && <p role="alert" className="mb-2 text-[15px] font-bold leading-snug text-fl-blood">{problem}</p>}
                <Button kind="ember" size="lg" icon={lead ? Crown : Users} className="w-full" disabled={busy || (!known && !name.trim())} feel="medium" onClick={() => enter(close)}>{busy ? 'Vstupuje se…' : known ? `Pokračovat: ${found.as}` : current ? 'Přejít k téhle družině' : 'Přidat se'}</Button>
            </>
        )}>
            {inside !== null && <Inside invite={found.invite} />}
            <ul className="flex flex-wrap gap-1.5">
                {found.members.map((member, index) => { const Icon = member.dm ? Crown : User; return <li key={index} className="flex items-center gap-1.5 bg-fl-paper px-2.5 py-2 text-[15px] font-bold leading-none cut-block-alt"><Icon size={16} className="text-fl-primary" />{member.name}</li>; })}
            </ul>
            {current && <p className="mt-3 text-[15.5px] font-bold leading-snug text-fl-blood">Teď jsi v družině {current.name}. Vstupem sem z ní odejdeš{current.last ? ' a protože v ní nikdo další není, i s truhlou a kronikou zmizí' : ''}.</p>}
            {known ? <p className="mt-4 text-[16px] leading-snug">Tvoje postavy se sem stáhnou samy a změny se budou psát na obou místech.</p> : (
                <div className="mt-4 space-y-4">
                    <Field label="Jak se jmenuješ ty" value={name} maxLength={40} onChange={setName} placeholder="Ne postava, ale člověk u stolu" autoComplete="nickname" />
                    {lead ? <Hint>Uvidíš postavy hráčů i s inventářem, i to, co je skryté jen před družinou.</Hint> : (
                        <div><CharPick value={chars} onChange={setChars} />{chars.length > 0 && <Hint className="mt-0.5">Postavě se nastaví společný den. Co o ní ostatní uvidí, si vybereš hned potom.</Hint>}</div>
                    )}
                </div>
            )}
            <p className="mt-4 text-[14px] leading-snug text-fl-text-muted">Společná karta leží na <b className="break-all">{hostOf(found.invite.server)}</b>.</p>
            <Elsewhere invite={found.invite} />
        </Sheet>
    );
};

export default JoinSheet;
