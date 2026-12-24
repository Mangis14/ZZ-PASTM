/* Postava z družiny na čítanie. Vypravěč vidí viac než spoluhráč; ukážka
   (`preview`) hovorí hráčovi, čo z jeho denníka vidia oni. */
import React, { useMemo, useState } from 'react';
import { useCompanions, useMyDoc } from '../../hooks/useCompanions.js';
import { viewFor } from '../../party/privacy.js';
import { useChar } from '../../state/characters.js';
import { myself, useParty } from '../../state/party.js';
import { openLayer } from '../../state/ui.js';
import CharView, { VIEW_TABS } from '../../parts/CharView.jsx';
import Sheet from '../../ui/Sheet.jsx';
import Sigil from '../../ui/Sigil.jsx';
import { Button, Empty, Segmented } from '../../ui/kit.jsx';
import { Coins, Gift, UserRound } from '../../ui/icons.jsx';

let lastTab = 'state';

const Frame = ({ char, line, footer, onClose, children }) => {
    const [tab, setTab] = useState(lastTab);
    return (
        <Sheet tall label={char.name || 'Bezejmenný'} onClose={onClose} footer={footer} header={
            <div className="flex items-center gap-3">
                <Sigil char={char} size={54} className="shrink-0" />
                <div className="min-w-0"><h2 className="truncate font-display text-[29px] font-semibold leading-none">{char.name || 'Bezejmenný'}</h2><p className="mt-1 text-[14.5px] leading-snug text-fl-text-muted">{[char.kin, char.profession, line].filter(Boolean).join(' · ')}</p></div>
            </div>
        }>
            {children}
            <Segmented label="Co z postavy" value={tab} onChange={id => { lastTab = id; setTab(id); }} options={VIEW_TABS} />
            <div key={tab} className="mt-4 animate-ink-in"><CharView char={char} tab={tab} /></div>
        </Sheet>
    );
};

const Preview = ({ viewer: first, onClose }) => {
    const char = useChar();
    const [viewer, setViewer] = useState(first);
    const view = useMemo(() => viewFor(char, viewer), [char, viewer]);
    return (
        <Frame char={view} line="tak tě vidí ostatní" onClose={onClose}>
            <Segmented label="Čí oči" value={viewer} onChange={setViewer} options={[{ id: 'player', label: 'Očima družiny' }, { id: 'dm', label: 'Očima Vypravěče' }]} />
            <div className="h-2" />
        </Frame>
    );
};

const Other = ({ doc, onClose }) => {
    const entry = useCompanions().find(item => item.doc === doc);
    const mine = useMyDoc();
    const narrator = useParty(state => Boolean(myself(state)?.dm));
    if (!entry) return <Sheet title="Postava" onClose={onClose}><Empty icon={UserRound} title="Tahle postava už v družině není" /></Sheet>;
    const { char, member } = entry;
    return (
        <Frame char={char} line={member.name && `hraje ${member.name}`} onClose={onClose} footer={(mine || narrator) && (() => (
            <div className="flex gap-2">
                {mine && <Button kind={narrator ? 'paper' : 'ember'} size="lg" icon={Gift} className="flex-1" onClick={() => openLayer('give', { from: mine, to: doc })}>Podat věc</Button>}
                {mine && !narrator && <Button kind="paper" size="lg" icon={Coins} className="flex-1" onClick={() => openLayer('give', { from: mine, to: doc, coins: true })}>Dát mince</Button>}
                {narrator && <Button kind="ember" size="lg" icon={Gift} className="flex-1" onClick={() => openLayer('loot', { to: doc })}>Dát kořist</Button>}
            </div>
        ))} />
    );
};

const MemberSheet = ({ doc, preview = null, onClose }) => (preview ? <Preview viewer={preview} onClose={onClose} /> : <Other doc={doc} onClose={onClose} />);

export default MemberSheet;
