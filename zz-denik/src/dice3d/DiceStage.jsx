/* Podnos s kockami. Obaľuje WebGL scénu; keď zariadenie WebGL nemá alebo si
   hráč 3D vypol, kreslí tie isté kocky ako ploché drevorezy. */
import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { successesOnDie } from '../rules/dice.js';
import { getSettings } from '../state/settings.js';
import { playDiceHits } from '../ui/sound.js';
import { reducedMotion } from '../utils/motion.js';
import { tap } from '../native/haptics.js';
import { DiceScene } from './scene.js';
import FlatDie from '../ui/FlatDie.jsx';

const wait = (ms) => new Promise(resolve => { setTimeout(resolve, ms); });

const feelHits = (hits) => {
    playDiceHits(hits);
    let last = -1;
    hits.forEach(hit => {
        if (hit.force < 0.35 || hit.time - last < 0.06) return;
        last = hit.time;
        setTimeout(() => tap(hit.force > 0.75 ? 'medium' : 'light'), hit.time * 1000);
    });
};

export const highlightStates = (dice, { showBanes = true } = {}) => Object.fromEntries(dice.map(die => {
    if (successesOnDie(die.kind, die.value) > 0) return [die.id, die.kind === 'negative' ? 'bane' : 'success'];
    if (showBanes && die.value === 1 && ['base', 'gear'].includes(die.kind)) return [die.id, 'bane'];
    return [die.id, 'idle'];
}));

const DiceStage = forwardRef(({ className = '', label = 'Kostky' }, ref) => {
    const tray = useRef(null);
    const scene = useRef(null);
    const [flat, setFlat] = useState(() => !getSettings().dice3d);
    const [dice, setDice] = useState([]);
    const [states, setStates] = useState({});
    const [rolling, setRolling] = useState(null);
    const latest = useRef([]);

    useLayoutEffect(() => {
        if (flat || !tray.current) return undefined;
        // Plátno patrí jednej scéne: po jej zahodení je stratený aj jeho kontext.
        const node = document.createElement('canvas');
        node.className = 'absolute inset-0 h-full w-full';
        tray.current.append(node);
        try {
            scene.current = new DiceScene(node, { onHits: feelHits });
        } catch (error) {
            console.warn('3D kocky nie sú k dispozícii, kreslím ploché', error);
            node.remove();
            setFlat(true);
            return undefined;
        }
        // Telefón vzal appke grafiku (volanie, pamäť): hod dohrajú ploché kocky.
        const lost = (event) => {
            event.preventDefault();
            if (!scene.current) return;
            setDice(latest.current);
            setFlat(true);
        };
        node.addEventListener('webglcontextlost', lost);
        const observer = new ResizeObserver(() => scene.current?.resize());
        observer.observe(node);
        if (latest.current.length > 0) scene.current.setHand(latest.current);
        return () => {
            node.removeEventListener('webglcontextlost', lost);
            observer.disconnect();
            scene.current?.dispose();
            scene.current = null;
            node.remove();
        };
    }, [flat]);

    useImperativeHandle(ref, () => ({
        setHand: (hand) => {
            latest.current = hand;
            if (scene.current) scene.current.setHand(hand);
            else { setDice(hand); setStates({}); }
        },
        throwDice: async (rolled, options = {}) => {
            latest.current = rolled;
            const still = reducedMotion();
            if (scene.current) {
                await scene.current.throwDice(rolled, { ...options, still });
                return;
            }
            setStates({});
            setDice(rolled);
            if (still) return;
            setRolling(new Set(rolled.filter(die => !options.push || die.rerolled || die.added).map(die => die.id)));
            feelHits([0.12, 0.2, 0.31, 0.42, 0.5].map((time, index) => ({ time, force: 0.9 - index * 0.14, x: 0, die: index })));
            await wait(620);
            setRolling(null);
        },
        highlight: (next) => {
            if (scene.current) scene.current.highlight(next);
            else setStates(next);
        }
    }), []);

    return (
        <div ref={tray} className={`dice-tray relative overflow-hidden ${className}`} role="img" aria-label={label}>
            {flat && (
                <div className="absolute inset-0 flex flex-wrap content-center items-center justify-center gap-2.5 p-4">
                    {dice.map((die, index) => (
                        <FlatDie key={die.id} die={die} state={states[die.id]} rolling={Boolean(rolling?.has(die.id))} delay={index * 22} />
                    ))}
                </div>
            )}
        </div>
    );
});

DiceStage.displayName = 'DiceStage';
export default DiceStage;
