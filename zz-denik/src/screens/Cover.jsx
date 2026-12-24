/* Obálka: prvé otvorenie, keď v denníku ešte nikto nie je. */
import React from 'react';
import { navigate, openLayer } from '../state/ui.js';
import { createBlank } from '../layers/CharactersSheet.jsx';
import { EMBLEM } from '../ui/emblem.js';
import { Button } from '../ui/kit.jsx';
import { PenLine, Upload, Users } from '../ui/icons.jsx';

const Cover = () => (
    <>
        <div className="cover-mist" aria-hidden="true" />
        <div className="dark fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-[#14110c] px-6 pb-[calc(var(--safe-bottom)+22px)] pt-[calc(var(--safe-top)+26px)] text-[#f1e6cd]">
            <div className="my-auto flex w-full max-w-sm flex-col items-center py-6">
                <svg viewBox="0 0 100 100" className="h-[min(46vw,210px)] w-[min(46vw,210px)]" aria-hidden="true">
                    {EMBLEM.map(([layer, path], index) => <path key={index} d={path} className="cover-cut" style={{ animationDelay: `${120 + index * 70}ms` }} fill={layer === 'ink' ? '#e9dcbe' : '#14110c'} fillRule="evenodd" />)}
                </svg>
                <h1 className="cover-title mt-5 text-center font-display text-[52px] font-bold leading-[0.88]">Zapovězené země</h1>
                <p className="prose-book mt-4 text-center text-[18.5px] leading-snug opacity-85">Stovky let ležela mlha. Teď se zvedla a někdo tu cestu musí zapsat.</p>
            </div>
            <div className="w-full max-w-sm space-y-2.5">
                <Button kind="ember" size="lg" icon={PenLine} className="w-full" onClick={() => openLayer('wizard')}>Vytvořit postavu</Button>
                <div className="flex gap-2.5">
                    <Button kind="onDark" className="flex-1" onClick={createBlank}>Prázdný list</Button>
                    <Button kind="onDark" icon={Upload} className="flex-1" onClick={() => navigate('characters')}>Načíst zálohu</Button>
                </div>
                <Button kind="onDark" icon={Users} className="w-full" onClick={() => navigate('party')}>Hrajeme v družině</Button>
            </div>
        </div>
    </>
);

export default Cover;
