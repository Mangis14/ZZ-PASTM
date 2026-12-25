/* Oblúk dňa: slnko (v noci mesiac) putuje po štyroch čtvrtdňoch, tmavé sú
   podľa ročného obdobia vyplnené. */
import React from 'react';
import { QUARTERS } from '../rules/rest.js';
import { isDark } from '../rules/journey.js';
import { MoonFace, SunFace } from '../ui/SkyFaces.jsx';
import { cx } from '../ui/kit.jsx';

const CX = 150;
const CY = 132;
const point = (angle, radius) => [CX + Math.cos(angle) * radius, CY - Math.sin(angle) * radius];
const wedge = (index) => {
    const from = Math.PI - (index * Math.PI) / 4 - 0.022;
    const to = Math.PI - ((index + 1) * Math.PI) / 4 + 0.022;
    const [ax, ay] = point(from, 118);
    const [bx, by] = point(to, 119);
    const [cxp, cyp] = point(to, 74);
    const [dx, dy] = point(from, 75);
    return `M${ax} ${ay}A118 118 0 0 1 ${bx} ${by}L${cxp} ${cyp}A74 74 0 0 0 ${dx} ${dy}Z`;
};

const DayDial = ({ quarter, season, children }) => {
    const angle = 180 - (quarter * 45 + 22.5);
    const night = isDark(season, quarter);
    return (
        <div className="relative">
            <svg viewBox="0 0 300 140" className="block w-full" role="img" aria-label={`${QUARTERS[quarter].name}${night ? ', tma' : ', světlo'}`}>
                {QUARTERS.map((item, index) => {
                    const dark = isDark(season, index);
                    const [x, y] = point(Math.PI - ((index + 0.5) * Math.PI) / 4, 96);
                    const on = index === quarter;
                    return (
                        <g key={item.id}>
                            <path d={wedge(index)} fill={dark ? '#0b0906' : '#6b4d1a'} stroke="#e9dfc8" strokeOpacity={on ? 0.95 : 0.22} strokeWidth={on ? 2.6 : 1.4} className="transition-[stroke-opacity] duration-500" />
                            {!on && <text x={x} y={y + 5} textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="600" fontSize="16" fill="#f1e6cd" opacity="0.72" transform={`rotate(${(index - 1.5) * 26} ${x} ${y})`}>{item.name}</text>}
                        </g>
                    );
                })}
                <g style={{ transform: `rotate(${-angle}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: 'transform 1100ms cubic-bezier(0.3, 0.05, 0.15, 1)' }}>
                    <g transform={`translate(${CX + 96} ${CY})`}>
                        <g style={{ transform: `rotate(${angle}deg)`, transition: 'transform 1100ms cubic-bezier(0.3, 0.05, 0.15, 1)' }}>
                            <g className={cx('transition-opacity duration-700', night ? 'opacity-0' : 'opacity-100')}>
                                <SunFace />
                            </g>
                            <g className={cx('transition-opacity duration-700', night ? 'opacity-100' : 'opacity-0')}>
                                <MoonFace />
                            </g>
                        </g>
                    </g>
                </g>
                <path d="M6 134 80 132.6 150 134 222 132.8 294 134 294 136.4 222 135.6 150 136.8 80 135.4 6 136.6Z" fill="#e9dfc8" opacity="0.5" />
            </svg>
            <div className="absolute inset-x-0 bottom-[8%] flex justify-center">{children}</div>
        </div>
    );
};

export default DayDial;
