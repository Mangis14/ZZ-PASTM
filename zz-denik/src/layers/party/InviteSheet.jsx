/* Pozvánka: QR kód pre toho, kto sedí vedľa, odkaz do správy a kód na
   nadiktovanie. Zvlášť pre hráčov, pre Vypravěče a pre moje ďalšie zariadenie. */
import React, { useEffect, useState } from 'react';
import { Share } from '@capacitor/share';
import { inviteFor, makeInvite } from '../../state/actions/party.js';
import { isKeeper, myself, useParty } from '../../state/party.js';
import { toast } from '../../state/ui.js';
import { copyText } from '../../native/clipboard.js';
import { confirmAction } from '../../shell/Confirm.jsx';
import QrCode from '../../ui/QrCode.jsx';
import Sheet from '../../ui/Sheet.jsx';
import { Button, Hint, Segmented } from '../../ui/kit.jsx';
import { Copy, Crown, RefreshCw, Share2, User, Users } from '../../ui/icons.jsx';

const TEXT = {
    join: 'Pro hráče. Kdo pozvánku otevře, vybere si postavu a jde s vámi.',
    dm: 'Pro Vypravěče. Uvidí inventáře i to, co je skryté jen před družinou. Neposílej ji hráčům, platí jen jednou.',
    pair: 'Pro tvůj druhý telefon nebo počítač. Uvidíš na něm stejné postavy. Platí 15 minut a jen jednou.',
    back: 'Pro hráče, který přišel o telefon. Vrátí se ke svým postavám. Platí 24 hodin a jen jednou. Že jsi ho vydal, se zapíše do společné kroniky.'
};
const canShare = () => typeof navigator.share === 'function' || Boolean(window.Capacitor?.isNativePlatform?.());

const Code = ({ invite, party, name }) => {
    const copy = async (text, said) => {
        try { await copyText(text); toast(said); } catch { toast('Zkopírovat se to nepodařilo. Podrž prst na kódu.', 'error'); }
    };
    const share = async () => {
        try {
            await Share.share({ title: party, text: `${name === 'pair' ? 'Můj deník' : `Přidej se k družině ${party}`} v appce ZZ Deník`, url: invite.web, dialogTitle: 'Poslat pozvánku' });
        } catch { /* hráč zdieľanie zavrel */ }
    };
    return (
        <div className="animate-ink-in">
            <QrCode text={invite.web} label="QR kód pozvánky" className="mx-auto block w-full max-w-[264px] cut-block" />
            <p className="mt-3 select-all text-center text-[23px] font-bold leading-tight tracking-[0.06em] tabular-nums">{invite.code}</p>
            <div className="mt-3 flex gap-2">
                {canShare() && <Button kind="ember" size="lg" icon={Share2} className="flex-1" onClick={share}>Poslat</Button>}
                <Button kind={canShare() ? 'paper' : 'ember'} size="lg" icon={Copy} className="flex-1" onClick={() => copy(invite.web, 'Odkaz je ve schránce.')}>Odkaz</Button>
                <Button kind="paper" size="lg" icon={Copy} className="flex-1" onClick={() => copy(invite.code, 'Kód je ve schránce.')}>Kód</Button>
            </div>
        </div>
    );
};

/* Jednorazová pozvánka: vyrobí sa, až keď ju hráč chce vidieť. */
const Once = ({ kind, member, party }) => {
    const [invite, setInvite] = useState(null);
    useEffect(() => {
        let alive = true;
        makeInvite(kind, member).then(made => { if (alive) setInvite(made || 'none'); });
        return () => { alive = false; };
    }, [kind, member]);
    if (invite === 'none') return <p className="py-6 text-center text-[16px] font-bold">Bez spojení se pozvánka nedá vyrobit.</p>;
    if (!invite) return <p className="py-6 text-center text-[16px] text-fl-text-muted">Vyrábí se…</p>;
    return <Code invite={invite} party={party} name={kind} />;
};

const InviteSheet = ({ kind: first = 'join', member = null, onClose }) => {
    const { join, dmCode, party, keeper, server, id } = useParty(state => ({ join: state.join, dmCode: state.dmCode, party: state.shared.card?.name || 'Družina', keeper: isKeeper(myself(state)), server: state.server, id: state.id }));
    const [kind, setKind] = useState(first);
    const secret = kind === 'join' ? join : kind === 'dm' ? dmCode : null;
    const options = [{ id: 'join', label: 'Hráče', icon: Users }, ...(keeper ? [{ id: 'dm', label: 'Vypravěče', icon: Crown }] : []), { id: 'pair', label: 'Sebe', icon: User }];
    const renew = async () => {
        if (!(await confirmAction({ title: 'Vyrobit novou pozvánku?', message: 'Stará přestane platit. Kdo už je v družině, tomu se nic nestane.', confirmLabel: 'Vyrobit novou' }))) return;
        if (await makeInvite(kind)) toast('Nová pozvánka platí, stará už ne.');
    };
    return (
        <Sheet title={kind === 'back' ? 'Návrat hráče' : 'Pozvat'} subtitle={party} onClose={onClose}>
            {kind !== 'back' && <Segmented label="Koho" value={kind} onChange={setKind} options={options} />}
            <p className="mb-3 mt-3 text-[15.5px] leading-snug">{TEXT[kind]}</p>
            {secret ? <Code invite={inviteFor(secret, { server, id })} party={party} name={kind} />
                : kind === 'join' || kind === 'dm' ? <p className="py-6 text-center text-[16px] text-fl-text-muted">Pozvánka se ukáže, jakmile bude spojení.</p>
                    : <Once key={kind} kind={kind} member={member} party={party} />}
            {(kind === 'join' || kind === 'dm') && keeper && secret && <Button kind="ghost" size="sm" icon={RefreshCw} className="mx-auto mt-3 flex text-fl-primary" onClick={renew}>Vyrobit novou, starou zrušit</Button>}
            <Hint className="mt-3">Odkaz funguje v prohlížeči i v appce pro Android. Kód jde nadiktovat: velká a malá písmena jsou jedno.</Hint>
        </Sheet>
    );
};

export default InviteSheet;
