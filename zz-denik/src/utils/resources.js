export const SUPPLY_DICE = [0, 'K6', 'K8', 'K10', 'K12'];

export const adjustSupply = (value, steps) => {
    const currentIndex = Math.max(0, SUPPLY_DICE.indexOf(value));
    const nextIndex = Math.max(0, Math.min(SUPPLY_DICE.length - 1, currentIndex + steps));
    return SUPPLY_DICE[nextIndex];
};
/* O koľko stupňov sa kocka zásob ešte dá zdvihnúť – nad k12 už nič neunesieš. */
export const supplyRoom = (value) => SUPPLY_DICE.length - 1 - Math.max(0, SUPPLY_DICE.indexOf(value));

/* Pevné limity zdrojov postavy: Vůle 0–10, Zkušenosti 0–25. */
export const WILLPOWER_MAX = 10;
export const EXPERIENCE_MAX = 25;

/* Celé číslo v rozsahu 0..max; nečíselné hodnoty (null, '', 'abc') dajú 0. */
export const clampResource = (value, max) => {
    const number = Math.floor(Number(value));
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.min(max, number));
};

export const clampWillpower = (value) => clampResource(value, WILLPOWER_MAX);
export const clampExperience = (value) => clampResource(value, EXPERIENCE_MAX);

/* Pripočíta zisk k zdroju a povie, či ho strop orezal.
   Vracia { value, gained, capped } – gained je skutočne pripísaný počet. */
export const gainResource = (current, amount, max) => {
    const before = clampResource(current, max);
    const wanted = Math.max(0, Math.floor(Number(amount) || 0));
    const value = Math.min(max, before + wanted);
    return { value, gained: value - before, capped: value - before < wanted };
};

export const gainWillpower = (current, amount = 1) => gainResource(current, amount, WILLPOWER_MAX);

/* Orezanie uložených/importovaných hodnôt pri načítaní postavy. */
export const clampCharacterResources = (char) => {
    if (!char || typeof char !== 'object') return char;
    return {
        ...char,
        willpower: clampWillpower(char.willpower),
        experience: clampExperience(char.experience)
    };
};
