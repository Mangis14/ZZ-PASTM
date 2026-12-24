import { useEffect, useRef } from 'react';

/* Zatrasenie telefónom = hod. Tri prudké zmeny smeru do pol sekundy, aby sa
   nehádzalo pri chôdzi. iOS si pýta povolenie – to rieši Nastavenie. */
const FORCE = 17;

export default function useShake(active, onShake) {
    const callback = useRef(onShake);
    useEffect(() => { callback.current = onShake; });

    useEffect(() => {
        if (!active || typeof DeviceMotionEvent === 'undefined') return undefined;
        let peaks = [];
        let last = null;
        const listen = (event) => {
            const motion = event.accelerationIncludingGravity;
            if (!motion || motion.x === null) return;
            if (last) {
                const change = Math.hypot(motion.x - last.x, motion.y - last.y, motion.z - last.z);
                if (change > FORCE) {
                    const now = performance.now();
                    peaks = [...peaks.filter(time => now - time < 520), now];
                    if (peaks.length >= 3) {
                        peaks = [];
                        callback.current?.();
                    }
                }
            }
            last = { x: motion.x, y: motion.y, z: motion.z };
        };
        window.addEventListener('devicemotion', listen);
        return () => window.removeEventListener('devicemotion', listen);
    }, [active]);
}

export const askMotionPermission = async () => {
    try {
        if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) {
            return (await DeviceMotionEvent.requestPermission()) === 'granted';
        }
        return true;
    } catch {
        return false;
    }
};
