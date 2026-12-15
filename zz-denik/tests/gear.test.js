import test from 'node:test';
import assert from 'node:assert/strict';
import {
    canStack, createItem, effectiveArmorDice, emptyItem, equipFromInventory, equipItem,
    gearSkillModifiers, itemFromCatalog, migrateCharacter, parseModifiers, parseProtection,
    putInInventory, takeOneFromInventory, unequipToInventory, SCHEMA_VERSION
} from '../src/utils/gear.js';
import { payFromPurse, moneyToCopper, priceToCopper } from '../src/utils/money.js';

const catalogArmor = {
    id: 'zbroj-tvrzena', Category: 'Zbroj', Předmět: 'Tvrzená kožená zbroj', Váha: 'Normální',
    Zbroj: '4', Vlastnosti: 'MRŠTNOST -1', price: { value: 1.2, currency: 'gold' }
};
const catalogSword = {
    id: 'mec', Category: 'Zbraně nablízko', Předmět: 'Široký meč', Váha: 'Normální',
    Bonus: '+2', Zranění: '2', Ruce: '1', Vlastnosti: 'sečná, bodná, odrážecí'
};

const blankChar = () => ({
    weapons: [emptyItem('weapon'), emptyItem('weapon')],
    armor: emptyItem('armor'), helmet: emptyItem('helmet'), shield: emptyItem('shield'),
    inventory: [emptyItem(), emptyItem()]
});

test('predmet z katalógu nesie všetky štatistiky', () => {
    const armor = itemFromCatalog(catalogArmor);
    assert.equal(armor.kind, 'armor');
    assert.equal(armor.rating, '4');
    assert.equal(armor.ratingMax, '4');
    assert.equal(armor.weight, 1);
    assert.equal(armor.properties, 'MRŠTNOST -1');
    const sword = itemFromCatalog(catalogSword);
    assert.equal(sword.kind, 'weapon');
    assert.equal(sword.bonus, '+2');
    assert.equal(sword.range, 'Paže');
    assert.equal(itemFromCatalog({ Category: 'Zbroj', Předmět: 'Pokovaná kožená čapka', Zbroj: '1' }).kind, 'helmet');
    assert.equal(itemFromCatalog({ Category: 'Zbroj', Předmět: 'Malý štít', Zbroj: '1' }).kind, 'shield');
});

test('poškodená zbroj si stav zachová cez batoh a späť', () => {
    let char = blankChar();
    char = equipItem(char, itemFromCatalog(catalogArmor), { slot: 'armor' }).char;
    char = { ...char, armor: { ...char.armor, rating: '2', notes: 'opravit u kováře' } };
    char = unequipToInventory(char, { slot: 'armor' });
    assert.equal(char.armor.name, '');
    const stored = char.inventory.find(item => item.name);
    assert.equal(stored.rating, '2');
    assert.equal(stored.ratingMax, '4');
    assert.equal(stored.notes, 'opravit u kováře');
    const index = char.inventory.indexOf(stored);
    char = equipFromInventory(char, index, { slot: 'armor' }).char;
    assert.equal(char.armor.rating, '2');
    assert.equal(char.armor.ratingMax, '4');
    assert.ok(char.inventory.every(item => !item.name));
});

test('výmena: pôvodný kus ide do batohu celý', () => {
    let char = blankChar();
    char = equipItem(char, { ...itemFromCatalog(catalogArmor), rating: '3' }, { slot: 'armor' }).char;
    const result = equipItem(char, itemFromCatalog({ ...catalogArmor, Předmět: 'Plátová zbroj', Zbroj: '8' }), { slot: 'armor' });
    assert.equal(result.char.armor.name, 'Plátová zbroj');
    const displaced = result.char.inventory.find(item => item.name === 'Tvrzená kožená zbroj');
    assert.equal(displaced.rating, '3');
});

