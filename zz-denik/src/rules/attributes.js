/* Vlastnosti a dovednosti – jediný zdroj názvov, poradia a farieb. */
export const ATTRIBUTES = [
    { id: 'strength', name: 'Síla', accusative: 'Sílu', genitive: 'Síly', skills: ['might', 'endurance', 'melee', 'crafting'] },
    { id: 'agility', name: 'Obratnost', accusative: 'Obratnost', genitive: 'Obratnosti', skills: ['stealth', 'sleightOfHand', 'move', 'marksmanship'] },
    { id: 'wits', name: 'Bystrost', accusative: 'Bystrost', genitive: 'Bystrosti', skills: ['scouting', 'lore', 'survival', 'insight'] },
    { id: 'empathy', name: 'Osobnost', accusative: 'Osobnost', genitive: 'Osobnosti', skills: ['manipulation', 'performance', 'healing', 'animalHandling'] }
];

export const ATTRIBUTE_IDS = ATTRIBUTES.map(attribute => attribute.id);
export const ATTRIBUTE_BY_ID = Object.fromEntries(ATTRIBUTES.map(attribute => [attribute.id, attribute]));

export const SKILLS = {
    might: { id: 'might', name: 'Svaly', attribute: 'strength', hint: 'Zvedat, tlačit, zápasit, vzdorovat silou' },
    endurance: { id: 'endurance', name: 'Výdrž', attribute: 'strength', hint: 'Pochodovat dál, vydržet zimu, únavu a nemoc' },
    melee: { id: 'melee', name: 'Boj zblízka', attribute: 'strength', hint: 'Útočit a odrážet zblízka' },
    crafting: { id: 'crafting', name: 'Řemesla', attribute: 'strength', hint: 'Vyrábět, opravovat, ničit předměty' },
    stealth: { id: 'stealth', name: 'Plížení', attribute: 'agility', hint: 'Zůstat neviděn, útok ze zálohy' },
    sleightOfHand: { id: 'sleightOfHand', name: 'Zlodějina', attribute: 'agility', hint: 'Krást, odemykat, triky s rukama' },
    move: { id: 'move', name: 'Mrštnost', attribute: 'agility', hint: 'Šplhat, skákat, uhýbat, utíkat' },
    marksmanship: { id: 'marksmanship', name: 'Střelba', attribute: 'agility', hint: 'Luky, kuše, praky a vrhací zbraně' },
    scouting: { id: 'scouting', name: 'Ostražitost', attribute: 'wits', hint: 'Všimnout si, hlídat, odhalit past' },
    lore: { id: 'lore', name: 'Příběhy', attribute: 'wits', hint: 'Legendy, magie, místa a tvorové' },
    survival: { id: 'survival', name: 'Přežití', attribute: 'wits', hint: 'Tábořit, hledat potravu, lovit, udávat směr' },
    insight: { id: 'insight', name: 'Empatie', attribute: 'wits', hint: 'Číst lidi, vzdorovat manipulaci' },
    manipulation: { id: 'manipulation', name: 'Manipulace', attribute: 'empathy', hint: 'Přesvědčit, lhát, vyhrožovat, smlouvat' },
    performance: { id: 'performance', name: 'Vystupování', attribute: 'empathy', hint: 'Zpěv, útěcha zlomených, bezpečné kouzlení' },
    healing: { id: 'healing', name: 'Léčení', attribute: 'empathy', hint: 'Postavit na nohy, zachránit život, ošetřit' },
    animalHandling: { id: 'animalHandling', name: 'Zvířata', attribute: 'empathy', hint: 'Ochočit, jezdit, uklidnit zvíře' }
};

export const SKILL_IDS = ATTRIBUTES.flatMap(attribute => attribute.skills);
export const attributeForSkill = (skillId) => SKILLS[skillId]?.attribute || null;

/* `broken` = čo hrozí tomu, koho stav alebo čokoľvek iné v ňom vyradí. */
export const CONDITIONS = [
    { id: 'hungry', name: 'Hladový', blocks: ['strength'], effect: 'Neobnovuješ Sílu. Každý týden −1 Síla.', broken: { strength: 'Bez jídla do týdne zemřeš.' } },
    { id: 'thirsty', name: 'Žíznivý', blocks: ['strength', 'agility', 'wits', 'empathy'], effect: 'Neobnovuješ žádnou vlastnost. Každý den −1 Síla a −1 Obratnost.', broken: { strength: 'Bez vody nevstaneš a do dne zemřeš.', agility: 'Bez vody nevstaneš a do dne zemřeš.' } },
    { id: 'sleepy', name: 'Ospalý', blocks: ['wits'], effect: 'Neobnovuješ Bystrost. Každý den −1 Bystrost.', broken: { wits: 'Vstaneš, až prospíš čtvrtden.' } },
    { id: 'cold', name: 'Prochladlý', blocks: ['strength', 'wits'], effect: 'Neobnovuješ Sílu ani Bystrost, dokud se nezahřeješ.', broken: { strength: 'Příští hod na zimu už nepřežiješ.' } }
];

export const CONDITION_BY_ID = Object.fromEntries(CONDITIONS.map(condition => [condition.id, condition]));

export const getAttribute = (char, id) => ({
    current: Math.max(0, Number(char?.attributes?.[id]?.current) || 0),
    max: Math.max(0, Number(char?.attributes?.[id]?.max) || 0)
});

export const brokenAttributes = (char) => (
    ATTRIBUTE_IDS.filter(id => getAttribute(char, id).max > 0 && getAttribute(char, id).current <= 0)
);

/* Zmení aktuálnu hodnotu vlastnosti v rozsahu 0..max a povie, čo sa stalo. */
export const changeAttribute = (char, id, delta) => {
    const { current, max } = getAttribute(char, id);
    const next = Math.max(0, Math.min(max, current + Math.trunc(Number(delta) || 0)));
    if (next === current) return { char, before: current, after: current, broken: false };
    return {
        char: {
            ...char,
            attributes: { ...char.attributes, [id]: { ...char.attributes?.[id], current: next } }
        },
        before: current,
        after: next,
        broken: current > 0 && next === 0
    };
};
