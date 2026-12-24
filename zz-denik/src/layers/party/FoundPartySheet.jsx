/* Založenie družiny: meno, kto som, či hrám alebo vyprávím a ktorá postava ide.
   `started` = rozohraná družina, ktorá si prinesie dátum a príbeh. */
import React, { useEffect, useState } from 'react';
import { readServer } from '../../party/code.js';
import { dateOf, sayDate } from '../../rules/calendar.js';
import { YEAR } from '../../rules/weather.js';
import { findServer, foundParty, foundStarted, settleIn } from '../../state/actions/party.js';
import { getChar } from '../../state/characters.js';
import { getSettings, setSetting } from '../../state/settings.js';
import { openLayer } from '../../state/ui.js';
import DayStepper from '../../parts/DayStepper.jsx';
import Sheet from '../../ui/Sheet.jsx';
import WitnessSign from '../../ui/WitnessSign.jsx';
import { Button, Field, Hint, Segmented } from '../../ui/kit.jsx';
import { Crown, Scroll, Users } from '../../ui/icons.jsx';
import CharPick from './CharPick.jsx';

export const NoServer = ({ value, onChange }) => (
    <Field label="Adresa serveru" value={value} onChange={onChange} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="zz-denik.nekdo.workers.dev" hint="Tahle appka zatím neví, kde družiny leží. Adresa je stejná jako u webové verze deníku." />
);

/* Čo rozohraná družina prinesie. Dnešok je odhad, preto sa dá hneď opraviť. */
const Started = ({ story, day, onDay, onInvited }) => (
    <>
        <div className="flex items-center gap-3.5">
            <WitnessSign size={82} className="shrink-0" />
            <p className="min-w-0 flex-1 text-[16px] leading-snug">V kronice bude {story.tale.length} zápisů od Jarazrodu po {dateOf(story.known).month.name}. Založí ji <b>jen jeden z vás</b>, ostatní přijdou na pozvánku.</p>
        </div>
        <Button kind="paper" size="sm" className="!mt-2.5 w-full" onClick={onInvited}>Pozvánku už mám</Button>
        <div className="border-y border-fl-border/45 py-2.5">
            <div className="flex items-center justify-between gap-2"><b className="text-[17px]">Dnes je</b><DayStepper day={day} calendar min={story.known} onChange={onDay} /></div>
            <Hint className="mt-1">{YEAR.find(({ id }) => id === dateOf(day).month.year).name}. Poslední datum v deníku je {sayDate(story.known)}, dnešek je jen odhad. Opravit ho jde i později.</Hint>
        </div>
    </>
);

const FoundPartySheet = ({ started = false, onClose }) => {
    const [server, setServer] = useState(undefined); // undefined = hľadá sa, null = nenašiel sa
    const [address, setAddress] = useState('');
    const [name, setName] = useState('');
    const [player, setPlayer] = useState(getSettings().playerName || '');
    const [role, setRole] = useState('play');
    const [chars, setChars] = useState(() => [getChar().id].filter(Boolean));
    const [problem, setProblem] = useState('');
    const [busy, setBusy] = useState(false);
    const [story, setStory] = useState(null);
    const [day, setDay] = useState(1);
    useEffect(() => {
        let alive = true;
        findServer().then(found => { if (alive) setServer(found); });
        if (started) {
            import('../../data/korunniSvedci.js').then(({ KORUNNI_SVEDCI }) => { if (alive) { setStory(KORUNNI_SVEDCI); setDay(KORUNNI_SVEDCI.day); } })
                .catch(() => { if (alive) setProblem('Příběh se nepodařilo načíst. Zavři tenhle list a zkus to znovu.'); });
        }
        return () => { alive = false; };
    }, []);
    const place = server || readServer(address);
    const ready = place && (started ? story : name.trim()) && player.trim() && !busy;

    const found = async (close) => {
        setBusy(true);
        setProblem('');
        const going = role === 'lead' ? [] : chars;
        const who = { server: place, player: player.trim(), dm: role === 'lead', chars: going };
        const wrong = await (started ? foundStarted({ ...who, started: story, day }) : foundParty({ ...who, name: name.trim() }));
        setBusy(false);
        if (wrong) { setProblem(wrong); return; }
        setSetting('playerName', player.trim());
        close(() => { settleIn(going); openLayer('invite'); });
    };
    return (
        <Sheet title={started ? 'Korunní svědci' : 'Nová družina'} onClose={onClose} footer={(close) => (
            <>
                {problem && <p role="alert" className="mb-2 text-[15px] font-bold leading-snug text-fl-blood">{problem}</p>}
                <Button kind="ember" size="lg" icon={Users} className="w-full" disabled={!ready} feel="medium" onClick={() => found(close)}>{busy ? 'Zakládá se…' : 'Založit a pozvat ostatní'}</Button>
            </>
        )}>
            {(close) => (
            <div className="space-y-4">
                {!started && <Field label="Jméno družiny" value={name} maxLength={40} onChange={setName} placeholder="Popelavé vrány" inputClass="!font-display !text-[25px] !font-semibold" />}
                {story && <Started story={story} day={day} onDay={setDay} onInvited={() => close(() => openLayer('join'))} />}
                <Field label="Jak se jmenuješ ty" value={player} maxLength={40} onChange={setPlayer} placeholder="Ne postava, ale člověk u stolu" autoComplete="nickname" />
                <Segmented label="Co budeš dělat" value={role} onChange={setRole} options={[{ id: 'play', label: 'Hraju', icon: Scroll }, { id: 'lead', label: 'Vyprávím', icon: Crown }]} />
                {role === 'lead' ? <Hint>Uvidíš postavy hráčů i s inventářem a můžeš jim rovnou dávat věci. Hrát k tomu vlastní postavu jde taky, přidáš ji později.</Hint> : <CharPick value={chars} onChange={setChars} />}
                {server === null && <NoServer value={address} onChange={setAddress} />}
            </div>
            )}
        </Sheet>
    );
};

export default FoundPartySheet;
