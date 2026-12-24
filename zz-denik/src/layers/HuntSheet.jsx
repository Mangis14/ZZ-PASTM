/* Lov: stopa → korisť → jediná strela alebo pasca na všetko, čo sa našlo.
   Mäso ide do surovín, kožušiny do batohu. */
import React, { useState } from 'react';
import { canFindMore, findAnother, findPrey, huntBag, huntingWeapons, journeyModifiers, PREY } from '../rules/journey.js';
import { yearPart } from '../rules/weather.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { getTalentRank } from '../utils/talents.js';
import { counted } from '../utils/format.js';
import { getChar, updateChar, useChar } from '../state/characters.js';
import { openRoll } from '../state/actions/rolls.js';
import { adjustRawFood } from '../state/actions/vitals.js';
import { itemFromCatalog, putInInventory } from '../utils/gear.js';
import { logEvent } from '../state/chronicle.js';
import { openLayer, toast } from '../state/ui.js';
import { readWeather } from '../state/weather.js';
import { tap } from '../native/haptics.js';
import { playDiceHits } from '../ui/sound.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Segmented, cx } from '../ui/kit.jsx';
import { Bow, CookingPot, PawPrint, Plus, RotateCcw, Target } from '../ui/icons.jsx';

const MEAT = ['maso', 'masa', 'mas'];
const PELTS = ['kožešina', 'kožešiny', 'kožešin'];
const lower = (text) => String(text).toLocaleLowerCase('cs');
const names = (animals) => animals.map(({ name }) => lower(name)).join(', ');
const spoils = ({ meat, pelts }) => [counted(meat, MEAT), pelts > 0 && counted(pelts, PELTS)].filter(Boolean).join(', ');
const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : 'bez úpravy');
const HINT = {
    2: 'Stopař II: lov se ti počítá jako odpočinek.',
    3: 'Stopař III: vybíráš ze dvou kořistí.',
    4: 'Stopař IV: vybíráš ze dvou kořistí a úspěch navíc může být další zvíře.'
};
const BOAR = { value: '!', entry: { title: 'Divočák útočí', text: '6 kostek na Sílu, zranění 1 bodné.', effects: { attack: { dice: 6, attribute: 'strength', damage: 1, table: 'stab' } } } };

