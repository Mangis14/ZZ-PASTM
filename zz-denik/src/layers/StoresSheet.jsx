/* Do skladu: nákup surovín po kusoch, alebo len zápis toho, čo ste priviezli. */
import React, { useState } from 'react';
import { strongholdOf } from '../rules/stronghold.js';
import { useChar } from '../state/characters.js';
import { buyMaterials } from '../state/actions/stronghold.js';
import { formatCoins, moneyToCopper } from '../utils/money.js';
import { normalizeSearchText } from '../utils/search.js';
import Amount from '../parts/Amount.jsx';
import { useMaterials } from '../parts/materials.js';
import Sheet from '../ui/Sheet.jsx';
import { Button, SearchField, Segmented } from '../ui/kit.jsx';

const StoresSheet = ({ wanted = {}, onClose }) => {
    const char = useChar();
    const { names, common, prices } = useMaterials();
    const [paid, setPaid] = useState(true);
    const [amounts, setAmounts] = useState(wanted);
    const [query, setQuery] = useState('');
    const hold = strongholdOf(char);
    if (!hold) return null;
    const purse = moneyToCopper(char.money);
    const text = normalizeSearchText(query);
    // Hľadá sa vo všetkých surovinách, bez hľadania stačia bežné.
    const shown = text ? names.filter(name => normalizeSearchText(name).includes(text)) : [...new Set([...Object.keys(amounts).filter(name => amounts[name] > 0), ...common])];
    const lines = Object.entries(amounts).filter(([, amount]) => amount > 0).map(([material, amount]) => ({ material, amount, cost: paid ? amount * (prices[material] || 0) : 0 }));
    const cost = lines.reduce((sum, line) => sum + line.cost, 0);
    const missing = cost - purse;
    return (
        <Sheet tall title="Do skladu" subtitle={paid ? `V měšci ${formatCoins(purse)}` : 'Kořist, dar nebo vlastní práce'} onClose={onClose} footer={(close) => (
            <Button kind="ember" size="lg" className="w-full" feel="medium" disabled={lines.length === 0 || (paid && missing > 0)} onClick={() => { if (buyMaterials(lines)) close(); }}>
                {lines.length === 0 ? 'Kolik čeho?' : paid && missing > 0 ? `Chybí ${formatCoins(missing)}` : cost ? `Koupit za ${formatCoins(cost)}` : 'Přidat do skladu'}
            </Button>
        )}>
            <Segmented label="Odkud" value={paid} onChange={setPaid} options={[{ id: true, label: 'Koupit' }, { id: false, label: 'Máme to' }]} />
            <SearchField className="mt-2" value={query} onChange={setQuery} placeholder="Ocel, roh, vosk…" />
            <ul className="mt-1">
                {shown.map(name => (
                    <li key={name} className="flex items-center gap-2 border-b border-fl-border/45 py-1 last:border-0">
                        <span className="min-w-0 flex-1"><b className="block truncate text-[16.5px] leading-tight">{name}</b><span className="block text-[13.5px] leading-snug text-fl-text-muted">{[prices[name] ? `${formatCoins(prices[name])} za kus` : 'bez ceny', hold.stores[name] ? `máš ${hold.stores[name]}` : ''].filter(Boolean).join(', ')}</span></span>
                        <Amount label={name} value={amounts[name] || 0} onChange={amount => setAmounts(current => ({ ...current, [name]: amount }))} />
                    </li>
                ))}
                {shown.length === 0 && <li className="py-6 text-center text-fl-text-muted">Taková surovina ve Zboží není.</li>}
            </ul>
        </Sheet>
    );
};

export default StoresSheet;
