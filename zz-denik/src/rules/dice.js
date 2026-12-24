/* Kockový engine Zapovězených zemí – čisté funkcie bez Reactu.

   Hod = kocky vlastnosti (base), dovednosti (skill), vybavenia (gear),
   záporné kocky (negative) a artefaktové kocky k8/k10/k12 (artifact).
   Úspech ⚔ je 6 na k6; artefakt má viac úspechov pri vyšších číslach.
   Lebka ☠ je 1 – má následky až po zkoušení štěstí (Příručka str. 45–47). */

export const DIE_KIND = {
    base: 'base',
    skill: 'skill',
    gear: 'gear',
    negative: 'negative',
    artifact: 'artifact'
};

export const DIE_KIND_LABEL = {
    base: 'Vlastnost',
    skill: 'Dovednost',
    gear: 'Vybavení',
    negative: 'Záporná',
    artifact: 'Artefakt'
};

const count = (value) => Math.max(0, Math.floor(Number(value) || 0));

/* Úspechy na jednej kocke. Artefakt: 6–7 = 1, 8–9 = 2, 10–11 = 3, 12 = 4 (str. 51). */
export const successesOnDie = (kind, value) => {
    const number = Number(value) || 0;
    if (kind !== DIE_KIND.artifact) return number === 6 ? 1 : 0;
    if (number >= 12) return 4;
    if (number >= 10) return 3;
    if (number >= 8) return 2;
    return number >= 6 ? 1 : 0;
};

/* Modifikátory menia iba kocky dovednosti; pod nulou sa menia na záporné (str. 47). */
export const skillDicePool = (skillLevel, modifier = 0) => {
    const total = Math.trunc(Number(skillLevel) || 0) + Math.trunc(Number(modifier) || 0);
    return { skill: Math.max(0, total), negative: Math.max(0, -total) };
};

export const createPool = ({ base = 0, skill = 0, gear = 0, negative = 0, artifacts = [] } = {}) => ({
    base: count(base),
    skill: count(skill),
    gear: count(gear),
    negative: count(negative),
    artifacts: (Array.isArray(artifacts) ? artifacts : [])
        .map(sides => count(sides))
        .filter(sides => [6, 8, 10, 12].includes(sides))
});

export const poolSize = (pool) => (
    count(pool?.base) + count(pool?.skill) + count(pool?.gear) + count(pool?.negative) + (pool?.artifacts?.length || 0)
);

const defaultRandom = () => {
    // Férová náhoda: crypto namiesto Math.random, keď je k dispozícii.
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const buffer = new Uint32Array(1);
        crypto.getRandomValues(buffer);
        return buffer[0] / 4294967296;
    }
    return Math.random();
};

export const rollDie = (sides, random = defaultRandom) => 1 + Math.floor(random() * sides);

/* D66 – prvá kocka desiatky, druhá jednotky. */
export const rollD66 = (random = defaultRandom) => rollDie(6, random) * 10 + rollDie(6, random);

/* Hodí celú hŕstku. Výsledok je plochý zoznam kociek – poradie zostáva rovnaké
   aj po zkoušení štěstí, takže 3D scéna vie, ktorá kocka je ktorá. */
export const rollPool = (rawPool, random = defaultRandom) => {
    const pool = createPool(rawPool);
    const dice = [];
    const used = {};
    const add = (kind, amount, sides = 6) => {
        for (let index = 0; index < amount; index += 1) {
            used[kind] = (used[kind] || 0) + 1;
            dice.push({ id: `${kind}-${used[kind]}`, kind, sides, value: rollDie(sides, random), rerolled: false });
        }
    };
    add(DIE_KIND.base, pool.base);
    add(DIE_KIND.skill, pool.skill);
    add(DIE_KIND.gear, pool.gear);
    add(DIE_KIND.negative, pool.negative);
    pool.artifacts.forEach(sides => add(DIE_KIND.artifact, 1, sides));
    return { pool, dice, pushes: 0 };
};

/* Tie isté kocky ešte v ruke, bez hodnôt (rovnaké id ako po hode). */
export const handOf = (pool) => rollPool(pool, () => 0).dice.map(({ value, ...die }) => die);

/* Pridá k hotovému hodu ďalšiu kocku (Hrdost = k12, svatý slib…). */
export const addDieToRoll = (roll, sides = 12, random = defaultRandom, kind = DIE_KIND.artifact) => ({
    ...roll,
    dice: [...roll.dice, { id: `${kind}-extra-${roll.dice.length}`, kind, sides, value: rollDie(sides, random), rerolled: false, added: true }]
});

/* Čo sa pri zkoušení štěstí hádže znova: všetko okrem úspechov a lebiek,
   ktoré „držia“ (vlastnosť a vybavenie). Lebka na kocke dovednosti nič
   neznamená, takže sa hádže znova; záporné kocky okrem šestiek tiež. */
export const isRerolledOnPush = (die) => {
    if (successesOnDie(die.kind, die.value) > 0) return false;
    if ((die.kind === DIE_KIND.base || die.kind === DIE_KIND.gear) && die.value === 1) return false;
    return true;
};

