/* Obraz tvrze: rastie s každou stavbou, svieti podľa čtvrtdňa a počasia.
   Na stavbu sa dá ťuknúť. */
import React, { memo, useEffect, useMemo } from 'react';
import { BUILDING_BY_ID } from '../data/stronghold.js';
import { BUILDING_ART, SITE_ART } from '../art/buildings.js';
import {
    BRIDGE, CRAG, GUARD, GUARD_PLACES, HILLS, MEADOW, MOAT, OWN_PLACES, PATH, PLACES, RIPPLES, SCAFFOLD, TREE_BLOCKS, TREE_PLACES, TREES, WALL, WALL_BROKEN, YARD
} from '../art/landscape.js';
import { Carving } from './BuildingSign.jsx';
import { Ground, SkyBack, SkyFront, Smoke, place, useLight } from './SceneSky.jsx';

const ROWS = ['far', 'keep', 'yard', 'wall', 'front'];

/* Ktoré stavby sa už raz ukázali vyrastať. */
const shown = new Set();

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

const CastleScene = ({ hold, day, quarter, season, weather, still = false, ready = true, onOpen, className = '' }) => {
    const light = useLight(season, quarter, weather);
    const { dark, color } = light;
    const built = hold?.built || {};
    const works = hold?.works || [];
    const stands = (id) => built[id]?.count > 0;
    const busy = (id) => works.find(work => work.building === id);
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
            <g className={light.air}>
                <SkyBack light={light} />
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
                    <SkyFront light={light} />
                </g>
            </g>
        </svg>
    );
};

export default memo(CastleScene);
