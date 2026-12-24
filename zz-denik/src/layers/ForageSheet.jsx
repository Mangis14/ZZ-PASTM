/* Hľadanie potravy: najprv rozhodni, či hľadáš jedlo, alebo vodu. */
import React from 'react';
import { journeyModifiers, SEASONS, TERRAIN_BY_ID } from '../rules/journey.js';
import { forageRoll } from '../state/actions/journey.js';
import { useChar } from '../state/characters.js';
import { getTalentRank } from '../utils/talents.js';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import TerrainSign from '../ui/TerrainSign.jsx';
import { Hint, cx } from '../ui/kit.jsx';
import { Droplets, FlaskConical, Leaf } from '../ui/icons.jsx';

const ForageSheet = ({ context, onClose }) => {
    const { herbalist, alchemist } = useChar(char => ({ herbalist: getTalentRank(char, 'bylinkar'), alchemist: getTalentRank(char, 'alchymista') }));
    const terrain = TERRAIN_BY_ID[context.terrain];
    const sum = journeyModifiers('forage', context).reduce((total, item) => total + item.value, 0);
    const goals = [
        { id: 'food', label: 'Plodiny', text: herbalist >= 3 ? 'úspěch = 2 suroviny' : 'úspěch = 1 surovina', icon: Leaf, tone: 'bg-[#46601d]' },
        { id: 'water', label: 'Voda', text: 'měchy na k12 pro všechny', icon: Droplets, tone: 'bg-[#2c4c7d]' },
        ...(alchemist ? [{ id: 'herbs', label: 'Bylinky', text: 'úspěch = 1 dávka na lektvary a jedy', icon: FlaskConical, tone: 'bg-[#5b3a63]', wide: true }] : [])
    ];
    return (
        <Sheet title="Co hledáš?" onClose={onClose}>
            {(close) => (
                <>
                    <div className="mb-3 flex items-center gap-3">
                        <TerrainSign id={terrain.id} size={44} className="text-fl-primary" />
                        <p className="text-[15.5px] font-bold leading-snug">{terrain.name}, {SEASONS[context.season].name.toLocaleLowerCase('cs')}<span className={`ml-2 font-display text-[21px] ${sum < 0 ? 'text-fl-blood' : 'text-fl-good'}`}>{sum > 0 ? `+${sum}` : sum < 0 ? `−${Math.abs(sum)}` : '±0'}</span></p>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                        {goals.map(({ id, label, text, icon: Icon, tone, wide }) => (
                            <button key={id} type="button" onClick={() => { tap('medium'); close(() => forageRoll(id, context)); }} className={cx('press flex items-center justify-center text-[#fdf3dd] cut-block', tone, wide ? 'col-span-2 min-h-[84px] gap-3.5 px-4 text-left' : 'min-h-[128px] flex-col gap-1.5 px-2 text-center')}>
                                <Icon size={42} className="shrink-0" />
                                <span className={wide ? 'min-w-0' : 'contents'}>
                                    <b className="font-display text-[25px] font-semibold leading-none">{label}</b>
                                    <span className="block text-[14px] leading-tight opacity-85">{text}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                    <Hint className="mt-3">Celý čtvrtden na místě, s pochodem to nejde spojit. Syrové plodiny sněz do dne, nebo je uvař.</Hint>
                </>
            )}
        </Sheet>
    );
};

export default ForageSheet;
