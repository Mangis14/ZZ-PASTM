/* Drevorez oblohy: slnko, mraky, dážď, sneh a vietor podľa hodu. */
import React from 'react';

const Sun = () => (
    <g fill="#e7a83f">
        <circle cx="92" cy="42" r="19" />
        {Array.from({ length: 12 }, (_, index) => {
            const angle = (index * Math.PI) / 6;
            const reach = index % 2 ? 34 : 40;
            const at = (offset, radius) => `${92 + Math.cos(angle + offset) * radius} ${42 + Math.sin(angle + offset) * radius}`;
            return <path key={index} d={`M${at(-0.11, 23)}L${at(0, reach)}L${at(0.11, 23)}Z`} />;
        })}
    </g>
);
const Moon = () => <path d="M98 14C78 14 64 27 64 45 64 62 78 74 95 74 105 74 113 70 118 64 101 66 87 55 87 39 87 27 91 19 98 14Z" fill="#dfe3ea" />;
const Cloud = ({ x = 0, y = 0, scale = 1, tone = '#b9ad93' }) => (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <path d="M14 52C4 50 0 43 2 35 4 28 11 25 17 26 18 13 28 5 40 6 50 7 57 13 60 22 70 17 82 21 85 31 95 30 102 36 101 44 100 50 95 53 88 53Z" fill={tone} />
        <path d="M22 44 46 42 45 45 22 47ZM52 47 86 45 86 48 53 49ZM27 34 41 32 40 35 28 37Z" fill="#17110b" opacity="0.5" />
    </g>
);
const RAIN = [[30, 72], [48, 78], [66, 71], [84, 79], [102, 72], [39, 92], [58, 94], [76, 91], [94, 95]];
const Rain = () => <g fill="#8fb1e3">{RAIN.map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y}l3.4 1.2 -5.6 14 -2.6 -1Z`} />)}</g>;
const Snow = () => <g fill="#e9eef6">{RAIN.map(([x, y], index) => <path key={`${x}${y}`} d={`M${x} ${y}l1.6 3.8 4 -1.6 -1.6 4 3.8 1.6 -3.8 1.6 1.6 4 -4 -1.6 -1.6 3.8 -1.6 -3.8 -4 1.6 1.6 -4 -3.8 -1.6 3.8 -1.6 -1.6 -4 4 1.6Z`} transform={index % 2 ? `rotate(20 ${x} ${y})` : undefined} />)}</g>;
const Bolt = () => <path d="M70 66 52 92 63 91 54 112 80 84 68 85 78 67Z" fill="#e7b25c" />;
const Wind = ({ strong }) => (
    <g fill="#cfc4aa" opacity="0.9">
        <path d="M2 88C24 82 44 92 66 86 76 83 77 73 69 72 64 71 61 75 64 79 58 79 57 69 67 67 80 65 86 80 73 88 52 97 26 87 2 92Z" />
        {strong && <path d="M20 106C48 100 72 109 98 102 108 99 109 90 101 89 97 88 94 92 97 95 91 95 90 86 100 84 113 83 118 97 105 104 82 114 50 104 20 110Z" />}
    </g>
);

const SkySign = ({ now, size = 128, className = '' }) => {
    const sky = String(now.sky || '').toLocaleLowerCase('cs');
    const wind = String(now.wind || '');
    const wet = /déš|průtrž/.test(sky);
    const snow = wet && now.grade <= 2;
    const clear = sky === 'jasno';
    const partly = sky === 'polojasno';
    return (
        <svg viewBox="0 0 132 116" width={size} height={size * 0.88} className={className} role="img" aria-label={now.sky || 'Neznámé počasí'}>
            {(clear || partly || !now.known) && (now.night ? <Moon /> : <Sun />)}
            {partly && <Cloud x={6} y={26} scale={0.86} />}
            {now.known && !clear && !partly && <><Cloud x={34} y={0} scale={0.82} tone="#7d745f" /><Cloud x={8} y={12} /></>}
            {snow ? <Snow /> : wet && <Rain />}
            {sky === 'průtrž' && <Bolt />}
            {(wind === 'Vichřice' || wind === 'Bouře') && !wet && <Wind strong={wind === 'Bouře'} />}
        </svg>
    );
};

export default SkySign;
