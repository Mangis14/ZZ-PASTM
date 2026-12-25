/* Obloha a svetlo veľkých drevorezov (tvrz, táborák družiny): farby podľa
   čtvrtdňa a ročného obdobia, slnko, mesiac, mraky, dážď a sneh.
   Obraz má pole široké 400. */
import React, { useMemo } from 'react';
import { MOUNTAINS } from '../art/landscape.js';
import { isDark } from '../rules/journey.js';
import '../styles/castle.css';
import { MoonFace, SunFace } from './SkyFaces.jsx';

/* `tint` = farba svetla, ktorou sa prefarbí všetko na zemi. */
const TONE = {
    morning: { sky: '#e9c99b', low: '#dd9b60', far: '#a97f5f', farCut: '#c79a72', tint: ['#b25c28', 0.16], light: [58, 60] },
    day: { sky: '#cdd4c1', low: '#e8dfc2', far: '#93a08d', farCut: '#b4bda6', tint: ['#ffffff', 0], light: [334, 34] },
    evening: { sky: '#7a4a55', low: '#d8763f', far: '#6f3f42', farCut: '#96574c', tint: ['#4a1826', 0.4], light: [340, 62] },
    night: { sky: '#121829', low: '#2b3853', far: '#1a2236', farCut: '#2d3954', tint: ['#0c1228', 0.62], light: [334, 38] }
};
const channels = (hex) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const mix = (hex, [tint, amount]) => {
    const other = channels(tint);
    return `rgb(${channels(hex).map((value, index) => Math.round(value + (other[index] - value) * amount)).join(' ')})`;
};
const GROUND = {
    spring: { hill: '#97a05a', hillCut: '#b9bf7d', near: '#808e47', nearCut: '#a3ae68' },
    summer: { hill: '#949345', hillCut: '#b9b566', near: '#7b8239', nearCut: '#9fa456' },
    autumn: { hill: '#b5823a', hillCut: '#d3a660', near: '#9c6c2d', nearCut: '#c08f4b' },
    winter: { hill: '#cfcfc6', hillCut: '#f0eee6', near: '#e3e1d7', nearCut: '#fbf9f2' }
};
/* Čo je ďalej, je svetlejšie – ako v starej grafike. Obrys má farbu zeme. */
const INK = { far: ['#4d4132', '#cbbd98'], keep: ['#2a2017', '#e2d5b4'], yard: ['#221911', '#e8dcbc'], front: ['#17110b', '#efe5ca'] };
const paint = (tone, season) => {
    const ground = GROUND[season] || GROUND.summer;
    const tinted = Object.fromEntries(Object.entries({ ...ground, crag: '#7d705a', cragCut: '#a5967a', path: '#c9b288', water: '#4c6f78', foam: '#b9cdca', smoke: '#efe5ca' }).map(([id, hex]) => [id, mix(hex, tone.tint)]));
    const edge = { far: ground.hillCut, keep: '#b3a585', yard: ground.nearCut, front: ground.nearCut };
    return { ...tinted, rows: Object.fromEntries(Object.entries(INK).map(([id, [ink, cut]]) => [id, { '--ink': mix(ink, tone.tint), '--cut': mix(cut, tone.tint), '--edge': mix(edge[id], tone.tint) }])) };
};
const STARS = [[30, 24], [64, 14], [96, 36], [132, 18], [168, 40], [204, 12], [246, 30], [280, 16], [376, 58], [48, 46], [222, 48], [150, 58]];
const DROPS = Array.from({ length: 80 }, (_, index) => [Math.round(((index * 0.7549) % 1) * 430), Math.round(((index * 0.5698) % 1) * 310)]);
const CLOUD = 'M14 52C4 50 0 43 2 35 4 28 11 25 17 26 18 13 28 5 40 6 50 7 57 13 60 22 70 17 82 21 85 31 95 30 102 36 101 44 100 50 95 53 88 53Z';
const PUFF = 'M-3 1.6-3.4-1-1.4-3 1-3.4 3.2-1.6 3-.2 1.6 2.4-1 3Z';

/* Všetko, čo obraz potrebuje vedieť o svetle a počasí. */
export const useLight = (season, quarter, weather) => {
    const dark = isDark(season, quarter);
    const tone = TONE[dark ? 'night' : quarter === 0 ? 'morning' : quarter === 2 ? 'evening' : 'day'];
    const color = useMemo(() => paint(tone, season), [tone, season]);
    const sky = String(weather?.sky || '').toLocaleLowerCase('cs');
    const wet = /déš|průtrž/.test(sky);
    return {
        dark, tone, color, sky, wet, snowing: wet && weather.grade <= 2, cloudy: wet || sky === 'zataženo',
        air: ['Vichřice', 'Bouře'].includes(weather?.wind) ? 'is-windy' : weather?.wind === 'Bezvětří' ? 'is-calm' : undefined
    };
};

/* Umiestni kresbu z poľa 48 × 44 tak, aby stála na zemi v bode [x, y]. */
export const place = ([x, y, scale], height = 44) => `translate(${x} ${Math.round((y - height * scale) * 10) / 10}) scale(${scale})`;

export const Ground = ({ art, fill, cut }) => <><path d={art.shape} fill={fill} /><path d={art.cut} fill={cut} /></>;
export const Smoke = ({ x, y, fill }) => <g transform={`translate(${x} ${y})`} fill={fill}>{[0, 1, 2].map(index => <g key={index} className="puff"><path d={PUFF} /></g>)}</g>;

/* Za všetkým: obloha, hviezdy, slnko alebo mesiac, hory a mraky. */
export const SkyBack = ({ light: { dark, tone, sky, wet, cloudy } }) => (
    <>
        <rect width="400" height="262" fill={tone.low} />
        <path d="M0 0H400V74C352 66 330 82 286 76 240 70 214 86 166 78 120 71 92 84 48 77 28 74 14 78 0 80Z" fill={tone.sky} />
        {dark && !cloudy && <g fill="#e9e4d2">{STARS.map(([x, y], index) => <path key={index} className={index % 3 === 0 ? 'star' : undefined} d={`M${x} ${y - 3}l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z`} />)}</g>}
        {!cloudy && <g transform={`translate(${tone.light[0]} ${tone.light[1]}) scale(${dark ? 0.82 : 0.9})`}>{dark ? <MoonFace /> : <SunFace />}</g>}
        <Ground art={MOUNTAINS} fill={tone.far} cut={tone.farCut} />
        {(cloudy || sky === 'polojasno') && <g className="cloud" fill={dark ? '#3b465f' : wet ? '#8b8574' : '#f1e8d0'}><path d={CLOUD} transform="translate(20 4) scale(.9)" /><path d={CLOUD} transform="translate(150 26) scale(.62)" />{cloudy && <path d={CLOUD} transform="translate(-120 20) scale(1.1)" />}</g>}
    </>
);

/* Pred všetkým: dážď alebo sneh. */
export const SkyFront = ({ light: { dark, wet, snowing } }) => (
    <>
        {wet && !snowing && <g className="rain" fill={dark ? '#8fb1e3' : '#44597c'} opacity="0.7">{DROPS.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 42}l1.4.4-3.4 13-1.2-.4Z`} />)}</g>}
        {snowing && <g className="snow" fill="#fbf9f2">{DROPS.map(([x, y], index) => <circle key={`${x}-${y}`} cx={x} cy={y - 60} r={index % 3 ? 1.3 : 2} />)}</g>}
    </>
);
