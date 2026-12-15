/* Množstvo suroviny: bežné zlomky ako ½, ¼, ⅓ (aj „1½“), inak desatinné číslo s čiarkou. */
const FRACTIONS = [[1 / 2, '½'], [1 / 4, '¼'], [3 / 4, '¾'], [1 / 3, '⅓'], [2 / 3, '⅔'], [1 / 5, '⅕'], [1 / 10, '⅒']];
export const formatQty = (value) => {
    const number = Number(value) || 0;
    const whole = Math.floor(number + 1e-9);
    const rest = number - whole;
    if (rest < 1e-6) return String(whole);
    const fraction = FRACTIONS.find(([fractionValue]) => Math.abs(fractionValue - rest) < 1e-6);
    if (fraction) return `${whole > 0 ? whole : ''}${fraction[1]}`;
    return String(Math.round(number * 100) / 100).replace('.', ',');
};
