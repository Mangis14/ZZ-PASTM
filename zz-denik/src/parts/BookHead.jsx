/* Hlavička knihy: späť na polici, názov a to najdôležitejšie vpravo. */
import React from 'react';
import { navigate } from '../state/ui.js';
import { tap } from '../native/haptics.js';
import { ArrowLeft } from '../ui/icons.jsx';

const BookHead = ({ title, children }) => (
    <div className="flex min-h-[54px] items-center gap-1">
        <button type="button" aria-label="Zpět ke knihám" onClick={() => { tap(); navigate('books'); }} className="press -ml-2.5 flex h-12 w-11 shrink-0 items-center justify-center text-fl-primary"><ArrowLeft size={24} /></button>
        <h1 className="min-w-0 flex-1 truncate font-display text-[33px] font-semibold leading-none">{title}</h1>
        {children}
    </div>
);

export default BookHead;
