/* Zásah: kryt → zbroj + helma → štít nie (ten iba odráža). Zbroj sa opotrebuje
   len vtedy, keď cez ňu prešlo aspoň nejaké zranenie (Příručka str. 105).
   Domáce rozhodnutie skupiny: helma a zbroj = jeden hod, jednotky si medzi ne
   rozdelí hráč. */
import { artifactDie, effectiveArmorDice, isEmptyItem } from '../utils/gear.js';
import { parseGearValue } from '../utils/items.js';
import { DIE_KIND, rollDie, successesOnDie } from './dice.js';

export const ARMOR_PIECES = [
    { slot: 'armor', label: 'Zbroj' },
    { slot: 'helmet', label: 'Helma' }
];

export const armorPieces = (char, attackType = 'other') => (
    ARMOR_PIECES.map(piece => {
        const item = char?.[piece.slot];
        return {
            ...piece,
            item,
            rating: Math.max(0, parseGearValue(item?.rating) ?? 0),
            dice: effectiveArmorDice(item, attackType),
            die: artifactDie(item)
        };
    }).filter(piece => !isEmptyItem(piece.item))
);

export const armorDice = (char, { attackType = 'other', doubled = false, ignore = false, natural = 0 } = {}) => {
    const pieces = ignore ? [] : armorPieces(char, attackType);
    return {
        worn: pieces.reduce((sum, piece) => sum + piece.dice, 0) * (doubled ? 2 : 1),
        // Dvojnásobná je hodnota zbroje, artefaktová kocka ostáva jedna.
        artifacts: pieces.filter(piece => piece.die).map(piece => piece.die),
        natural: ignore ? 0 : Math.max(0, Number(natural) || 0) * (doubled ? 2 : 1)
    };
};

/* Vyhodnotí hod: values sú kocky nosenej zbroje, naturalValues prirodzenej,
   artifactValues artefaktové (tie sa jednotkou neopotrebujú). */
export const resolveArmor = ({ damage, values = [], naturalValues = [], artifactValues = [], coverValues = [], ratingTotal = 0 }) => {
    const incoming = Math.max(0, Math.floor(Number(damage) || 0));
    const coverStopped = Math.min(incoming, coverValues.filter(value => value === 6).length);
    const afterCover = incoming - coverStopped;
    const sixes = [...values, ...naturalValues].filter(value => value === 6).length
        + artifactValues.reduce((sum, value) => sum + successesOnDie(DIE_KIND.artifact, value), 0);
    const absorbed = Math.min(afterCover, sixes);
    const penetrated = afterCover - absorbed;
    const banes = values.filter(value => value === 1).length;
    return {
        incoming,
        coverStopped,
        coverWear: afterCover > 0 ? coverValues.filter(value => value === 1).length : 0,
        absorbed,
        penetrated,
        banes,
        wear: penetrated > 0 ? Math.min(banes, Math.max(0, Number(ratingTotal) || 0)) : 0
    };
};

export const rollArmor = (count, random) => Array.from({ length: Math.max(0, count) }, () => rollDie(6, random));

/* Predvolené rozdelenie opotrebovania: najprv telo, zvyšok helma. */
export const defaultWearSplit = (pieces, wear) => {
    const split = {};
    let left = wear;
    pieces.forEach(piece => {
        const part = Math.min(left, piece.rating);
        split[piece.slot] = part;
        left -= part;
    });
    return split;
};