test('stohy: rovnaké kusy sa spoja, poškodené nie', () => {
    let char = blankChar();
    const sword = itemFromCatalog(catalogSword);
    char = putInInventory(char, sword).char;
    char = putInInventory(char, itemFromCatalog(catalogSword)).char;
    assert.equal(char.inventory[0].qty, 2);
    char = putInInventory(char, { ...itemFromCatalog(catalogSword), bonus: '+1' }).char;
    assert.equal(char.inventory[1].bonus, '+1');
    assert.equal(canStack(char.inventory[0], char.inventory[1]), false);
    const taken = takeOneFromInventory(char, 0);
    assert.equal(taken.char.inventory[0].qty, 1);
    assert.notEqual(taken.item.id, taken.char.inventory[0].id);
});

test('migrácia 1.8.x zachová hodnoty a doplní tvar', () => {
    const old = {
        weapons: [{ name: 'Dýka', bonus: '+1', damage: '1', range: 'Paže', note: 'bodná', weight: 0.5 }, { name: '', weight: 1 }],
        armor: { name: 'Kožená zbroj', bonus: '', rating: '1', ratingMax: '2', weight: 0.5 },
        helmet: { name: '', rating: '', weight: 1 },
        shield: { name: '', rating: '', weight: 1 },
        inventory: [{ name: 'Lano, 10 metrů', weight: 1, qty: 2 }, { name: '', weight: 1 }]
    };
    const migrated = migrateCharacter(old);
    assert.equal(migrated.schemaVersion, SCHEMA_VERSION);
    assert.equal(migrated.weapons[0].properties, 'bodná');
    assert.equal(migrated.weapons[0].kind, 'weapon');
    assert.equal(migrated.armor.rating, '1');
    assert.equal(migrated.armor.ratingMax, '2');
    assert.equal(migrated.inventory[0].qty, 2);
    assert.ok(migrated.inventory[0].id);
    assert.equal(migrateCharacter(migrated), migrated, 'migrácia je idempotentná');
});

test('ochrana zbroje podľa typu útoku', () => {
    const chainmail = createItem({ kind: 'armor', name: 'Kroužková košile', rating: '6', properties: 'Třída zbroje 3 proti šípům a bodnutí' });
    assert.equal(effectiveArmorDice(chainmail, 'slash'), 6);
    assert.equal(effectiveArmorDice(chainmail, 'arrow'), 3);
    assert.equal(effectiveArmorDice(chainmail, 'stab'), 3);
    const scale = createItem({ kind: 'armor', name: 'Šupinová', rating: '4', properties: '1/2 třída zbroje proti  bodnutí (ne šípům)' });
    assert.deepEqual(parseProtection(scale.properties), [{ types: ['stab'], factor: 0.5 }]);
    assert.equal(effectiveArmorDice(scale, 'stab'), 2);
    assert.equal(effectiveArmorDice(scale, 'arrow'), 4);
});

test('modifikátory dovedností z vlastností zbroje', () => {
    assert.deepEqual(parseModifiers('MRŠTNOST -1'), [{ skill: 'move', label: 'mrštnost', value: -1 }]);
    assert.deepEqual(parseModifiers('Zimní oblečení'), []);
    const char = {
        ...blankChar(),
        armor: createItem({ kind: 'armor', name: 'Plátová', properties: 'MRŠTNOST -2' }),
        helmet: createItem({ kind: 'helmet', name: 'Těžká přilbice', properties: 'OSTRAŽITOST -2' })
    };
    assert.deepEqual(gearSkillModifiers(char), { move: -2, scouting: -2 });
});

test('platba z měšce a chybějící částka', () => {
    assert.equal(priceToCopper({ value: 1.2, currency: 'gold' }), 120);
    const paid = payFromPurse({ gold: 2, silver: 0, copper: 0 }, 120);
    assert.equal(paid.ok, true);
    assert.equal(moneyToCopper(paid.money), 80);
    const paid2 = payFromPurse({ gold: 0, silver: 1, copper: 3 }, 5);
    assert.deepEqual([paid2.money.silver, paid2.money.copper], [0, 8]);
    const missing = payFromPurse({ gold: 0, silver: 3, copper: 0 }, 120);
    assert.equal(missing.ok, false);
    assert.equal(missing.missing, 90);
});
