/* Spoločná tvrz na karte družiny. Bývať v nej znamená mať ju aj vo svojom
   denníku; Vypravěč ju tu vidí aj bez postavy. */
import React from 'react';
import { BUILDING_BY_ID, HIRELINGS } from '../../data/stronghold.js';
import { countOf, defenseRating, hiredOf, isReady, peopleOf, reputationFrom, strongholdOf } from '../../rules/stronghold.js';
import { isShared } from '../../party/hold.js';
import { joinStronghold, shareStronghold } from '../../state/actions/party.js';
import { useChar } from '../../state/characters.js';
import { useToday } from '../../state/home.js';
import { sharesParty, useParty } from '../../state/party.js';
import { navigate } from '../../state/ui.js';
import { counted } from '../../utils/format.js';
import { shortCoins } from '../../utils/money.js';
import CastleScene from '../../ui/CastleScene.jsx';
import { Button, RowButton, Section } from '../../ui/kit.jsx';
import { Castle, Users } from '../../ui/icons.jsx';

const Fact = ({ label, children }) => <div className="min-w-0 text-center"><dd className="truncate font-display text-[23px] font-semibold leading-none">{children}</dd><dt className="mt-1 truncate text-[13px] font-bold leading-none text-fl-text-muted">{label}</dt></div>;

const Keep = ({ season, weather, still }) => {
    const common = useParty(({ shared }) => (shared.hold?.name === undefined ? null : shared.hold));
    const chars = useParty(state => state.chars);
    const { id, mine } = useChar(char => ({ id: char.id, mine: char.stronghold || null }));
    const { day, quarter } = useToday();
    const joined = Boolean(id && chars.includes(id) && sharesParty(id));
    const own = mine && !isShared(mine);
    if (!common) {
        if (!joined) return null;
        return own
            ? <RowButton icon={Castle} title={`Sdílet tvrz ${mine.name}`} text="Stavět, platit a ukládat do ní pak bude celá družina" onClick={shareStronghold} />
            : <RowButton icon={Castle} title="Založit společnou tvrz" text="Místo, kam se vracíte" onClick={() => navigate('stronghold')} />;
    }
    const lives = joined && isShared(mine);
    // Pravidlá tvrze sa pýtajú postavy na deň; tu stačia spoločné hodiny.
    const place = { day, stronghold: common };
    const hold = strongholdOf(place);
    const open = () => { if (lives) navigate('stronghold'); };
    const built = [...Object.keys(hold.built).map(id => ({ id, name: BUILDING_BY_ID[id]?.name, count: countOf(hold, id) })), ...hold.custom].filter(({ name }) => name).map(({ name, count }) => (count > 1 ? `${name} ${count}×` : name));
    const hired = HIRELINGS.filter(({ id: job }) => hiredOf(hold, job) > 0).map(({ id: job, forms }) => counted(hiredOf(hold, job), forms));
    return (
        <Section title={hold.name} icon={Castle} action={lives && <Button size="sm" kind="paper" onClick={open}>Otevřít</Button>}>
            <CastleScene hold={hold} day={day} quarter={quarter} season={season} weather={weather} still={still} ready={isReady(place, hold)} onOpen={open} className="aspect-[400/230] w-full cut-block" />
            <dl className="mt-2.5 grid grid-cols-4 gap-2">
                <Fact label="Obrana">{defenseRating(hold).total}</Fact>
                <Fact label="Reputace">{`+${reputationFrom(place)}`}</Fact>
                <Fact label={peopleOf(hold) === 1 ? 'Člověk' : 'Lidí'}>{peopleOf(hold)}</Fact>
                <Fact label="Pokladna">{shortCoins(hold.treasury || 0)}</Fact>
            </dl>
            {!lives && [['Stojí', built], ['Bydlí', hired]].map(([label, list]) => list.length > 0 && <p key={label} className="mt-2 text-[15px] leading-snug"><b className="text-fl-primary">{label}:</b> {list.join(', ')}</p>)}
            {joined && !lives && <Button kind="paper" icon={Users} className="mt-2.5 w-full" onClick={joinStronghold}>{own ? 'Přestěhovat se sem ze své tvrze' : 'Bydlet tu s ostatními'}</Button>}
        </Section>
    );
};

export default Keep;
