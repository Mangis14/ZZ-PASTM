/* Mešec: zaplatiť, prijať, rozdeliť korisť, alebo presunúť peniaze medzi mešcom
   a pokladňou tvrze. */
import React, { useState } from 'react';
import { useMyDoc } from '../hooks/useCompanions.js';
import { useChar } from '../state/characters.js';
import { useParty } from '../state/party.js';
import { giveCoins } from '../state/actions/party.js';
import { changeMoney } from '../state/actions/vitals.js';
import { splitLoot } from '../state/actions/gear.js';
import { moveTreasury } from '../state/actions/stronghold.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import CoinPad, { NO_COINS } from '../parts/CoinPad.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Segmented, Stepper, Switch } from '../ui/kit.jsx';
import { ShareNote } from './party/PlacePick.jsx';

const PURSE_MODES = [{ id: 'pay', label: 'Platím' }, { id: 'gain', label: 'Získal jsem' }, { id: 'split', label: 'Dělíme lup' }];
const TREASURY_MODES = [{ id: 'deposit', label: 'Vložit do pokladny' }, { id: 'withdraw', label: 'Vybrat' }];
const SPENDS = ['pay', 'deposit'];

const MoneySheet = ({ mode: initial = 'pay', reason = '', amount: preset = null, onClose }) => {
    const money = useChar(char => char.money || {});
    const treasury = useChar(char => char.stronghold?.treasury || 0);
    const [mode, setMode] = useState(initial);
    const [entry, setEntry] = useState(() => ({ ...NO_COINS, ...(preset || {}) }));
    // V družine sa lup dá rozdať všetkým naraz; bez spojenia si každý zapíše svoj diel.
    const joined = useMyDoc() !== null;
    const { online, count } = useParty(state => ({ online: state.link === 'online', count: state.chars.length + Object.keys(state.views).length }));
    const [people, setPeople] = useState(joined && count > 1 ? count : 4);
    const [everyone, setEveryone] = useState(true);
    const [busy, setBusy] = useState(false);
    const together = mode === 'split' && joined && online && count > 1;
    const toAll = together && everyone;
    const purse = moneyToCopper(money);
    const amount = moneyToCopper(entry);
    const { share, rest } = splitLoot(amount, people);
    const inTreasury = mode === 'deposit' || mode === 'withdraw';
    const delta = SPENDS.includes(mode) ? -amount : mode === 'split' ? share + rest : amount;
    const lacking = Math.max(-(purse + delta), mode === 'withdraw' ? amount - treasury : 0);

    const confirm = async (close) => {
        if (toAll) {
            setBusy(true);
            const done = await giveCoins({ from: null, to: 'all', copper: amount });
            setBusy(false);
            if (done) close();
            return;
        }
        if (inTreasury) {
            if (moveTreasury(-delta)) close();
            return;
        }
        if (!changeMoney(delta, reason || (mode === 'pay' ? 'zaplaceno' : mode === 'gain' ? 'získáno' : `podíl z ${formatCoins(amount)}`))) return;
        close();
    };
    return (
        <Sheet title={inTreasury ? 'Pokladna tvrze' : 'Měšec'} subtitle={`${inTreasury ? `V pokladně ${formatCoins(treasury)}, v měšci ${formatCoins(purse)}` : purse > 0 ? `Máš ${formatCoins(purse)}` : 'Měšec je prázdný'}`} onClose={onClose} footer={(close) => (
            <Button kind={mode === 'pay' ? 'blood' : 'ember'} size="lg" className="w-full" disabled={amount < (toAll ? count : 1) || lacking > 0 || busy} feel="medium" onClick={() => confirm(close)}>
                {toAll && amount > 0 ? `Rozdat ${formatCoins(amount)}` : lacking > 0 ? `Chybí ${formatCoins(lacking)}` : amount < 1 ? 'Zadej částku' : `${{ pay: 'Zaplatit', gain: 'Přidat', split: 'Vzít si', deposit: 'Vložit', withdraw: 'Vybrat' }[mode]} ${formatCoins(mode === 'split' ? share + rest : amount)}`}
            </Button>
        )}>
            <Segmented label="Co děláš" value={mode} onChange={setMode} options={inTreasury ? TREASURY_MODES : PURSE_MODES} />
            <CoinPad value={entry} onChange={setEntry}>
                {together && (
                    <div className="mt-2">
                        <Switch checked={everyone} onChange={setEveryone} label="Rozdat hned všem" hint={`Mince přistanou v měšcích všech ${count} postav družiny.`} />
                        {everyone && <ShareNote copper={amount} count={count} className="mt-1" />}
                    </div>
                )}
                {mode === 'split' && !toAll && (
                    <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="min-w-0"><b className="block text-[16px] leading-tight">Lidí v družině</b><span className="block text-[14px] leading-snug text-fl-text-muted">{amount > 0 ? `Každý ${formatCoins(share)}${rest ? `, tobě navíc ${formatCoins(rest)}` : ''}` : 'Zadej celý lup'}</span></span>
                        <Stepper label="Lidí" value={people} min={1} max={12} onChange={setPeople} />
                    </div>
                )}
            </CoinPad>
        </Sheet>
    );
};

export default MoneySheet;
