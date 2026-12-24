/* Spoločné kúsky strán sprievodcu. */
import React from 'react';
import { tap } from '../../native/haptics.js';
import { rollDie } from '../../rules/dice.js';
import { Button, cx } from '../../ui/kit.jsx';
import { Dice5 } from '../../ui/icons.jsx';

export const pick = (list, except) => {
    const pool = list.filter(item => item !== except);
    return pool[rollDie(pool.length) - 1] ?? list[0];
};

export const Label = ({ children, aside, className }) => (
    <div className={cx('mb-1.5 mt-5 flex items-baseline gap-2 first:mt-0', className)}>
        <h3 className="min-w-0 flex-1 font-display text-[23px] font-semibold leading-tight">{children}</h3>
        {aside && <span className="shrink-0 text-[14.5px] font-bold text-fl-text-muted">{aside}</span>}
    </div>
);

/* Dlaždica na výber jednej možnosti: vybraná je vyrytá do dreva. */
export const Tile = ({ active, onClick, children, className, role = 'radio', ...rest }) => (
    <button
        type="button"
        role={role}
        aria-checked={active}
        onClick={() => { tap(active ? 'light' : 'medium'); onClick(); }}
        className={cx('press relative text-left', active ? 'bg-fl-nav text-fl-nav-ink cut-block dark:bg-fl-primary dark:text-[#17120a]' : 'bg-fl-paper cut-block-alt', className)}
        {...rest}
    >
        {children}
    </button>
);

export const Suggest = ({ onClick, children = 'Rozdělit za mě' }) => <Button kind="paper" size="sm" icon={Dice5} className="min-h-[42px] shrink-0" onClick={onClick}>{children}</Button>;

/* Zostávajúce body ako hromádka zárezov, ktorá ubúda. */
export const Points = ({ left, total, label }) => (
    <div className="flex min-w-0 flex-1 items-center gap-2.5" role="status">
        <b className={cx('font-display text-[38px] font-semibold leading-none tabular-nums', left < 0 && 'text-fl-blood', left === 0 && 'text-fl-good')}>{left}</b>
        <span className="min-w-0">
            <span className="block text-[15px] font-bold leading-tight">{left === 0 ? 'Rozděleno' : label}</span>
            <span className="mt-1 flex flex-wrap gap-[3px]" aria-hidden="true">{Array.from({ length: total }, (_, index) => <span key={index} className={cx('h-[11px] w-[5px] -skew-x-6 transition-opacity duration-200', index < left ? 'bg-fl-primary' : 'bg-fl-border opacity-70')} />)}</span>
        </span>
    </div>
);
