/* Štatistiky položky katalógu a predmetu na jeden riadok. */
import { catalogWeaponRange, isAmmo, kindForCatalogItem } from '../utils/gear.js';

const handsOf = (item) => (/^\s*2/.test(String(item.Ruce || '')) ? 'obouruční' : '');
const lower = (value) => String(value || '').trim().toLocaleLowerCase('cs').replace(/\.$/, '');

/* „Paže“ je v zápise zbrane, v appke všade „délka paže“. */
export const rangeText = (range) => lower(range).replace(/^(?:na )?(?:délku )?paže$/, 'délka paže');
/* Vlastnosti bez „max střední vzdálenost“: dosah stojí vždy zvlášť. */
export const traitsText = (properties) => lower(properties).split(/,\s*/).filter(part => part && !/^max\.?\s+\S+\s+vzd/.test(part)).join(', ');

export const catalogStats = (item) => {
    const kind = kindForCatalogItem(item);
    const parts = [];
    if (kind === 'weapon') {
        if (item.Bonus) parts.push(`bonus ${item.Bonus}`);
        if (item.Zranění) parts.push(`zranění ${item.Zranění}`);
        parts.push(rangeText(catalogWeaponRange(item)), handsOf(item));
    } else if (isAmmo(item)) {
        parts.push(lower(item.Zranění));
    } else if (kind !== 'gear' && item.Zbroj) {
        parts.push(`${kind === 'shield' ? 'bonus' : 'zbroj'} ${item.Zbroj}`);
    }
    parts.push(traitsText(item.Vlastnosti));
    if (kind === 'gear' && item.Účinek) parts.push(item.Účinek);
    return parts.filter(Boolean).join(' · ');
};

const withMax = (value, max) => (max && max !== value ? `${value}/${max}` : value);
export const itemStats = (item) => {
    if (item.kind === 'weapon') return [item.bonus && `bonus ${withMax(item.bonus, item.bonusMax)}`, item.damage && `zranění ${item.damage}`, rangeText(item.range)].filter(Boolean).join(' · ');
    if (item.rating) return `${item.kind === 'shield' ? 'bonus' : 'zbroj'} ${withMax(item.rating, item.ratingMax)}`;
    return item.properties || item.notes || '';
};
/* Čísla a poznámka na jeden riadok; obyčajná vec má v číslach rovno poznámku. */
export const itemLine = (item) => [...new Set([itemStats(item), item.notes].filter(Boolean))].join(' · ');
