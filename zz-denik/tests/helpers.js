/* Spoločné pomôcky testov: katalóg v tvare, v akom ho dostane appka, a postava. */
import { readFileSync } from 'node:fs';
import { CATALOG_PATH, packCatalog } from '../scripts/runtimeCatalog.js';
import { unpackCatalog } from '../src/context/catalogModel.js';
import { createDefaultCharacter } from '../src/state/characterModel.js';
import { emptyItem, itemFromCatalog } from '../src/utils/gear.js';

export const catalog = unpackCatalog(JSON.parse(JSON.stringify(packCatalog(JSON.parse(readFileSync(CATALOG_PATH, 'utf8'))))));
export const goods = (name) => catalog.allItems.find(item => item.Předmět === name);
export const gear = (name) => itemFromCatalog(goods(name));

const attr = (current, max = current) => ({ current, max });
export const makeChar = (extra = {}) => ({
    ...createDefaultCharacter(),
    kin: 'Člověk',
    attributes: { strength: attr(4), agility: attr(3), wits: attr(4), empathy: attr(3) },
    ...extra
});
export const talent = (id, rank) => ({ id, name: id, rank });
export const armed = (...names) => [...names.map(gear), ...Array.from({ length: Math.max(0, 3 - names.length) }, () => emptyItem('weapon'))];
export const always = (value) => () => value;
