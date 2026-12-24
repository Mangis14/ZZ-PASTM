/* Katalóg vecí, kúziel a talentov príde chvíľu po štarte; dovtedy sa kotúľa kocka. */
import React from 'react';
import { useCatalog } from '../context/CatalogContext.jsx';
import FlatDie from '../ui/FlatDie.jsx';
import { Button } from '../ui/kit.jsx';

const DICE = [{ kind: 'base', sides: 6 }, { kind: 'skill', sides: 6 }, { kind: 'gear', sides: 6 }];

export const CatalogLoading = ({ className = 'py-16' }) => {
    const { error } = useCatalog();
    if (error) {
        return (
            <div className={`flex flex-col items-center gap-3 text-center ${className}`} role="alert">
                <p className="max-w-xs text-[16px] leading-snug">Knihu se nepodařilo otevřít. Zkus deník načíst znovu.</p>
                <Button kind="paper" onClick={() => window.location.reload()}>Načíst znovu</Button>
            </div>
        );
    }
    return (
        <div className={`flex justify-center gap-2 opacity-70 ${className}`} role="status" aria-label="Otevírám knihu">
            {DICE.map((die, index) => <FlatDie key={die.kind} die={die} size={34} rolling delay={index * 110} className="[animation-iteration-count:infinite]" />)}
        </div>
    );
};

export default CatalogLoading;
