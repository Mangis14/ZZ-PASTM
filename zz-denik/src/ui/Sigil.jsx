/* Erb postavy: iniciála vyrezaná do štítu, farba podľa povolania. */
import React from 'react';
import { Bow, Coins, Crown, Hammer, Horn, Horse, Leaf, Stab, Sword, Swords, Unlock, Wand2 } from './icons.jsx';

export const PROFESSION_ICON = {
    Válečník: Sword, Šampion: Swords, Řemeslník: Hammer, Zloděj: Stab, Lovec: Bow, Lupič: Unlock,
    Jezdec: Horse, Druid: Leaf, Kouzelník: Wand2, Švihák: Crown, Bard: Horn, Kupec: Coins
};
export const PROFESSION_TONE = {
    Bard: '#7a5a0e', Bojovník: '#8f2416', Válečník: '#8f2416', Druid: '#3f5a1c', Jezdec: '#37598c', Kouzelník: '#54397f', Kupec: '#96680f',
    Lovec: '#48601f', Lupič: '#3b4656', Řemeslník: '#7a3d14', Šampion: '#7f2014', Šampión: '#7f2014', Švihák: '#2b4a7a', Zloděj: '#3a3548'
};

const Sigil = ({ char, size = 42, className = '' }) => {
    const letter = (char?.name || '?').trim().charAt(0).toLocaleUpperCase('cs') || '?';
    return (
        <svg viewBox="0 0 48 52" width={size} height={size * (52 / 48)} className={className} aria-hidden="true">
            <path d="M3 3.5 24 1.5 45.5 3 45 27 40 38 24.5 50.5 8.5 39 3.5 28Z" fill="#eadfc4" />
            <path d="M6.2 6.4 24 4.8 42.4 6.1 42 26.3 37.6 35.8 24.4 46.6 11 36.7 6.6 27.2Z" fill={PROFESSION_TONE[char?.profession] || '#4d4029'} />
            <path d="M8.5 9.5 39.8 8.6 39.7 10 8.6 10.9ZM8.8 13 20 12.6 8.9 13.9Z" fill="#fff" opacity="0.16" />
            <text x="24.2" y="34" textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="700" fontSize="31" fill="#f7ead0">{letter}</text>
        </svg>
    );
};

export default Sigil;
