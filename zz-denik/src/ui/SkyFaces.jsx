/* Slnko a mesiac s tvárou, ako na starých kalendároch. Stred je v bode 0, 0. */
import React from 'react';

const RAYS = Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2;
    const long = index % 2 ? 25 : 28.5;
    const side = 0.13;
    return `M${Math.cos(angle - side) * 18} ${Math.sin(angle - side) * 18}L${Math.cos(angle) * long} ${Math.sin(angle) * long}L${Math.cos(angle + side) * 18} ${Math.sin(angle + side) * 18}Z`;
}).join('');

export const SunFace = () => (
    <>
        <circle r="16" fill="#e7a83f" stroke="#17110b" strokeWidth="2" />
        <path d={RAYS} fill="#e7a83f" stroke="#17110b" strokeWidth="1.2" />
        <path d="M-6 -3A2.2 2.2 0 1 1 -5.9 -3ZM8 -3A2.2 2.2 0 1 1 8.1 -3ZM-6 4C-3 8.6 4 8.6 7 4 4 10.6 -3 10.6 -6 4Z" fill="#17110b" />
    </>
);
export const MoonFace = () => (
    <>
        <path d="M5 -22C-9 -22 -20 -12 -20 1 -20 13 -10 22 3 22 10 22 15 19.6 19 15.6 8 17 -3 9 -3 -3 -3 -11 0 -17.6 5 -22Z" fill="#dfe3ea" stroke="#0b0906" strokeWidth="1.8" />
        <path d="M-11 -2A1.8 1.8 0 1 1 -10.9 -2ZM-9 9C-6 9 -4 11 -3 13 -6 12.6 -8 11.6 -9 9Z" fill="#17110b" />
        <path d="M13 -10 14.6 -5.6 19 -4 14.6 -2.4 13 2 11.4 -2.4 7 -4 11.4 -5.6Z" fill="#f3efd8" />
    </>
);
