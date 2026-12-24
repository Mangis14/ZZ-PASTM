/* Voľby družiny tam, kde sa domáce pravidlo dá čítať dvoma spôsobmi. Mení ich
   Nastavení (state/settings.js), pravidlá ich len čítajú.

   oneTalentDie: „Pouze jedna bonusová kostka za talent“ – k8 z vyššieho stupňa
   nahradí +1 toho istého talentu. Vypnuté: bojové talenty dávajú oboje. */
export const HOUSE = { oneTalentDie: true };
export const setHouseRule = (id, value) => { if (id in HOUSE) HOUSE[id] = Boolean(value); };
