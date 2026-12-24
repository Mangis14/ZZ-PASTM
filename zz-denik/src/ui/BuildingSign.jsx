/* Drevorez jednej stavby. Farbu tlače berie z textu, papier z plochy pod ním. */
import React, { memo } from 'react';
import { BUILDING_ART, SITE_ART } from '../art/buildings.js';

/* Vrstvy kresby v poradí tlače; `edge` oddelí stavbu od toho, čo je za ňou. */
export const Carving = ({ art, edge = 0 }) => (
    <>
        {edge > 0 && <path d={art.shape} fill="var(--edge, var(--cut))" stroke="var(--edge, var(--cut))" strokeWidth={edge} strokeLinejoin="round" />}
        <path d={art.shape} fill="var(--ink)" />
        {art.cut && <path d={art.cut} fill="var(--cut)" />}
        {art.halo && <path d={art.halo} fill="var(--ink)" stroke="var(--edge, var(--cut))" strokeWidth="2.6" strokeLinejoin="round" style={{ paintOrder: 'stroke' }} />}
        {art.light && art.lead !== false && <path className="glow" d={art.light} fill="var(--glow)" />}
        {art.mark && <path d={art.mark} fill="var(--ink)" />}
        {art.bars && <path d={art.bars} fill="var(--cut)" />}
        {art.ink && <path d={art.ink} fill="var(--ink)" />}
        {art.light && art.lead === false && <path className="glow" d={art.light} fill="var(--glow)" />}
    </>
);

const BuildingSign = ({ id, site = false, size = 48, className = '', cut = 'var(--fl-card)' }) => {
    const art = site ? SITE_ART[id] || SITE_ART.ruin : BUILDING_ART[id] || BUILDING_ART.own;
    return (
        <svg viewBox={site ? '0 0 120 97' : '0 0 48 45'} width={size} height={site ? size * (97 / 120) : size * (45 / 48)} className={className} aria-hidden="true" style={{ '--ink': 'currentColor', '--cut': cut, '--glow': '#e08a2c', overflow: 'visible' }}>
            <Carving art={art} />
            {art.spin && <Carving art={art.spin} edge={1.6} />}
        </svg>
    );
};

export default memo(BuildingSign);
