/* Hierarchia pravidiel: domáce pravidlá → talenty skupiny → Příručka hráče.
   Každý modifikátor, tabuľka aj karta pravidla nesie svoj zdroj, aby hráč
   videl, prečo appka počíta tak, ako počíta. */
export const SOURCE = {
    homebrew: 'homebrew',
    talent: 'talent',
    handbook: 'handbook',
    gear: 'gear',
    manual: 'manual'
};

export const SOURCE_META = {
    homebrew: { id: 'homebrew', priority: 3, label: 'Domácí pravidlo', short: 'Domácí' },
    talent: { id: 'talent', priority: 2, label: 'Náš talent', short: 'Talent' },
    handbook: { id: 'handbook', priority: 1, label: 'Příručka hráče', short: 'Příručka' },
    gear: { id: 'gear', priority: 1, label: 'Vybavení', short: 'Výbava' },
    manual: { id: 'manual', priority: 0, label: 'Ručně', short: 'Ručně' }
};

/* Z viacerých výkladov toho istého pravidla vyberie ten s najvyššou prednosťou. */
export const resolveRule = (candidates = []) => (
    candidates
        .filter(Boolean)
        .reduce((best, rule) => (
            !best || (SOURCE_META[rule.source]?.priority ?? 0) > (SOURCE_META[best.source]?.priority ?? 0) ? rule : best
        ), null)
);
