/* Obraz tvrze: rastie s každou stavbou, svieti podľa čtvrtdňa a počasia.
   Na stavbu sa dá ťuknúť. */
import React, { memo, useEffect, useMemo } from 'react';
import { BUILDING_BY_ID } from '../data/stronghold.js';
import { isDark } from '../rules/journey.js';
import { BUILDING_ART, SITE_ART } from '../art/buildings.js';
import {
    BRIDGE, CRAG, GUARD, GUARD_PLACES, HILLS, MEADOW, MOAT, MOUNTAINS, OWN_PLACES, PATH, PLACES, RIPPLES, SCAFFOLD, TREE_BLOCKS, TREE_PLACES, TREES, WALL, WALL_BROKEN, YARD
} from '../art/landscape.js';
import '../styles/castle.css';
import { Carving } from './BuildingSign.jsx';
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
const ROWS = ['far', 'keep', 'yard', 'wall', 'front'];
const STARS = [[30, 24], [64, 14], [96, 36], [132, 18], [168, 40], [204, 12], [246, 30], [280, 16], [376, 58], [48, 46], [222, 48], [150, 58]];
const DROPS = Array.from({ length: 80 }, (_, index) => [Math.round(((index * 0.7549) % 1) * 430), Math.round(((index * 0.5698) % 1) * 310)]);
const CLOUD = 'M14 52C4 50 0 43 2 35 4 28 11 25 17 26 18 13 28 5 40 6 50 7 57 13 60 22 70 17 82 21 85 31 95 30 102 36 101 44 100 50 95 53 88 53Z';
const PUFF = 'M-3 1.6-3.4-1-1.4-3 1-3.4 3.2-1.6 3-.2 1.6 2.4-1 3Z';

const place = ([x, y, scale], height = 44) => `translate(${x} ${Math.round((y - height * scale) * 10) / 10}) scale(${scale})`;

/* Ktoré stavby sa už raz ukázali vyrastať. */
const shown = new Set();

const Smoke = ({ x, y, fill }) => <g transform={`translate(${x} ${y})`} fill={fill}>{[0, 1, 2].map(index => <g key={index} className="puff"><path d={PUFF} /></g>)}</g>;

const Placed = ({ id, at, art, label, fresh, onOpen }) => (
    <g transform={place(at)} role="button" tabIndex={0} aria-label={label} onClick={() => onOpen(id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(id); } }}>
        <rect className="hit" x="0" y="0" width="48" height="45" fill="transparent" />
        <g clipPath={fresh ? 'url(#castle-stand)' : undefined}>
            <g className={fresh ? 'rise' : undefined}>
                <Carving art={art} edge={2} />
                {art.spin && <g className="spin"><Carving art={art.spin} edge={2.4} /></g>}
            </g>
        </g>
        {fresh && <g className="dust" fill="var(--cut)"><path d="M2 44 6 36 13 38 18 33 25 36 32 32 37 38 43 36 47 44Z" /></g>}
    </g>
);

/* Rozostavané: spodok domu, zvyšok drží lešenie. */
const Rising = ({ id, at, art, share, label, onOpen }) => {
    const top = 44 - 40 * Math.max(0.12, share);
    return (
        <g transform={place(at)} role="button" tabIndex={0} aria-label={label} onClick={() => onOpen(id)}>
            <rect className="hit" x="0" y="0" width="48" height="45" fill="transparent" />
            <clipPath id={`rising-${id}`}><rect x="-8" y={top} width="64" height={45 - top} /></clipPath>
            <g clipPath={`url(#rising-${id})`}><Carving art={art} edge={2} /></g>
            <Carving art={SCAFFOLD} edge={1.6} />
        </g>
    );
};

const Ground = ({ art, fill, cut }) => <><path d={art.shape} fill={fill} /><path d={art.cut} fill={cut} /></>;

