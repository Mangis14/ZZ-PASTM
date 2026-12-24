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

/* 1 kráva, 2 krávy, 5 krav. */
export const plural = (count, [one, few, many]) => (count === 1 ? one : count > 1 && count < 5 ? few : many);
export const counted = (count, forms) => `${count} ${plural(count, forms)}`;
export const RAW_FOOD = ['surovina', 'suroviny', 'surovin'];
export const DICE = ['kostka', 'kostky', 'kostek'];
export const DAYS = ['den', 'dny', 'dní'];
export const WEEKS = ['týden', 'týdny', 'týdnů'];
export const INJURIES = ['kritické zranění', 'kritická zranění', 'kritických zranění'];
/* Popiska pod číslom: tri tvary, alebo jeden pre všetky počty. */
export const unitFor = (count, label) => (Array.isArray(label) ? plural(count, label) : label);
/* Čas z tabuľky Zboží: trvanie („dva dny“), alebo tempo („1–12/čtvrtden“;
   x je počet ⚔ v hode). */
const PER = { 'čtvrtden': 'za čtvrtden', 'směna': 'za směnu', den: 'za den' };
export const craftTime = (value) => {
    const [amount, per] = String(value ?? '').split('/');
    if (!per) return amount;
    const pieces = amount.endsWith('x') ? `${amount.slice(0, -1) || 1} za každý ⚔` : `${amount} ${plural(Number(amount.split('–').pop()), ['kus', 'kusy', 'kusů'])}`;
    return `${PER[per] || `za ${per}`} ${pieces}`;
};
/* Cena vo Vůli po „za“ a „potřebuješ“: 1 Vůli, 3 Vůle, 5 Vůlí. */
export const willPrice = (count) => counted(count, ['Vůli', 'Vůle', 'Vůlí']);
