/* Plochá kocka ako drevorez – v rozpisoch, tlačidlách a tam, kde nie je WebGL. */
import React, { memo } from 'react';
import { successesOnDie } from '../rules/dice.js';
import { SKULL, SWORDS } from './glyphs.js';

export const DIE_TONE = {
    base: { fill: '#e6d8b4', edge: '#7c6c48', ink: '#221a11' },
    skill: { fill: '#a32c1b', edge: '#5c1309', ink: '#f7ead0' },
    gear: { fill: '#2b2620', edge: '#8a7a5e', ink: '#efe3c6' },
    negative: { fill: '#8a7f6b', edge: '#4c4434', ink: '#7a1208' },
    number: { fill: '#e6d8b4', edge: '#7c6c48', ink: '#221a11' },
    8: { fill: '#40611f', edge: '#1f3209', ink: '#f4ebcf' },
    10: { fill: '#2a4f86', edge: '#142846', ink: '#f1ead7' },
    12: { fill: '#b8621b', edge: '#5f2f07', ink: '#2a1606' }
};
export const toneOf = (kind, sides = 6) => (kind === 'artifact' ? DIE_TONE[sides] || DIE_TONE.skill : DIE_TONE[kind] || DIE_TONE.base);

const SHAPES = {
    6: 'M7 5 34 4 36 7 36 33 33 36 6 36 4 33 4 7Z',
    8: 'M20 2 37 19 38 21 21 38 19 38 2 21 2 19Z',
    10: 'M20 2 37 15 38 19 22 38 18 38 2 19 3 15Z',
    12: 'M20 2 37 14 38 17 31 36 28 38 12 38 9 36 2 17 3 14Z'
};

const FlatDie = ({ die, size = 44, state, rolling = false, delay = 0, className = '' }) => {
    const tone = toneOf(die.kind, die.sides);
    const hits = die.value && die.kind !== 'number' ? successesOnDie(die.kind, die.value) : 0;
    const skull = die.value === 1 && (die.kind === 'base' || die.kind === 'gear');
    const blank = !die.value;
    return (
        <svg
            viewBox="0 0 40 40"
            width={size}
            height={size}
            aria-hidden="true"
            className={`${rolling ? 'flat-die-roll' : ''} ${state === 'idle' ? 'opacity-45' : ''} transition-opacity ${className}`}
            style={rolling ? { animationDelay: `${delay}ms` } : undefined}
        >
            <path d={SHAPES[die.sides] || SHAPES[6]} fill={tone.fill} stroke={state === 'success' ? '#ffc05a' : state === 'bane' ? '#ff5a3c' : tone.edge} strokeWidth={state === 'success' || state === 'bane' ? 2.6 : 1.4} strokeLinejoin="round" />
            {hits > 0 ? (
                <g transform="translate(9 9) scale(0.9167)" fill={tone.ink} fillRule="evenodd"><path d={SWORDS} /></g>
            ) : skull ? (
                <g transform="translate(9 9) scale(0.9167)" fill={tone.ink} fillRule="evenodd"><path d={SKULL} /></g>
            ) : !blank && (
                <text x="20" y="27.5" textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="700" fontSize="22" fill={tone.ink}>{die.value}</text>
            )}
            {hits > 1 && <text x="33" y="37" textAnchor="middle" fontFamily="Alegreya Sans, sans-serif" fontWeight="800" fontSize="12" fill="#ffc05a">{hits}×</text>}
        </svg>
    );
};

export default memo(FlatDie);

/* Prázdna kocka daného druhu do rozpisu hŕstky. */
export const DieChip = ({ kind, sides = 6, size = 18, className = '' }) => {
    const tone = toneOf(kind, sides);
    return (
        <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className={className}>
            <path d={SHAPES[sides] || SHAPES[6]} fill={tone.fill} stroke={tone.edge} strokeWidth="3" strokeLinejoin="round" />
        </svg>
    );
};
