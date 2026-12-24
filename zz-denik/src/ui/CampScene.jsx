/* Táborák družiny: erby stoja okolo ohňa. Na koho svieti, ten je práve pri
   stole; havran na stane je Vypravěč. Krajina je podľa spoločného terénu. */
import React, { memo } from 'react';
import { CAMP_GROUND, FLAMES, GLOW, HEARTH, HEARTH_CUTS, LOGS, LOG_CUTS, RAVEN, RUIN, SCENERY, TENT, WATER, WAVES } from '../art/camp.js';
import { HILLS, MOUNTAINS, TREES } from '../art/landscape.js';
import { brokenAttributes } from '../rules/attributes.js';
import { ACTIVITY_ICON } from '../parts/activities.js';
import '../styles/camp.css';
import { Carving } from './BuildingSign.jsx';
import { Ground, SkyBack, SkyFront, Smoke, place, useLight } from './SceneSky.jsx';
import Sigil from './Sigil.jsx';

/* Miesta na jednej strane ohňa podľa toho, koľko ich treba: [x, zem, mierka]. */
const SIDE = [
    [],
    [[106, 210, 1.06]],
    [[62, 212, 1.02], [128, 190, 0.88]],
    [[38, 212, 0.96], [90, 188, 0.84], [134, 213, 0.96]],
    [[28, 212, 0.88], [70, 187, 0.78], [106, 213, 0.88], [142, 186, 0.76]]
];
const MOST = 8;
const seatsFor = (count) => {
    const left = Math.ceil(count / 2);
    return [...SIDE[left], ...SIDE[count - left].map(([x, y, scale]) => [400 - x, y, scale])];
};
const short = (name) => { const word = (name || 'Bezejmenný').trim().split(/\s+/)[0]; return word.length > 10 ? `${word.slice(0, 9)}…` : word; };

const Seat = ({ entry, at: [x, y, scale], onOpen }) => {
    const { char, here } = entry;
    const Activity = ACTIVITY_ICON[char.quarter?.activity];
    const down = brokenAttributes(char).length > 0;
    const open = () => onOpen(entry);
    return (
        <g transform={`translate(${x} ${y}) scale(${scale})`} role="button" tabIndex={0} aria-label={`${char.name || 'Bezejmenný'}${here === false ? ', není připojený' : ''}${down ? ', vyřazený' : ''}`} onClick={open} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } }}>
            <rect className="hit" x="-26" y="-50" width="52" height="66" fill="transparent" />
            <path d="M-19 1-8-2 10-2.4 20 .6 9 3.4-9 3.6Z" fill="#0b0805" opacity="0.4" />
            <g className="seat" data-away={here === false}>
                <g transform={down ? 'rotate(-17)' : undefined}>
                    <path d="M-1.8-8 1.8-8 .8 4-.6 4Z" fill="#2c1b0d" />
                    <g transform="translate(-21 -46.5)"><Sigil char={char} size={42} /></g>
                </g>
                {Activity && <g transform="translate(9 -52)"><path d="M.6 1 18.6.2 19.4 18.4 1 19.4Z" fill="#17110b" stroke="#e7b25c" strokeWidth="1.2" /><g transform="translate(3 2.8)" color="#e7b25c"><Activity size={14} /></g></g>}
            </g>
            <text x="0" y="16" textAnchor="middle" fontFamily="'Alegreya Sans', sans-serif" fontWeight="800" fontSize="13.5" fill="#f6ecd4" stroke="#17110b" strokeWidth="3.4" strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>{short(char.name)}</text>
        </g>
    );
};

const CampScene = ({ companions, narrator, terrain, quarter, season, weather, onOpen, className = '' }) => {
    const light = useLight(season, quarter, weather);
    const { color } = light;
    const { trees, water, peaks, ruin } = SCENERY[terrain] || SCENERY.plains;
    const seated = companions.slice(0, MOST);
    const seats = seatsFor(seated.length);
    const inside = seated.map((entry, index) => ({ entry, at: seats[index] })).sort((a, b) => a.at[1] - b.at[1]);
    return (
        <svg viewBox="0 0 400 236" preserveAspectRatio="xMidYMax slice" className={`castle camp block ${className}`} role="group" aria-label="Táborák družiny" style={{ '--glow': '#f0a040' }}>
            <g className={light.air}>
                <SkyBack light={light} />
                {peaks && <g transform="translate(-60 -26) scale(1.3 1.24)"><Ground art={MOUNTAINS} fill={color.crag} cut={color.cragCut} /></g>}
                <Ground art={HILLS} fill={color.hill} cut={color.hillCut} />
                {water && <><path d={WATER} fill={color.water} /><g className="ripple"><path d={WAVES} fill={color.foam} /></g></>}
                {ruin && <g transform="translate(16 62) scale(1.06)" style={color.rows.keep}><Carving art={RUIN} edge={2} /></g>}
                <g style={color.rows.yard}>{[...trees].sort((a, b) => a[1] - b[1]).map(([x, y, scale, kind], index) => <g key={index} transform={place([x - 24 * scale, y, scale])}><Carving art={TREES[kind]} edge={1.6} /></g>)}</g>
                <Ground art={CAMP_GROUND} fill={color.near} cut={color.nearCut} />
                <g transform="translate(145 100)" style={color.rows.front}>
                    <Carving art={TENT} edge={2.4} />
                    {narrator && <g transform="translate(40 -23)"><title>{`Vypravěč: ${narrator}`}</title><g className="raven"><Carving art={RAVEN} edge={2} /></g></g>}
                </g>
                <g className="warmth" fill="#f0a040"><path d={GLOW[0]} opacity={light.dark ? 0.2 : 0.1} /><path d={GLOW[1]} opacity={light.dark ? 0.32 : 0.2} /></g>
                <g style={{ '--ink': '#17110b', '--cut': '#b9a98a' }}>
                    <path d={HEARTH} fill="var(--ink)" /><path d={HEARTH_CUTS} fill="var(--cut)" />
                    <path d={LOGS} fill="#2b190b" /><path d={LOG_CUTS} fill="#a9743c" />
                    {FLAMES.map(({ outer, inner }, index) => <g key={index} className="tongue"><path d={outer} fill="#cf5320" stroke="#17110b" strokeWidth="1.6" strokeLinejoin="round" /><path d={inner} fill="#f4bb4e" /></g>)}
                </g>
                <Smoke x={200} y={146} fill={color.smoke} />
                {inside.map(({ entry, at }) => <Seat key={entry.doc} entry={entry} at={at} onOpen={onOpen} />)}
                <g style={{ pointerEvents: 'none' }}><SkyFront light={light} /></g>
            </g>
        </svg>
    );
};

export default memo(CampScene);
