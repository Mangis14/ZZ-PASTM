/* Znak boha ako odtlačok: obrázok je maska, farbu dáva okolitý text. */
import React from 'react';
import { godByName } from '../data/gods.js';

const GodSign = ({ god, size = 40, className = '' }) => {
    const entry = godByName(god);
    if (!entry) return null;
    const mask = `url("${entry.sign}") center / contain no-repeat`;
    return <span aria-hidden="true" className={`inline-block shrink-0 bg-current ${className}`} style={{ width: size, height: size, WebkitMask: mask, mask }} />;
};

export default GodSign;
