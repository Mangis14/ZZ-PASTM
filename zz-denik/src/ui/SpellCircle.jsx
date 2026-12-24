/* Kouzelný kruh. Každé kouzlo má vlastní: po obvodu je runami jeho jméno,
   uvnitř hvězda školy. S každým bodem Vůle se dokreslí další část. */
import React, { useMemo } from 'react';
import { cx } from './kit.jsx';

/* Runy ako ťahy v poli 8 × 12, písmená sú prepísané podľa zvuku.
   Kruh sú dva obrázky, ktoré otáča grafika telefónu, nie procesor. */
const RUNES = {
    a: 'M2 0V12M2 0 7 4M2 4 7 8', b: 'M2 0V12M2 0 6 3 2 6 6 9 2 12', c: 'M6 1 2 6 6 11', d: 'M1 0V12M7 0V12M1 0 7 12M7 0 1 12',
    e: 'M1 12V0L4 5 7 0V12', f: 'M2 0V12M2 5 7 1M2 9 7 5', g: 'M0 1 8 11M8 1 0 11', h: 'M1 0V12M7 0V12M1 4 7 8',
    i: 'M4 0V12', j: 'M5 1 2 4 5 6M3 6 6 8 3 11', k: 'M6 1 2 6 6 11', l: 'M2 12V0L6 4', m: 'M1 0V12M7 0V12M1 0 7 6M7 0 1 6',
    n: 'M4 0V12M1 4 7 8', o: 'M1 12 6 5 4 1 2 5 7 12', p: 'M1 0V12M1 0 7 4M1 12 7 8', r: 'M2 0V12M2 0 7 3 2 6 7 12',
    s: 'M6 0 2 4 6 7 2 12', t: 'M4 0V12M1 3 4 0 7 3', u: 'M1 12V0L7 5V12', v: 'M2 0V12M2 0 6 3 2 6', y: 'M4 0V12M1 3 4 0M7 9 4 12', z: 'M4 12V0M0 0 4 6 8 0'
};
const ALIAS = { q: 'k', w: 'v', x: 'z' };

/* Počet hrotov a cez koľko hrotov sa ťahá čiara. Šesťcípu hviezdu zámerne
   nemá žiadna škola – je to živý náboženský symbol. */
const STAR = {
    Obecná: [8, 3], Krev: [5, 2], Smrt: [4, 1], Léčení: [7, 2], Proměna: [7, 3], Jasnovidnost: [9, 4], Kámenpěvec: [5, 1], Symbolismus: [9, 2], Led: [6, 1], Elementalismus: [12, 5]
};
const at = (radius, angle) => [100 + radius * Math.sin(angle), 100 - radius * Math.cos(angle)].map(value => value.toFixed(1)).join(' ');
const starPath = (points, step, radius, turn = 0) => {
    const parts = [];
    const seen = new Set();
    for (let start = 0; start < points; start += 1) {
        if (seen.has(start)) continue;
        let index = start;
        const corners = [];
        while (!seen.has(index)) { seen.add(index); corners.push(at(radius, turn + (index / points) * Math.PI * 2)); index = (index + step) % points; }
        parts.push(`M${corners.join('L')}Z`);
    }
    return parts.join('');
};

const lettersOf = (name) => {
    const letters = [...String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()].map(letter => ALIAS[letter] || letter).filter(letter => RUNES[letter] || letter === ' ');
    const word = [...letters, ' '];
    // Krátke mená sa po obvode opakujú, aby kruh nebol prázdny.
    const full = Array.from({ length: Math.max(1, Math.ceil(16 / word.length)) }).flatMap(() => word);
    return full.slice(0, 34);
};

const Part = ({ on, delay = 0, width = 1.6, ...props }) => (
    <path {...props} pathLength="1" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" className={cx('circle-line', on && 'circle-line-on')} style={{ transitionDelay: `${delay}ms` }} />
);

/* lit = koľko častí svieti (1–5), mood: idle | cast | done | mishap */
const SpellCircle = ({ name, school, lit = 5, mood = 'idle', className, children }) => {
    const { runes, star, echo } = useMemo(() => {
        const [points, step] = STAR[school] || STAR.Obecná;
        const letters = lettersOf(name);
        return {
            runes: letters.map((letter, index) => ({ letter, angle: (index / letters.length) * 360 })),
            star: starPath(points, step, 66),
            echo: starPath(points, step, 66, Math.PI / points)
        };
    }, [name, school]);
    return (
        <div className={cx('spell-circle relative', `spell-circle-${mood}`, className)}>
            <div className="circle-body absolute inset-0" aria-hidden="true">
                <svg viewBox="0 0 200 200" className="circle-turn absolute inset-0 h-full w-full">
                    <path d={star} fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.18" />
                    <Part on={lit >= 1} d={star} width={2.2} />
                    <Part on={lit >= 5} d={echo} width={1.2} delay={80} />
                    <circle cx="100" cy="100" r="30" fill="var(--circle-core, transparent)" />
                </svg>
                <svg viewBox="0 0 200 200" className="circle-turn-back absolute inset-0 h-full w-full">
                    <g fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.18"><circle cx="100" cy="100" r="71" /><circle cx="100" cy="100" r="96" /></g>
                    <Part on={lit >= 2} d="M100 29A71 71 0 1 1 99.9 29Z" width={2} />
                    <Part on={lit >= 4} d="M100 4A96 96 0 1 1 99.9 4Z" width={3} />
                    {runes.map(({ letter, angle }, index) => (
                        <g key={index} transform={`rotate(${angle.toFixed(1)} 100 100) translate(95.4 9.6) scale(1.15)`}>
                            <path
                                d={RUNES[letter] || 'M4 5.6V6.4'} fill="none" stroke="currentColor" strokeWidth={RUNES[letter] ? 1.5 : 2.4} strokeLinecap="round" strokeLinejoin="round"
                                className={cx('circle-rune', lit >= 3 && 'circle-rune-on')} style={{ transitionDelay: `${lit >= 3 ? index * 20 : 0}ms` }}
                            />
                        </g>
                    ))}
                </svg>
            </div>
            <div className="relative flex h-full w-full flex-col items-center justify-center">{children}</div>
        </div>
    );
};

export default SpellCircle;
