/* Kto je v družine, kto vypráví, kto posúva čas a ktoré moje postavy idú s nami. */
import React from 'react';
import { hostOf } from '../../party/code.js';
import { bringChar, editCard, endParty, kickMember, leaveParty, renameMember, setNarrator, takeCharAway } from '../../state/actions/party.js';
import { reopenCharacter, useCharacters } from '../../state/characters.js';
import { isKeeper, myself, useParty } from '../../state/party.js';
import { navigate, openLayer } from '../../state/ui.js';
import { useDraft } from '../../hooks/useDraft.js';
import { confirmAction } from '../../shell/Confirm.jsx';
import { LINK, linkOf } from '../../shell/PartyButton.jsx';
import Sheet from '../../ui/Sheet.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { Button, Field, Hint, RowButton, Section, Segmented, Switch, cx } from '../../ui/kit.jsx';
import { Boot, Clock, Crown, Lock, RefreshCw, Trash2, Upload, User, UserRound, Users } from '../../ui/icons.jsx';
import { byLastUse } from '../CharactersSheet.jsx';

/* Stále ten istý prázdny list: výber zo stavu sa porovnáva po položkách. */
const NO_CARD = {};
const ago = (at) => {
    const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
    if (minutes < 2) return 'před chvílí';
    if (minutes < 90) return `před ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 36) return `před ${hours} h`;
    return new Date(at).toLocaleDateString('cs', { day: 'numeric', month: 'numeric' });
};

const Person = ({ member, me, here, keeper }) => {
    const { id, name, dm, founder, seen } = member;
    const mine = id === me;
    const kick = async () => { if (await confirmAction({ title: `Vyřadit z družiny: ${name}?`, message: 'Postavy zůstanou v zařízení toho, komu patří, ale zmizí ze společné karty. Stará pozvánka přestane platit, pro další lidi pošli novou.', confirmLabel: 'Vyřadit', danger: true })) kickMember(id); };
    // Zakladateľ si rolu vráti kedykoľvek, ostatným by ju musel vrátiť niekto iný.
    const turn = async () => {
        if (mine && dm && !founder && !(await confirmAction({ title: 'Přestat vyprávět?', message: 'Přestaneš vidět, co hráči skrývají před družinou. Roli ti pak může vrátit jen zakladatel nebo jiný Vypravěč.', confirmLabel: 'Přestat vyprávět' }))) return;
        setNarrator(id, !dm);
    };
    return (
        <li className="border-t border-fl-border/45 py-2 first:border-0">
            <div className="flex items-center gap-3">
                <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center cut-block', here ? 'bg-fl-nav text-[#e7b25c] dark:bg-fl-paper' : 'bg-fl-paper text-fl-text-muted')}>{dm ? <Crown size={24} /> : <User size={24} />}</span>
                <span className="min-w-0 flex-1">
                    <b className="block truncate text-[17px] leading-tight">{name}{mine && <span className="font-medium text-fl-text-muted"> (ty)</span>}</b>
                    <span className="block truncate text-[14px] leading-tight text-fl-text-muted">{[dm ? 'Vypravěč' : 'hráč', founder && 'založil družinu', here ? 'je tady' : seen ? `naposledy ${ago(seen)}` : here === false && 'ještě se neukázal'].filter(Boolean).join(' · ')}</span>
                </span>
                {keeper && <button type="button" role="switch" aria-checked={dm} aria-label={`${name}: vypráví`} onClick={turn} className={cx('press flex min-h-[42px] shrink-0 items-center gap-1.5 px-3 text-[14px] font-bold', dm ? 'bg-fl-primary text-white cut-block' : 'hair-frame text-fl-text-muted')}><Crown size={16} />Vypráví</button>}
            </div>
            {keeper && !mine && (
                <div className="mt-1.5 flex gap-2 pl-14">
                    <Button size="sm" kind="paper" icon={RefreshCw} onClick={() => openLayer('invite', { kind: 'back', member: id })}>Ztratil telefon</Button>
                    {!founder && <Button size="sm" kind="ghost" icon={Boot} className="text-fl-blood" onClick={kick}>Vyřadit</Button>}
                </div>
            )}
        </li>
    );
};

const Names = ({ card, me, keeper }) => {
    const [party, setParty, flushParty] = useDraft(card.name || '', name => { if (name.trim()) editCard({ name: name.trim().slice(0, 60) }); });
    const [name, setName, flushName] = useDraft(me?.name || '', next => { if (next.trim()) renameMember(next.trim()); }, 1500);
    return (
        <div className="space-y-3">
            {keeper && <Field label="Jméno družiny" value={party} maxLength={60} onChange={setParty} onBlur={flushParty} inputClass="!font-display !text-[23px] !font-semibold" />}
            <Field label="Jak se jmenuješ ty" value={name} maxLength={40} onChange={setName} onBlur={flushName} />
        </div>
    );
};

const PeopleSheet = ({ onClose }) => {
    const state = useParty(party => ({ members: party.members, here: party.here, me: party.me, card: party.shared.card || NO_CARD, chars: party.chars, look: linkOf(party), server: party.server }));
    const { members, here, me, card, chars, look, server } = state;
    const { saved, char } = useCharacters(store => ({ saved: store.saved, char: store.char }));
    const self = members.find(({ id }) => id === me) || myself();
    const keeper = isKeeper(self);
    const own = byLastUse(saved, char);

    const go = async (close, leave) => {
        if (!(await leave())) return;
        close(() => { reopenCharacter(); navigate('sheet'); });
    };
    const leave = async (close) => {
        const last = members.length === 1;
        const ok = await confirmAction({
            title: 'Odejít z družiny?', confirmLabel: 'Odejít', danger: true,
            message: last ? 'Nikdo další tu není, takže tím družina skončí a truhla, úkoly i kronika zmizí. Postavy ti zůstanou.' : 'Postavy ti zůstanou v deníku, ostatní je přestanou vidět.'
        });
        if (ok) go(close, leaveParty);
    };
    const end = async (close) => {
        if (await confirmAction({ title: 'Ukončit celou družinu?', message: 'Truhla, úkoly, kronika i společná tvrz zmizí ze serveru všem. Postavy každému zůstanou.', confirmLabel: 'Ukončit pro všechny', danger: true })) go(close, endParty);
    };
    return (
        <Sheet tall title="Lidé u stolu" subtitle={LINK[look].text} onClose={onClose}>
            {(close) => (
                <div className="space-y-6">
                    <ul>{members.map(member => <Person key={member.id} member={member} me={me} here={look === 'online' || look === 'waiting' ? here.includes(member.id) : null} keeper={keeper} />)}</ul>
                    <Names card={card} me={self} keeper={keeper} />
                    {keeper && (
                        <Section title="Kdo posouvá čas a počasí" icon={Clock}>
                            <Segmented label="Kdo posouvá čas" value={card.timeBy === 'dm' ? 'dm' : 'all'} onChange={timeBy => editCard({ timeBy })} options={[{ id: 'all', label: 'Kdokoli', icon: Users }, { id: 'dm', label: 'Jen Vypravěč', icon: Crown }]} />
                            {card.timeBy === 'dm' && !members.some(({ dm }) => dm) && <Hint className="mt-1.5">Zatím nikdo nevypráví, takže čas může posouvat každý.</Hint>}
                        </Section>
                    )}
                    <Section title="Moje postavy v družině" icon={UserRound}>
                        {own.map(entry => (
                            <div key={entry.id} className="flex items-center gap-2.5 border-t border-fl-border/45 first:border-0">
                                <Sigil char={entry} size={34} className="shrink-0" />
                                <div className="min-w-0 flex-1"><Switch checked={chars.includes(entry.id)} onChange={on => (on ? bringChar(entry.id) : takeCharAway(entry.id))} label={entry.name || 'Bezejmenný'} hint={[entry.kin, entry.profession].filter(Boolean).join(' · ')} /></div>
                            </div>
                        ))}
                        {own.length === 0 && <Hint>{self?.dm ? 'Vyprávíš, takže žádnou nepotřebuješ. Když si nějakou vytvoříš, můžeš ji tu vzít s sebou.' : 'Zatím žádnou nemáš. Nová postava se k družině přidá sama.'}</Hint>}
                        <RowButton icon={Upload} title="Přivést postavu" text="Ze staré appky, z jiného zařízení nebo ze zálohy" onClick={() => openLayer('bring')} />
                        {char.id && <RowButton icon={Lock} title="Co o mně vidí ostatní" onClick={() => openLayer('privacy')} />}
                    </Section>
                    <div>
                        <p className="text-[14px] leading-snug text-fl-text-muted">Společná karta leží na <b className="break-all">{hostOf(server)}</b>. Kdo server provozuje, může technicky číst všechno, co na něm je, i věci označené „jen já“.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <Button kind="paper" icon={Boot} className="flex-1" onClick={() => leave(close)}>Odejít</Button>
                            {self?.founder && members.length > 1 && <Button kind="paper" icon={Trash2} className="flex-1 whitespace-nowrap !text-fl-blood" onClick={() => end(close)}>Ukončit družinu</Button>}
                        </div>
                    </div>
                </div>
            )}
        </Sheet>
    );
};

export default PeopleSheet;
