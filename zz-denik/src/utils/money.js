/* Peniaze: 1 zlatý = 10 stříbrných = 100 měďáků. Bez importov, aby sa dalo
   testovať priamo v Node. */
export const COPPER_PER = { gold: 100, silver: 10, copper: 1 };

export const priceToCopper = (price) => {
    if (!price || !price.value) return 0;
    return Math.round(Number(price.value) * (COPPER_PER[price.currency] || 0));
};

export const moneyToCopper = (money = {}) => (
    (Math.max(0, Number(money.gold) || 0) * 100)
    + (Math.max(0, Number(money.silver) || 0) * 10)
    + Math.max(0, Number(money.copper) || 0)
);

export const copperToCoins = (copperTotal) => {
    const safe = Math.max(0, Math.floor(Number(copperTotal) || 0));
    return { gold: Math.floor(safe / 100), silver: Math.floor((safe % 100) / 10), copper: safe % 10 };
};

// Měďáky → „1 zl 2 st 5 m“ (jen nenulové mince).
export const formatCoins = (copperTotal) => {
    const { gold, silver, copper } = copperToCoins(Math.round(copperTotal));
    const parts = [[gold, 'zl'], [silver, 'st'], [copper, 'm']]
        .filter(([amount]) => amount > 0)
        // Pevná medzera: číslo sa od jednotky nesmie zalomiť na nový riadok.
        .map(([amount, unit]) => `${amount}\u00a0${unit}`);
    return parts.length ? parts.join(' ') : '0';
};

/* Skrátená suma do úzkej dlaždice, vždy nadol: 2 zl 2 st 5 m → „2,2 zl“. */
export const shortCoins = (copperTotal) => {
    const total = Math.max(0, Math.round(copperTotal));
    if (total === 0) return '0';
    const [unit, size] = total >= 100 ? ['zl', 100] : total >= 10 ? ['st', 10] : ['m', 1];
    return `${String(Math.floor((total * 10) / size) / 10).replace('.', ',')}\u00a0${unit}`;
};

/* Přidá do měšce, nebo z něj zaplatí (záporná částka). */
export const settlePurse = (money = {}, copper = 0) => {
    if (copper < 0) return payFromPurse(money, -copper);
    const gained = copperToCoins(copper);
    const add = (coin) => (Number(money[coin]) || 0) + gained[coin];
    return { ok: true, missing: 0, money: { ...money, gold: add('gold'), silver: add('silver'), copper: add('copper') } };
};

/* Zaplatí z měšce. Platí se nejdřív drobnými; když nestačí, rozmění se
   větší mince (zbytek se vrátí v menších). */
export const payFromPurse = (money = {}, cost) => {
    const price = Math.max(0, Math.round(Number(cost) || 0));
    const available = moneyToCopper(money);
    if (price > available) return { ok: false, missing: price - available, money };
    if (price === 0) return { ok: true, missing: 0, money };

    let gold = Math.max(0, Number(money.gold) || 0);
    let silver = Math.max(0, Number(money.silver) || 0);
    let copper = Math.max(0, Number(money.copper) || 0);
    let remaining = price;

    const fromCopper = Math.min(copper, remaining);
    copper -= fromCopper;
    remaining -= fromCopper;

    const silverNeeded = Math.min(silver, Math.floor(remaining / 10));
    silver -= silverNeeded;
    remaining -= silverNeeded * 10;
    if (remaining > 0 && silver > 0) {
        silver -= 1;
        copper += 10 - remaining;
        remaining = 0;
    }

    if (remaining > 0) {
        const goldNeeded = Math.ceil(remaining / 100);
        gold -= goldNeeded;
        const change = goldNeeded * 100 - remaining;
        silver += Math.floor(change / 10);
        copper += change % 10;
        remaining = 0;
    }

    return { ok: true, missing: 0, money: { ...money, gold, silver, copper } };
};
