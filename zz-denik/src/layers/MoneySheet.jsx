/* Mešec: zaplatiť, prijať, rozdeliť korisť, alebo presunúť peniaze medzi mešcom
   a pokladňou tvrze. Vlastná klávesnica, aby sa nevysúvala systémová cez pol
   obrazovky. */
import React, { useState } from 'react';
import { useChar } from '../state/characters.js';
import { changeMoney } from '../state/actions/vitals.js';
import { splitLoot } from '../state/actions/gear.js';
import { moveTreasury } from '../state/actions/stronghold.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { tap } from '../native/haptics.js';
import { Coin, COINS } from '../screens/diary/Supplies.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Segmented, Stepper, cx } from '../ui/kit.jsx';
import { ArrowLeft } from '../ui/icons.jsx';

const PURSE_MODES = [{ id: 'pay', label: 'Platím' }, { id: 'gain', label: 'Získal jsem' }, { id: 'split', label: 'Dělíme lup' }];
const TREASURY_MODES = [{ id: 'deposit', label: 'Vložit do pokladny' }, { id: 'withdraw', label: 'Vybrat' }];
const SPENDS = ['pay', 'deposit'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'];

const MoneySheet = ({ mode: initial = 'pay', reason = '', amount: preset = null, onClose }) => {
    const money = useChar(char => char.money || {});
    const treasury = useChar(char => char.stronghold?.treasury || 0);
    const [mode, setMode] = useState(initial);
    const [coin, setCoin] = useState('silver');
    const [entry, setEntry] = useState(() => ({ gold: 0, silver: 0, copper: 0, ...(preset || {}) }));
    const [people, setPeople] = useState(4);
    const purse = moneyToCopper(money);
    const amount = moneyToCopper(entry);
    const { share, rest } = splitLoot(amount, people);
    const inTreasury = mode === 'deposit' || mode === 'withdraw';
    const delta = SPENDS.includes(mode) ? -amount : mode === 'split' ? share + rest : amount;
    const lacking = Math.max(-(purse + delta), mode === 'withdraw' ? amount - treasury : 0);

    const press = (key) => {
        tap();
        setEntry(current => {
            const text = String(current[coin] || '');
            const next = key === 'back' ? text.slice(0, -1) : `${text === '0' ? '' : text}${key}`;
            return { ...current, [coin]: Math.min(99999, Number(next) || 0) };
        });
    };
    const confirm = (close) => {
        if (inTreasury) {
            if (moveTreasury(-delta)) close();
            return;
        }
        if (!changeMoney(delta, reason || (mode === 'pay' ? 'zaplaceno' : mode === 'gain' ? 'získáno' : `podíl z ${formatCoins(amount)}`))) return;
        close();
    };
    return (
        <Sheet title={inTreasury ? 'Pokladna tvrze' : 'Měšec'} subtitle={`${inTreasury ? `V pokladně ${formatCoins(treasury)}, v měšci ${formatCoins(purse)}` : purse > 0 ? `Máš ${formatCoins(purse)}` : 'Měšec je prázdný'}`} onClose={onClose} footer={(close) => (
            <Button kind={mode === 'pay' ? 'blood' : 'ember'} size="lg" className="w-full" disabled={amount < 1 || lacking > 0} feel="medium" onClick={() => confirm(close)}>
                {lacking > 0 ? `Chybí ${formatCoins(lacking)}` : amount < 1 ? 'Zadej částku' : `${{ pay: 'Zaplatit', gain: 'Přidat', split: 'Vzít si', deposit: 'Vložit', withdraw: 'Vybrat' }[mode]} ${formatCoins(mode === 'split' ? share + rest : amount)}`}
            </Button>
        )}>
            <Segmented label="Co děláš" value={mode} onChange={setMode} options={inTreasury ? TREASURY_MODES : PURSE_MODES} />
            <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mince">
                {COINS.map(item => (
                    <button key={item.id} type="button" role="radio" aria-checked={coin === item.id} onClick={() => { tap(); setCoin(item.id); }} className={cx('press flex min-h-[86px] flex-col items-center justify-center gap-1 bg-fl-paper cut-block-alt', coin === item.id && 'ring-[3px] ring-inset ring-fl-primary')}>
                        <span className="flex items-center gap-1.5"><Coin {...item} size={28} /><b className="font-display text-[33px] font-semibold leading-none tabular-nums">{entry[item.id]}</b></span>
                        <span className="text-[13px] font-bold leading-none text-fl-text-muted">{item.label}</span>
                    </button>
                ))}
            </div>
            {mode === 'split' && (
                <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="min-w-0"><b className="block text-[16px] leading-tight">Lidí v družině</b><span className="block text-[14px] leading-snug text-fl-text-muted">{amount > 0 ? `Každý ${formatCoins(share)}${rest ? `, tobě navíc ${formatCoins(rest)}` : ''}` : 'Zadej celý lup'}</span></span>
                    <Stepper label="Lidí" value={people} min={1} max={12} onChange={setPeople} />
                </div>
            )}
            <div className="mt-3 grid grid-cols-3 gap-1.5" aria-label="Číselník">
                {KEYS.map(key => (
                    <button key={key} type="button" onClick={() => press(key)} aria-label={key === 'back' ? 'Smazat číslici' : key} className="press flex min-h-[54px] items-center justify-center bg-fl-paper font-display text-[27px] font-semibold leading-none cut-block-alt">{key === 'back' ? <ArrowLeft size={25} /> : key}</button>
                ))}
            </div>
        </Sheet>
    );
};

export default MoneySheet;
