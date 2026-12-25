/* Zvieratá a sluhovia: čo unesú, kto na nich smie jazdiť a ako sa zotavujú. */
import { isSmallKin } from './kinRules.js';

/* `riders`: kto v sedle sedí. Domáce pravidlo pustí malé druhy len na poníka
   a vlka; vlk zas dospelého človeka neunesie. */
export const MOUNT_KINDS = [
    { type: 'Kůň', limit: 10, strength: 5, agility: 4, riders: ['big'] },
    { type: 'Poník', limit: 8, strength: 4, agility: 3, riders: ['big', 'small'] },
    { type: 'Vlk', limit: 8, strength: 4, agility: 4, riders: ['small'] },
    { type: 'Osel', limit: 8, strength: 4, agility: 2, riders: ['big'] },
    { type: 'Pes', limit: 2, strength: 3, agility: 4, riders: [] },
    { type: 'Sluha', limit: 6, strength: 3, agility: 3, riders: [] }
];
const kindOf = (mount) => MOUNT_KINDS.find(({ type }) => type === mount?.type) || null;

export const createMount = (type) => {
    const { limit, strength, agility } = kindOf({ type }) || MOUNT_KINDS[0];
    return { type, name: '', encumbranceLimit: limit, strength, agility, inventory: [] };
};
/* Čím začína Jezdec: malé druhy dostanú zviera, ktoré udržia. */
export const startingMount = (kin, type) => (kin === 'Skřet' ? 'Vlk' : isSmallKin({ kin }) ? 'Poník' : type);

export const mountName = (mount) => mount?.name || mount?.type || 'Zvíře';

export const fitsRider = (char, mount) => {
    const kind = kindOf(mount);
    return !kind || kind.riders.includes(isSmallKin(char) ? 'small' : 'big');
};
/* Prvé zviera, na ktorom sa dá práve teraz ísť; −1 = pešo. */
export const ridingMount = (char) => (char?.mounts || []).findIndex(mount => (
    fitsRider(char, mount) && !mount.lame && !mount.lost && Number(mount.strength ?? 1) > 0
));
export const isRiding = (char) => Boolean(char?.journey?.mounted) && ridingMount(char) >= 0;

/* S jazdcom unesie dvojnásobok Sily, vedené na uzde ešte raz toľko (str. 146). */
export const cargoLimit = (char, index) => {
    const mount = char?.mounts?.[index];
    const base = Math.max(0, Number(mount?.encumbranceLimit) || 0);
    const beast = kindOf(mount)?.riders.length > 0;
    return beast && !(isRiding(char) && ridingMount(char) === index) ? base * 2 : base;
};

/* Zranenia zvieraťa: maximum si zapamätáme až pri prvej strate. */
export const statMax = (mount, stat) => Math.max(Number(mount?.[`${stat}Max`]) || 0, Number(mount?.[stat]) || 0);
export const hurtMount = (mount, stat, amount) => ({
    ...mount,
    [`${stat}Max`]: statMax(mount, stat),
    [stat]: Math.max(0, (Number(mount[stat]) || 0) - Math.max(0, amount))
});
/* Ošetrené chromé zviera môže ísť až na druhý deň (str. 147). */
export const wakeMounts = (mounts = []) => (
    mounts.some(mount => mount.lame === 'healing') ? mounts.map(mount => (mount.lame === 'healing' ? { ...mount, lame: false } : mount)) : mounts
);
/* Zvieratá sa zotavujú ako dobrodruhovia: odpočinok vráti 1 bod. */
export const restMounts = (mounts = []) => {
    const next = mounts.map(mount => ['strength', 'agility'].reduce((current, stat) => {
        const value = Number(current[stat]) || 0;
        return value > 0 && value < statMax(current, stat) ? { ...current, [stat]: value + 1 } : current;
    }, mount));
    return next.some((mount, index) => mount !== mounts[index]) ? next : mounts;
};