const HuntSheet = ({ onClose }) => {
    const char = useChar();
    const { allItems } = useCatalog();
    const [options, setOptions] = useState(null);
    const [prey, setPrey] = useState(null);
    const [others, setOthers] = useState([]);
    const [extra, setExtra] = useState(0);
    const [tool, setTool] = useState(null);
    const [result, setResult] = useState(null);
    const row = useDiceRow();
    const context = { terrain: char.journey?.terrain, season: yearPart(readWeather()).season, quarter: char.timeOfDay };
    const more = canFindMore(char);
    const weapons = huntingWeapons(char);
    const tools = [
        ...(weapons.length ? weapons : [{ id: 'other', label: 'Půjčená zbraň' }]),
        ...(prey?.trap ? [{ id: 'trap', label: 'Past' }] : [])
    ];
    const chosen = tools.find(({ id }) => id === tool) || tools[0];

    const search = async () => {
        const found = findPrey(getChar());
        const kinds = [...new Set(found)];
        setOptions(kinds);
        setPrey(null);
        await row.roll(found.map(({ roll }) => roll), { kind: 'number' });
        setPrey(kinds.length === 1 ? kinds[0] : null);
    };
    const track = () => openRoll({
        kind: 'skill', skill: 'survival', activity: 'hunt', title: 'Najít stopu', modifiers: journeyModifiers('hunt', context),
        description: more ? 'Za každý úspěch navíc další zvíře, nebo nový hod na kořist.' : 'Za každý úspěch navíc si můžeš hodit na jinou kořist.', resolveLabel: 'Najít kořist'
    }, {
        onResolve: (successes) => {
            if (successes < 1) {
                onClose();
                setTimeout(() => openLayer('mishap', { table: 'hunt', reason: 'Lov se nepovedl. Hod do tabulky je běžně na Vypravěči.' }), 0);
                return;
            }
            setExtra(successes - 1);
            search();
        }
    });
    const again = () => { setExtra(extra - 1); search(); };
    const another = () => {
        tap('medium');
        playDiceHits([{ time: 0.02, force: 0.6, x: 0 }]);
        setExtra(extra - 1);
        setOthers([...others, findAnother(char)]);
    };
    const finish = (hunt) => {
        setResult(hunt);
        if (hunt.bag.length === 0) {
            logEvent('note', `Lov: ${lower(prey.name)}, kořist utekla`);
            if (hunt.attacked) openLayer('mishap', { result: BOAR });
            else toast('Kořist utekla.', 'error');
            return;
        }
        adjustRawFood(hunt.meat);
        if (hunt.pelts > 0) {
            const pelt = itemFromCatalog(allItems.find(item => item.Předmět === 'Kožešina') || { name: 'Kožešina' }, { qty: hunt.pelts });
            updateChar(current => putInInventory(current, pelt).char, { label: 'Kožešiny' });
        }
        logEvent('supply', `Lov: ${names(hunt.bag)} – ${spoils(hunt)}`);
    };
    const strike = () => {
        const trap = chosen.id === 'trap';
        openRoll({
            ...(trap ? { kind: 'skill', skill: 'survival', activity: 'hunt' }
                : chosen.id === 'other' ? { kind: 'skill', skill: 'marksmanship' }
                    : { kind: 'attack', quarry: true, attack: 'shoot', weaponIndex: chosen.weaponIndex, weapon: chosen.weapon, gearTarget: chosen.gearTarget }),
            title: `${trap ? 'Past' : 'Výstřel'}: ${lower(prey.name)}`, difficulty: prey.difficulty, resolveLabel: 'Hotovo',
            description: [others.length > 0 && 'Každý úspěch navíc složí další zvíře.', prey.attacks ? 'Neúspěch: divočák zaútočí.' : 'Neúspěch: kořist uteče.'].filter(Boolean).join(' ')
        }, { onResolve: (successes) => finish(huntBag(successes, prey, others, { trap })) });
    };

    return (
        <Sheet title="Lov" subtitle={options ? undefined : 'Nejdřív stopa, pak jediná rána.'} onClose={onClose} footer={(close) => (
            result ? (
                <div className="flex gap-2">
                    {result.bag.length > 0 && <Button kind="paper" size="lg" icon={CookingPot} className="flex-1" onClick={() => close(() => openLayer('cook'))}>Vařit</Button>}
                    <Button kind="ember" size="lg" className="flex-1" onClick={() => close()}>Hotovo</Button>
                </div>
            )
                : !options ? <Button kind="ember" size="lg" icon={PawPrint} className="w-full" onClick={track}>Najít stopu</Button>
                    : prey ? <Button kind="ember" size="lg" icon={chosen.id === 'trap' ? Target : Bow} className="w-full" disabled={row.rolling} onClick={strike}>{chosen.id === 'trap' ? 'Nastražit past' : 'Vystřelit'}</Button> : undefined
        )}>
            {!options && (
                <>
                    <ul>
                        {PREY.map(animal => (
                            <li key={animal.roll} className="flex items-center gap-3 border-b border-fl-border/45 py-2">
                                <span className="w-6 text-center font-display text-[23px] font-bold leading-none text-fl-primary">{animal.roll}</span>
                                <span className="min-w-0 flex-1"><b className="block text-[16.5px] leading-tight">{animal.name}</b><span className="block text-[14px] leading-tight text-fl-text-muted">{animal.trap ? 'zbraň nebo past' : 'jen zbraň'}{animal.attacks && ', brání se'}</span></span>
                                <span className="text-right text-[14px] leading-tight text-fl-text-muted">{spoils(animal)}<br />{signed(animal.difficulty)}</span>
                            </li>
                        ))}
                    </ul>
                    <Hint className="mt-2">{HINT[getTalentRank(char, 'stopar')] || 'Potřebuješ střelnou zbraň, nebo past.'}</Hint>
                </>
            )}
            {options && !result && (
                <div className="py-2">
                    <DiceRow dice={row.dice} rolling={row.rolling} size={64} highlight={false} />
                    {!row.rolling && (
                        <div className="mt-3 animate-ink-in space-y-3">
                            <div className="grid grid-cols-1 gap-2">
                                {options.map((animal, index) => (
                                    <button key={index} type="button" aria-pressed={prey === animal} onClick={() => { tap(); setPrey(animal); }} className={cx('press flex min-h-[62px] items-center gap-3 px-3 text-left cut-block-alt', prey === animal ? 'bg-fl-nav text-fl-nav-ink dark:bg-fl-primary dark:text-[#17120a]' : 'bg-fl-paper')}>
                                        <PawPrint size={28} className="shrink-0" />
                                        <span className="min-w-0 flex-1"><b className="block font-display text-[24px] font-semibold leading-none">{animal.name}</b><span className="mt-1 block text-[14.5px] leading-tight opacity-80">{spoils(animal)}{animal.attacks && ', při neúspěchu útočí'}</span></span>
                                        <b className="shrink-0 font-display text-[21px] font-semibold leading-none">{animal.difficulty !== 0 && signed(animal.difficulty)}</b>
                                    </button>
                                ))}
                            </div>
                            {others.length > 0 && <p className="animate-ink-in text-[15px] font-bold leading-snug">Za úspěchy navíc: {names(others)}</p>}
                            {extra > 0 && (
                                <div className="flex gap-2">
                                    <Button kind="paper" icon={RotateCcw} className="flex-1" onClick={again}>{more ? 'Jiná kořist' : `Hledat jinou kořist (${extra}×)`}</Button>
                                    {more && <Button kind="paper" icon={Plus} className="flex-1" onClick={another}>Další zvíře ({extra}×)</Button>}
                                </div>
                            )}
                            {prey && tools.length > 1 && <Segmented wrap label="Čím lovíš" value={chosen.id} onChange={setTool} options={tools.map(({ id, label }) => ({ id, label }))} />}
                            {prey && chosen.id === 'other' && <Hint>Střelnou zbraň v deníku nemáš, její kostky přidej v hodu.</Hint>}
                        </div>
                    )}
                </div>
            )}
            {result && (
                <div className="animate-ink-in py-6 text-center">
                    <p className="font-display text-[29px] font-semibold leading-tight">{result.bag.length ? spoils(result) : 'Dnes nic'}</p>
                    <p className="mt-1 text-[16px] text-fl-text-muted">{result.bag.length ? `Úlovek: ${names(result.bag)}. Syrové maso vydrží den.` : 'Kořist byla rychlejší.'}</p>
                </div>
            )}
        </Sheet>
    );
};

export default HuntSheet;
