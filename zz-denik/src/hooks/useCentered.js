/* Vodorovný pás tlačidiel: vybrané sa posunie doprostred, nech ho vidno, aj keď
   ho vybral odkaz z inej stránky alebo minulé hranie. */
import { useEffect, useRef } from 'react';
import { reducedMotion } from '../utils/motion.js';

const useCentered = (chosen) => {
    const row = useRef(null);
    const settled = useRef(false);
    useEffect(() => {
        const node = row.current;
        const on = [...(node?.querySelectorAll('[aria-pressed=true], [aria-checked=true]') || [])].pop();
        if (on) {
            const outer = node.getBoundingClientRect();
            const inner = on.getBoundingClientRect();
            const smooth = settled.current && !reducedMotion();
            node.scrollBy({ left: inner.left + inner.width / 2 - outer.left - outer.width / 2, behavior: smooth ? 'smooth' : 'auto' });
        }
        settled.current = true;
    }, [chosen]);
    return row;
};

export default useCentered;
