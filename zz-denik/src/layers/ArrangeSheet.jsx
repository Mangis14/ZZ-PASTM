/* Poradie a viditeľnosť záložiek Denníka. */
import React from 'react';
import { moveRegister, REGISTERS, toggleRegister, useLayout } from '../state/layout.js';
import { tap } from '../native/haptics.js';
import Sheet from '../ui/Sheet.jsx';
import { Hint, IconButton, cx } from '../ui/kit.jsx';
import { ChevronDown, ChevronUp, Eye } from '../ui/icons.jsx';

const ArrangeSheet = ({ onClose }) => {
    const { order, hidden } = useLayout(state => ({ order: state.order, hidden: state.hidden }));
    return (
        <Sheet title="Záložky deníku" subtitle="Co používáš nejvíc, dej dopředu." onClose={onClose}>
            <ul>
                {order.map((id, index) => {
                    const off = hidden.includes(id);
                    const name = REGISTERS.find(register => register.id === id)?.name;
                    return (
                        <li key={id} className="flex items-center border-b border-fl-border/45">
                            <span className={cx('min-w-0 flex-1 font-display text-[23px] font-semibold', off && 'text-fl-text-muted line-through')}>{name}</span>
                            <IconButton icon={ChevronUp} label={`${name} dopředu`} disabled={index === 0} onClick={() => moveRegister(id, -1)} />
                            <IconButton icon={ChevronDown} label={`${name} dozadu`} disabled={index === order.length - 1} onClick={() => moveRegister(id, 1)} />
                            <button type="button" aria-pressed={!off} aria-label={`${name}: ${off ? 'ukázat' : 'skrýt'}`} onClick={() => { tap(); toggleRegister(id); }} className={cx('press flex h-11 w-11 items-center justify-center', off ? 'opacity-30' : 'text-fl-primary')}><Eye size={22} /></button>
                        </li>
                    );
                })}
            </ul>
            <Hint className="mt-3">Skrytá záložka o nic nepřijde, jen není vidět.</Hint>
        </Sheet>
    );
};

export default ArrangeSheet;
