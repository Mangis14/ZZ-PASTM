/* Zásah: koľko, čím a kam. Zbroj aj kryt sa hodia naraz, opotrebenie si hráč
   rozdelí medzi zbroj a helmu a zvyšok sa odpočíta z vlastnosti. */
import React, { useState } from 'react';
import { ATTRIBUTES, SKILLS, getAttribute } from '../rules/attributes.js';
import { COVER } from '../rules/combat.js';
import { armorDice, armorPieces, defaultWearSplit, resolveArmor, rollArmor } from '../rules/armor.js';
import { rollDie } from '../rules/dice.js';
import { DICE, counted } from '../utils/format.js';
import { ATTACK_TYPES } from '../utils/gear.js';
import { reveal } from '../utils/motion.js';
import { getTalentRank } from '../utils/talents.js';
import { useChar } from '../state/characters.js';
import { ignoreFear, takeHit } from '../state/actions/combat.js';
import DiceRow, { useDiceRow } from '../parts/DiceRow.jsx';
import Sheet from '../ui/Sheet.jsx';
import { Button, Hint, Segmented, Stepper, cx } from '../ui/kit.jsx';
import { Arrow, Blunt, Flame, Ghost, Shield, Slash, Stab } from '../ui/icons.jsx';

const TYPE_ICON = { slash: Slash, stab: Stab, blunt: Blunt, arrow: Arrow, other: Flame };
const CRIT_OF = { slash: 'slash', stab: 'stab', blunt: 'blunt', arrow: 'stab', other: 'other' };