const CastleScene = ({ hold, day, quarter, season, weather, still = false, ready = true, onOpen, className = '' }) => {
    const dark = isDark(season, quarter);
    const tone = TONE[dark ? 'night' : quarter === 0 ? 'morning' : quarter === 2 ? 'evening' : 'day'];
    const color = useMemo(() => paint(tone, season), [tone, season]);
    const built = hold?.built || {};
    const works = hold?.works || [];
    const stands = (id) => built[id]?.count > 0;
    const busy = (id) => works.find(work => work.building === id);
    const sky = String(weather?.sky || '').toLocaleLowerCase('cs');
    const wet = /déš|průtrž/.test(sky);
    const snowing = wet && weather.grade <= 2;
    const cloudy = wet || sky === 'zataženo';
    const windy = ['Vichřice', 'Bouře'].includes(weather?.wind);
    const site = SITE_ART[hold?.site] || SITE_ART.ruin;
    const damage = Number(built.ramparts?.damage) || 0;

    const fresh = useMemo(() => new Set(Object.entries(built).filter(([id, item]) => item.on && day - item.on <= 1 && !shown.has(`${id}-${item.on}-${item.count}`)).map(([id]) => id)), [built, day]);
    useEffect(() => { Object.entries(built).forEach(([id, item]) => { if (item.on) shown.add(`${id}-${item.on}-${item.count}`); }); }, [built]);

    const smokes = [];
    const row = (name) => Object.entries(PLACES[name]).map(([id, at]) => {
        const art = BUILDING_ART[id];
        const { name: label } = BUILDING_BY_ID[id];
        const work = busy(id);
        if (!stands(id)) return work ? <Rising key={id} id={id} at={at} art={art} share={(day - work.startedOn) / Math.max(1, work.doneOn - work.startedOn)} label={`${label}, staví se`} onOpen={onOpen} /> : null;
        if (id === 'bakery') smokes.push([at[0] + 16 * at[2], at[1] - 41 * at[2]]);
        if (id === 'forge') smokes.push([at[0] + 35.5 * at[2], at[1] - 45 * at[2]]);
        if (id === 'inn') smokes.push([at[0] + 32.6 * at[2], at[1] - 45 * at[2]]);
        return <Placed key={id} id={id} at={at} art={art} label={label} fresh={fresh.has(id)} onOpen={onOpen} />;
    });
    const trees = (name) => TREE_PLACES[name].map(([x, y, scale, kind], index) => {
        const blocker = TREE_BLOCKS[name][index];
        return stands(blocker) || busy(blocker) ? null : <g key={index} transform={place([x, y, scale])}><Carving art={TREES[kind]} edge={1.6} /></g>;
    });
    const rows = Object.fromEntries(ROWS.map(name => [name, row(name)]));
    const own = (hold?.custom || []).slice(0, OWN_PLACES.length);
    const guards = Math.min(GUARD_PLACES.length, Math.ceil((hold?.hired?.guard || 0) / 5));
    if (ready && stands('fireplace')) smokes.push([140 + site.smoke[0], 54 + site.smoke[1]]);

    return (
        <svg viewBox="0 0 400 262" preserveAspectRatio="xMidYMax slice" className={`castle block ${still ? 'is-still' : ''} ${className}`} role="group" aria-label={`Obraz tvrze ${hold?.name || ''}`} style={{ '--glow': '#f0a040' }}>
            <defs><clipPath id="castle-stand"><rect x="-10" y="-30" width="68" height="74.6" /></clipPath></defs>
            <g className={windy ? 'is-windy' : weather?.wind === 'Bezvětří' ? 'is-calm' : undefined}>
                <rect width="400" height="262" fill={tone.low} />
                <path d="M0 0H400V74C352 66 330 82 286 76 240 70 214 86 166 78 120 71 92 84 48 77 28 74 14 78 0 80Z" fill={tone.sky} />
                {dark && !cloudy && <g fill="#e9e4d2">{STARS.map(([x, y], index) => <path key={index} className={index % 3 === 0 ? 'star' : undefined} d={`M${x} ${y - 3}l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z`} />)}</g>}
                {!cloudy && <g transform={`translate(${tone.light[0]} ${tone.light[1]}) scale(${dark ? 0.82 : 0.9})`}>{dark ? <MoonFace /> : <SunFace />}</g>}
                <Ground art={MOUNTAINS} fill={tone.far} cut={tone.farCut} />
                {(cloudy || sky === 'polojasno') && <g className="cloud" fill={dark ? '#3b465f' : wet ? '#8b8574' : '#f1e8d0'}><path d={CLOUD} transform="translate(20 4) scale(.9)" /><path d={CLOUD} transform="translate(150 26) scale(.62)" />{cloudy && <path d={CLOUD} transform="translate(-120 20) scale(1.1)" />}</g>}
                <Ground art={HILLS} fill={color.hill} cut={color.hillCut} />
                <g style={color.rows.far}>{rows.far}</g>
                <Ground art={CRAG} fill={color.crag} cut={color.cragCut} />
                <g style={color.rows.keep}>
                    {trees('keep')}
                    {own.map((item, index) => <Placed key={item.id} id={item.id} at={OWN_PLACES[index]} art={BUILDING_ART.own} label={item.name} onOpen={onOpen} />)}
                    {rows.keep}
                    {hold && (
                        <g transform="translate(140 54)" role="button" tabIndex={0} aria-label={hold.name} onClick={() => onOpen('site')}>
                            {ready ? <Carving art={site} edge={2.4} /> : (
                                <>
                                    <clipPath id="site-rising"><rect x="-10" y={96 - 90 * Math.max(0.12, (day - hold.founded) / Math.max(1, hold.readyOn - hold.founded))} width="140" height="100" /></clipPath>
                                    <g clipPath="url(#site-rising)"><Carving art={site} edge={2.4} /></g>
                                    <g transform="translate(6 0) scale(2.25 2.18)"><Carving art={SCAFFOLD} edge={1} /></g>
                                </>
                            )}
                        </g>
                    )}
                </g>
                <Ground art={YARD} fill={color.near} cut={color.nearCut} />
                <path d={PATH} fill={color.path} />
                <g style={color.rows.yard}>{trees('yard')}{rows.yard}</g>
                <g style={color.rows.front}>
                    {stands('ramparts') && <g className={fresh.has('ramparts') ? 'rise' : undefined} role="button" tabIndex={0} aria-label="Hradby" onClick={() => onOpen('ramparts')}><Carving art={damage > 1 ? WALL_BROKEN : WALL} edge={2} /></g>}
                    {Array.from({ length: guards }, (_, index) => <g key={index} transform={`translate(${GUARD_PLACES[index][0]} ${GUARD_PLACES[index][1] + (stands('ramparts') ? 0 : 18)}) scale(.82)`}><Carving art={GUARD} edge={1.6} /></g>)}
                    {rows.wall}
                </g>
                <Ground art={MEADOW} fill={color.near} cut={color.nearCut} />
                <path d="M186 222 214 222 232 262 168 262Z" fill={color.path} />
                {stands('moat') && (
                    <g role="button" tabIndex={0} aria-label="Vodní příkop" onClick={() => onOpen('moat')} style={color.rows.front}>
                        <path d={MOAT} fill={color.water} stroke="var(--ink)" strokeWidth="1.4" />
                        <g className="ripple"><path d={RIPPLES} fill={color.foam} /></g>
                        <Carving art={BRIDGE} />
                    </g>
                )}
                <g style={color.rows.front}>{trees('front')}{rows.front}</g>
                <g style={{ pointerEvents: 'none' }}>
                    {smokes.map(([x, y]) => <Smoke key={`${x}-${y}`} x={x} y={y} fill={color.smoke} />)}
                    {stands('dovecote') && !dark && <g className="dove"><path transform="translate(96 124) scale(.36)" d="M2 16 14 8 24 12 38 0 34 16 24 24 12 22Z" fill="#f6efdc" stroke="#17110b" strokeWidth="2" /></g>}
                    {wet && !snowing && <g className="rain" fill={dark ? '#8fb1e3' : '#44597c'} opacity="0.7">{DROPS.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 42}l1.4.4-3.4 13-1.2-.4Z`} />)}</g>}
                    {snowing && <g className="snow" fill="#fbf9f2">{DROPS.map(([x, y], index) => <circle key={`${x}-${y}`} cx={x} cy={y - 60} r={index % 3 ? 1.3 : 2} />)}</g>}
                </g>
            </g>
        </svg>
    );
};

export default memo(CastleScene);
