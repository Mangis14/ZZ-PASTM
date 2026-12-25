/* Domáce pravidlo „Úprava malých druhů“: půlčík a skřet majú trvalé +1
   k Plížení; dlhý luk a nablízko nie-ľahká zbraň im dávajú −1 k Mrštnosti,
   ťažkú jednoručnú držia obojručne a obojručnú ťažkú nepoužijú. */
import { resolveKin } from '../utils/kinModel.js';
import { isEmptyItem } from '../utils/gear.js';
import { SOURCE } from './sources.js';
import { weaponTraits } from './weapons.js';

export const isSmallKin = (char) => ['Půlčík', 'Skřet'].includes(resolveKin(char?.kin));

export const smallKinWeaponIssue = (char, item) => {
    if (!isSmallKin(char) || isEmptyItem(item)) return null;
    const traits = weaponTraits(item);
    if (traits.melee && traits.heavy && traits.twoHanded) {
        return { level: 'forbidden', text: 'Malé druhy těžkou obouruční zbraň nablízko nepoužijí.' };
    }
    if (traits.melee && traits.heavy) {
        return { level: 'warning', text: 'Malý druh ji musí držet obouručně, Mrštnost −1.' };
    }
    if (traits.longbow || (traits.melee && !traits.light)) {
        return { level: 'warning', text: 'Malý druh má s touto zbraní Mrštnost −1.' };
    }
    return null;
};

export const kinModifiers = (char, ctx) => {
    if (!isSmallKin(char)) return [];
    const result = [];
    if (ctx.skill === 'stealth') {
        result.push({ id: 'small-kin-stealth', label: 'Malý druh', hint: 'trvalý bonus k Plížení', source: SOURCE.homebrew, value: 1, die: 0, on: true });
    }
    if (ctx.skill === 'move') {
        const culprit = (char?.weapons || []).find(weapon => smallKinWeaponIssue(char, weapon));
        if (culprit) {
            result.push({ id: 'small-kin-weapon', label: `Velká zbraň (${culprit.name})`, hint: 'malé druhy', source: SOURCE.homebrew, value: -1, die: 0, on: true });
        }
    }
    return result;
};
