/* Karta družiny: kto sme, kde sme, čo máme a čo sa stalo. To isté vidí každý
   hráč aj Vypravěč. */
import React, { useMemo } from 'react';
import { weatherNow } from '../rules/weather.js';
import { editNarratorNotes } from '../state/actions/party.js';
import { useCompanions } from '../hooks/useCompanions.js';
import { useDraft } from '../hooks/useDraft.js';
import { openCharacter, useChar } from '../state/characters.js';
import { myself, useParty } from '../state/party.js';
import { navigate, openLayer, useUi } from '../state/ui.js';
import { Button, Empty, Field, RowButton, Section } from '../ui/kit.jsx';
import { Crown, Lock, Share2, UserRound, Users } from '../ui/icons.jsx';
import Alone from './party/Alone.jsx';
import Chest from './party/Chest.jsx';
import { CompanionCard } from './party/Companions.jsx';
import Fireside from './party/Fireside.jsx';
import Goals from './party/Goals.jsx';
import Keep from './party/Keep.jsx';
import { Ending, Newcomer, Offline, Outsider } from './party/Notices.jsx';
import Story from './party/Story.jsx';

/* Vlastná postava sa otvorí v denníku, cudzia ako náhľad. */
const openCompanion = (entry) => {
    if (!entry.mine) { openLayer('member', { doc: entry.doc }); return; }
    openCharacter(entry.id);
    navigate('sheet');
};

const NarratorNotes = () => {
    const notes = useParty(({ shared }) => shared.dm?.text || '');
    const [text, setText, flush] = useDraft(notes, editNarratorNotes);
    return (
        <Section title="Jen pro Vypravěče" icon={Crown}>
            <Field label="Poznámky, které hráči neuvidí" multiline value={text} onChange={setText} onBlur={flush} inputClass="prose-book min-h-[110px]" placeholder="Kdo lže, co je za dveřmi, co se stane příště" />
        </Section>
    );
};

const Head = ({ name, place, ended }) => (
    <div className="mb-2.5 flex items-center gap-2">
        <h1 className="min-w-0 flex-1 font-display text-[33px] font-semibold leading-none">
            <span className="block truncate">{name}</span>
            {place && <span className="mt-1 block truncate font-sans text-[15px] font-bold leading-tight text-fl-text-muted">{place}</span>}
        </h1>
        {!ended && <Button size="sm" kind="paper" icon={Users} className="!min-h-[44px] shrink-0" onClick={() => openLayer('people')}>Lidé</Button>}
    </div>
);

const Card = () => {
    const { card, world, narrating, ended } = useParty(state => ({ card: state.shared.card, world: state.shared.world, narrating: Boolean(myself(state)?.dm), ended: Boolean(state.end) }));
    const companions = useCompanions();
    const open = useChar(char => char.id);
    const covered = useUi(state => state.layers.length > 0);
    const now = useMemo(() => weatherNow(world || {}, world?.quarter), [world]);
    const head = <Head name={card?.name || 'Družina'} place={card?.place} ended={ended} />;
    if (!world) return <div className="mx-auto max-w-2xl space-y-4">{head}<Ending /><Offline />{!ended && <Empty icon={Users} title="Hledám družinu">Jakmile se server ozve, bude to tady.</Empty>}</div>;
    return (
        <div className="mx-auto max-w-2xl lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-start lg:gap-x-10">
            <div className="space-y-4">
                {head}
                <Ending />
                <Offline />
                {/* Skončená družina sa už dá len čítať. */}
                <fieldset disabled={ended} className="min-w-0 space-y-4">
                    <Fireside companions={companions} world={world} now={now} onOpen={openCompanion} />
                    <Outsider />
                    <Newcomer />
                    {companions.length > 0 && <ul className="space-y-2">{companions.map(entry => <CompanionCard key={entry.doc} entry={entry} onOpen={openCompanion} />)}</ul>}
                    {companions.length === 0 && narrating && <Empty icon={UserRound} title="U ohně nikdo nesedí">Pozvi hráče. Jejich postavy se tu objeví samy.</Empty>}
                    {!ended && <Button kind={companions.length > 1 ? 'paper' : 'ink'} icon={Share2} className="w-full" onClick={() => openLayer('invite')}>Pozvat do družiny</Button>}
                </fieldset>
            </div>
            <fieldset disabled={ended} className="mt-6 min-w-0 space-y-6 lg:mt-[54px]">
                {narrating && <NarratorNotes />}
                <Goals />
                <Chest />
                <Keep season={now.part.season} weather={now} still={covered} />
                <Story />
                {open && !ended && <RowButton icon={Lock} title="Co o mně vidí ostatní" text="Co je jen pro tebe, co i pro Vypravěče" onClick={() => openLayer('privacy')} />}
            </fieldset>
        </div>
    );
};

const Party = () => (useParty(state => state.on) ? <Card /> : <Alone />);

export default Party;