export const canPush = (roll, { allowed = true, maxPushes = 1 } = {}) => (
    Boolean(allowed) && Boolean(roll) && roll.pushes < maxPushes && roll.dice.some(isRerolledOnPush)
);

export const pushRoll = (roll, random = defaultRandom) => ({
    ...roll,
    pushes: roll.pushes + 1,
    dice: roll.dice.map(die => (
        isRerolledOnPush(die)
            ? { ...die, value: rollDie(die.sides, random), rerolled: true }
            : { ...die, rerolled: false }
    ))
});

export const summarizeRoll = (roll) => {
    const dice = roll?.dice || [];
    let swords = 0;
    let cancelled = 0;
    let baseBanes = 0;
    let gearBanes = 0;
    let skillBanes = 0;
    dice.forEach(die => {
        const hits = successesOnDie(die.kind, die.value);
        if (die.kind === DIE_KIND.negative) cancelled += hits;
        else swords += hits;
        if (die.value !== 1) return;
        if (die.kind === DIE_KIND.base) baseBanes += 1;
        if (die.kind === DIE_KIND.gear) gearBanes += 1;
        if (die.kind === DIE_KIND.skill) skillBanes += 1;
    });
    return {
        successes: Math.max(0, swords - cancelled),
        swords,
        cancelled: Math.min(cancelled, swords),
        baseBanes,
        gearBanes,
        skillBanes
    };
};

/* Následky zkoušení štěstí: každá lebka na vlastnosti = 1 zranění vlastnosti
   a +1 Vůle, každá lebka na vybavení zníží jeho bonus o 1. */
export const pushConsequences = (roll) => {
    if (!roll || roll.pushes < 1) return { attributeDamage: 0, willpower: 0, gearDamage: 0 };
    const summary = summarizeRoll(roll);
    return {
        attributeDamage: summary.baseBanes,
        willpower: summary.baseBanes,
        gearDamage: summary.gearBanes
    };
};

/* --- Pravdepodobnosť ------------------------------------------------------ */

const outcomesFor = (kind, sides) => {
    // Združené rozdelenie [úspechy pred, úspechy po] pre jednu kocku.
    const outcomes = new Map();
    const put = (before, after, chance) => {
        const key = `${before}|${after}`;
        outcomes.set(key, (outcomes.get(key) || 0) + chance);
    };
    const sign = kind === DIE_KIND.negative ? -1 : 1;
    for (let value = 1; value <= sides; value += 1) {
        const before = successesOnDie(kind, value) * sign;
        if (!isRerolledOnPush({ kind, value })) {
            put(before, before, 1 / sides);
            continue;
        }
        for (let second = 1; second <= sides; second += 1) {
            put(before, successesOnDie(kind, second) * sign, 1 / (sides * sides));
        }
    }
    return [...outcomes.entries()].map(([key, chance]) => {
        const [before, after] = key.split('|').map(Number);
        return { before, after, chance };
    });
};

const outcomeCache = new Map();
const cachedOutcomes = (kind, sides) => {
    const key = `${kind}:${sides}`;
    if (!outcomeCache.has(key)) outcomeCache.set(key, outcomesFor(kind, sides));
    return outcomeCache.get(key);
};

/* Šanca na aspoň `needed` úspechov hneď a so zkoušením štěstí po neúspechu. */
export const successChance = (rawPool, needed = 1) => {
    const pool = createPool(rawPool);
    const kinds = [
        ...Array(pool.base).fill([DIE_KIND.base, 6]),
        ...Array(pool.skill).fill([DIE_KIND.skill, 6]),
        ...Array(pool.gear).fill([DIE_KIND.gear, 6]),
        ...Array(pool.negative).fill([DIE_KIND.negative, 6]),
        ...pool.artifacts.map(sides => [DIE_KIND.artifact, sides])
    ];
    let states = new Map([['0|0', 1]]);
    kinds.forEach(([kind, sides]) => {
        const next = new Map();
        states.forEach((chance, key) => {
            const [before, after] = key.split('|').map(Number);
            cachedOutcomes(kind, sides).forEach(outcome => {
                const nextKey = `${before + outcome.before}|${after + outcome.after}`;
                next.set(nextKey, (next.get(nextKey) || 0) + chance * outcome.chance);
            });
        });
        states = next;
    });
    let first = 0;
    let pushed = 0;
    states.forEach((chance, key) => {
        const [before, after] = key.split('|').map(Number);
        if (before >= needed) {
            first += chance;
            pushed += chance;
        } else if (after >= needed) {
            pushed += chance;
        }
    });
    return { first, pushed };
};

/* --- Kostky zdrojů -------------------------------------------------------- */

export const RESOURCE_STEPS = [0, 6, 8, 10, 12];

/* Hod kostkou zdroje: pri 1–2 klesne o stupeň, z k6 na nulu. */
export const rollResourceDie = (sides, random = defaultRandom) => {
    const size = count(sides);
    if (!RESOURCE_STEPS.includes(size) || size === 0) return null;
    const value = rollDie(size, random);
    const dropped = value <= 2;
    const nextSides = dropped ? RESOURCE_STEPS[RESOURCE_STEPS.indexOf(size) - 1] : size;
    return { sides: size, value, dropped, nextSides };
};
