/* Vysúvací list: natrhnutý papier, ktorý sa dá stiahnuť prstom dole.
   Na širokej obrazovke je z neho dialóg v strede. */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useDialog from '../hooks/useDialog.js';
import { X } from './icons.jsx';

const CLOSE_MS = 200;
const CloseContext = createContext(() => {});

/* Zatvorenie listu z obsahu: `close()` alebo `close(poZatvorení)`. */
export const useSheetClose = () => useContext(CloseContext);

/* `children` aj `footer` môžu byť funkcia, ktorá dostane `close`.
   `wide` = na telefóne naležato využije celú šírku. */
const Sheet = ({ title, subtitle, onClose, children, footer, header, tall = false, wide = false, dark = false, label, bodyClass = '', guard }) => {
    const [closing, setClosing] = useState(false);
    const drag = useRef(null);
    const panel = useRef(null);
    const body = useRef(null);
    const next = useRef(null);
    const latest = useRef({ onClose, guard });
    latest.current = { onClose, guard };

    const close = useCallback((after) => {
        if (latest.current.guard?.() === false) return;
        next.current = typeof after === 'function' ? after : null;
        setClosing(true);
    }, []);
    const dialogRef = useDialog(close);

    useEffect(() => {
        if (!closing) return undefined;
        const timer = setTimeout(() => {
            latest.current.onClose?.();
            next.current?.();
        }, CLOSE_MS);
        return () => clearTimeout(timer);
    }, [closing]);
    const render = (content) => (typeof content === 'function' ? content(close) : content);

    const shift = (offset, animate) => {
        const node = panel.current;
        if (!node) return;
        node.style.transition = animate ? 'transform 200ms cubic-bezier(0.22,0.9,0.24,1)' : 'none';
        node.style.transform = offset ? `translateY(${offset}px)` : '';
    };
    // List sa ťahá za hlavičku, alebo za obsah, keď je odrolovaný úplne hore.
    const onDown = (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.target.closest('input,select,textarea,[data-no-drag]')) return;
        const fromBody = body.current?.contains(event.target);
        if (fromBody && event.pointerType === 'mouse') return;
        for (let node = event.target; node && node !== panel.current; node = node.parentElement) if (node.scrollTop > 0) return;
        drag.current = { y: event.clientY, x: event.clientX, at: performance.now(), active: false, fromBody, id: event.pointerId };
    };
    const onMove = (event) => {
        const state = drag.current;
        if (!state || state.id !== event.pointerId) return;
        const offset = event.clientY - state.y;
        if (!state.active) {
            if (Math.abs(event.clientX - state.x) > Math.abs(offset) || offset < 0) {
                if (Math.hypot(event.clientX - state.x, offset) > 8) drag.current = null;
                return;
            }
            if (offset < 9) return;
            state.active = true;
            panel.current.setPointerCapture?.(event.pointerId);
        }
        state.offset = Math.max(0, offset);
        shift(state.offset, false);
    };
    const onUp = (event) => {
        const state = drag.current;
        drag.current = null;
        if (!state?.active) return;
        const speed = (state.offset || 0) / Math.max(1, performance.now() - state.at);
        if ((state.offset || 0) > 130 || speed > 0.65) {
            if (latest.current.guard?.() === false) shift(0, true);
            else setClosing(true);
        } else {
            shift(0, true);
        }
        event.preventDefault();
    };

    const surface = dark ? 'dark bg-[#14110c] text-fl-surface' : 'leaf text-fl-surface';
    return createPortal(
        <CloseContext.Provider value={close}>
        <div className={`fixed inset-0 z-[120] flex items-end justify-center md:items-center md:p-6 low:md:p-1.5 ${closing ? 'pointer-events-none' : ''}`}>
            <div className={`absolute inset-0 bg-[#0b0805]/70 ${closing ? 'sheet-fade-out' : 'sheet-fade-in'}`} onClick={close} aria-hidden="true" />
            <div
                ref={(node) => { panel.current = node; dialogRef.current = node; }}
                role="dialog"
                aria-modal="true"
                aria-label={label || (typeof title === 'string' ? title : undefined)}
                tabIndex={-1}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                className={`sheet-panel relative flex max-h-[calc(var(--screen)-var(--safe-top)-18px)] w-full max-w-[600px] flex-col shadow-sheet outline-none md:max-h-[calc(var(--screen)*0.92)] low:md:max-h-[calc(var(--screen)-12px)] ${tall ? 'h-[calc(var(--screen)-var(--safe-top)-18px)] md:h-[calc(var(--screen)*0.92)] low:md:h-[calc(var(--screen)-12px)]' : ''} ${wide ? 'low:max-w-[860px]' : ''} ${surface} ${dark ? 'torn-dark' : 'torn-top'} ${closing ? 'sheet-slide-out' : 'sheet-slide-in'}`}
            >
                <div className="mx-auto mt-1.5 h-[3px] w-10 shrink-0 bg-current opacity-25 md:hidden" aria-hidden="true" />
                {(title || header) && (
                    <header className="flex shrink-0 items-start gap-3 px-4 pb-2 pt-2">
                        <div className="min-w-0 flex-1">
                            {header || (
                                <>
                                    <h2 className="font-display text-[27px] font-semibold leading-[1.05]">{title}</h2>
                                    {subtitle && <p className="mt-0.5 text-sm leading-snug opacity-75">{subtitle}</p>}
                                </>
                            )}
                        </div>
                        <button type="button" onClick={close} aria-label="Zavřít" className="press -mr-1.5 -mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center opacity-70 hover:opacity-100">
                            <X size={22} />
                        </button>
                    </header>
                )}
                <div ref={body} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 ${footer ? 'pb-3' : 'pb-[calc(var(--safe-bottom)+18px)]'} ${bodyClass}`}>{render(children)}</div>
                {footer && <footer className="relative shrink-0 px-4 pb-[calc(var(--safe-bottom)+14px)] pt-2.5">{render(footer)}</footer>}
            </div>
        </div>
        </CloseContext.Provider>,
        document.body
    );
};

export default Sheet;