const HitSheet = ({ attribute: initial = 'strength', damageType = 'slash', fearless, damage: initialDamage = 1, ignoreArmor = false, onClose }) => {
    const char = useChar();
    const fear = damageType === 'fear';
    const brave = fear ? (fearless ?? getTalentRank(char, 'nebojacny')) : 0;
    const [damage, setDamage] = useState(initialDamage);
    const [type, setType] = useState(fear ? 'other' : damageType || 'slash');
    const [attribute, setAttribute] = useState(initial);
    const [armor, setArmor] = useState(ignoreArmor ? 'ignore' : 'normal');
    const [cover, setCover] = useState(0);
    const [result, setResult] = useState(null);
    const [split, setSplit] = useState({});
    const row = useDiceRow();

    // Zbroj aj kryt chránia len Sílu (Příručka, str. 105).
    const physical = !fear && attribute === 'strength';
    const pieces = physical ? armorPieces(char, type) : [];
    const { worn, artifacts } = physical ? armorDice(char, { attackType: type, doubled: armor === 'double', ignore: armor === 'ignore' }) : { worn: 0, artifacts: [] };
    const courage = fear && brave >= 1 ? getAttribute(char, SKILLS.insight.attribute).current + (Number(char.skills?.insight) || 0) : 0;
    const dice = worn + artifacts.length + courage + (physical ? cover : 0);
    const change = (setter) => (value) => { setter(value); setResult(null); row.clear(); };

    const roll = async () => {
        const values = rollArmor(worn + courage);
        const coverValues = physical ? rollArmor(cover) : [];
        const artifactRolls = artifacts.map(sides => ({ value: rollDie(sides), kind: 'artifact', sides }));
        await row.roll([...values.map(value => ({ value, kind: fear ? 'base' : 'gear' })), ...artifactRolls, ...coverValues.map(value => ({ value, kind: 'negative' }))]);
        const outcome = resolveArmor({ damage, values, artifactValues: artifactRolls.map(({ value }) => value), coverValues, ratingTotal: fear ? 0 : pieces.reduce((sum, piece) => sum + piece.rating, 0) });
        setResult(outcome);
        setSplit(defaultWearSplit(pieces, outcome.wear));
    };
    const assigned = Object.values(split).reduce((sum, value) => sum + value, 0);
    const passed = result ? result.penetrated : damage;
    const apply = (close) => close(() => takeHit({
        damage: passed, attribute, damageType: fear ? 'horror' : CRIT_OF[type], wear: result ? split : {}, absorbed: result ? result.absorbed + result.coverStopped : 0
    }));

    return (
        <Sheet
            title={fear ? 'Útok strachem' : 'Zásah'}
            subtitle={fear ? (brave ? 'Nebojácný: bráníš se Empatií, jako by to byla zbroj.' : 'Zbroj proti strachu nepomůže.') : 'Kolik úspěchů a zranění soupeř ohlásil?'}
            onClose={onClose}
            footer={(close) => (
                <div className="flex flex-wrap gap-2">
                    {dice > 0 && !result && <Button kind="ember" size="lg" className="flex-[1.6] !px-3" icon={fear ? Ghost : Shield} disabled={row.rolling || damage < 1} onClick={roll} feel={null}>{fear ? 'Vzdorovat' : 'Zbroj'}: {counted(dice, DICE)}</Button>}
                    <Button kind={result || dice === 0 ? 'blood' : 'paper'} size="lg" className="flex-1 !px-3" disabled={row.rolling || (result && assigned !== result.wear)} feel="heavy" onClick={() => apply(close)}>
                        {passed > 0 ? `Odečíst ${passed}` : 'Nic neprošlo'}
                    </Button>
                </div>
            )}
        >
            {(dismiss) => <>
            <div className="flex items-center justify-between gap-3">
                <span className="text-[17px] font-bold">Zranění</span>
                <Stepper label="Zranění" value={damage} min={0} max={30} onChange={change(setDamage)} tone="!text-[46px] !min-w-[3.4rem] text-fl-blood" />
            </div>

            {!fear && (
                <div className="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Druh útoku">
                    {ATTACK_TYPES.map(option => {
                        const Icon = TYPE_ICON[option.id];
                        const on = option.id === type;
                        return (
                            <button key={option.id} type="button" role="radio" aria-checked={on} onClick={() => change(setType)(option.id)} className={cx('press flex min-h-[62px] flex-col items-center justify-center gap-1 px-0.5', on ? 'bg-fl-primary text-white cut-block' : 'bg-fl-paper cut-block-alt')}>
                                <Icon size={23} /><b className="text-[13.5px] leading-none">{option.label.split(' ')[0]}</b>
                            </button>
                        );
                    })}
                </div>
            )}

            <p className="mb-1 mt-3 text-[14px] font-bold text-fl-primary">Kam to jde</p>
            <Segmented label="Vlastnost" value={attribute} onChange={change(setAttribute)} options={(fear ? ATTRIBUTES.filter(item => item.id === 'wits' || (item.id === 'empathy' && brave >= 2)) : ATTRIBUTES).map(item => ({ id: item.id, label: item.name }))} />

            {physical && pieces.length > 0 && (
                <>
                    <p className="mb-1 mt-3 text-[14px] font-bold text-fl-primary">Zbroj: {pieces.map(piece => `${piece.item.name} ${piece.dice}${piece.die ? ` a k${piece.die}` : ''}`).join(', ')}</p>
                    <Segmented label="Zbroj" value={armor} onChange={change(setArmor)} options={[{ id: 'normal', label: 'Platí' }, { id: 'double', label: 'Dvojitě' }, { id: 'ignore', label: 'Ignoruje ji' }]} />
                </>
            )}
            {physical && pieces.length === 0 && <Hint className="mt-3">Bez zbroje jde všechno rovnou do těla.</Hint>}
            {!fear && !physical && <Hint className="mt-3">Zbroj ani kryt tady nepomůžou, chrání jen Sílu.</Hint>}
            {physical && (
                <div className="mt-3 flex items-center gap-2">
                    <span className="text-[15px] font-bold">Kryt</span>
                    <select value={cover} onChange={event => change(setCover)(Number(event.target.value))} aria-label="Kryt" className="field-line min-h-[44px] flex-1 bg-transparent text-[16px] font-medium text-fl-surface outline-none">
                        <option value={0}>žádný</option>
                        {COVER.map(option => <option key={option.rating} value={option.rating}>{option.label} ({option.rating})</option>)}
                    </select>
                </div>
            )}

            {row.dice.length > 0 && <DiceRow dice={row.dice} rolling={row.rolling} className="mt-4" />}
            {result && (
                <div ref={reveal} className="mt-3 animate-ink-in">
                    <p className="text-center font-display text-[24px] font-semibold leading-tight">
                        {result.penetrated === 0 ? 'Nic neprošlo!' : <>Zachyceno {result.absorbed + result.coverStopped}, <span className="text-fl-blood">prošlo {result.penetrated}</span></>}
                    </p>
                    {fear && brave >= 3 && result.penetrated > 0 && !char.talentState?.fearIgnoredThisFight && (
                        <Button kind="ink" icon={Ghost} className="mt-3 w-full" onClick={() => dismiss(ignoreFear)}>Nic mě neděsí (jednou za boj)</Button>
                    )}
                    {result.wear > 0 && pieces.length > 1 && (
                        <div className="mt-3 bg-fl-paper p-3 cut-block-alt">
                            <p className="text-[15px] font-bold leading-tight">Rozděl opotřebení: {result.wear}</p>
                            {pieces.map(piece => (
                                <div key={piece.slot} className="flex items-center justify-between gap-2">
                                    <span className="truncate text-[15px]">{piece.item.name} <span className="text-fl-text-muted">({piece.rating})</span></span>
                                    <Stepper compact label={piece.item.name} value={split[piece.slot] || 0} max={Math.min(piece.rating, result.wear - assigned + (split[piece.slot] || 0))} onChange={value => setSplit(current => ({ ...current, [piece.slot]: value }))} />
                                </div>
                            ))}
                            {assigned !== result.wear && <Hint>Zbývá rozdělit {result.wear - assigned}.</Hint>}
                        </div>
                    )}
                    {result.wear > 0 && pieces.length === 1 && <p className="text-center text-[15px] font-bold text-fl-blood">{pieces[0].item.name}: −{result.wear} ke zbroji</p>}
                    {result.coverWear > 0 && <p className="text-center text-[15px]">Kryt ztratil {result.coverWear}.</p>}
                </div>
            )}
            </>}
        </Sheet>
    );
};

export default HitSheet;
