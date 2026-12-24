/* Výroba (crafting) – čistá logika bez Reactu: plán výroby (čo chýba, kocky,
   postihy, bonus predmetu) a zápis výsledku hodu do postavy. Suroviny a ich
   účinky sú v materials.js. Poradie pravidiel: domáce, talenty skupiny, Příručka.

   Importy iba s príponou .js, aby sa modul dal testovať priamo v Node. */
import { SKILLS } from '../rules/attributes.js';
import { rollDie } from '../rules/dice.js';
import { addStores, craftsmanFor, homeOf, homeWorkshops, stands } from '../rules/stronghold.js';
import { parseToolBonus } from '../rules/tools.js';
import { counted, craftTime } from './format.js';
import { createItem, isEmptyItem, itemFromCatalog, kindForCatalogItem, putInInventory, usesRating } from './gear.js';
import { itemQty, parseGearValue } from './items.js';
import {
    canonicalMaterial, catalogItemForMaterial, catalogList, charTalentRank, fitMaterial, isBlank, lowerFirst, MATERIAL_TRAITS, materialEffect,
    misfitText, parseMaterialEffect, parseMaterials, parseTalentRequirement, QUALITY_BONUS_TALENTS, QUALITY_PRICE_TALENTS, recipeName, sayMaterial,
    splitTopLevel, talentDie, talentRankFor
} from './materials.js';
import { getPoisonType, venomOf } from './poisons.js';
import { normalizeSearchText } from './search.js';

export * from './materials.js';

/* --- Batoh --- */

/* Počet jednotiek suroviny v batohu (súčet stohov so zhodným názvom). Doma
   v tvrzi sa ráta aj to, čo je v sklade. */
export const countMaterial = (char, material) => {
    if (!material) return 0;
    return (char?.inventory || []).reduce((sum, item) => (
        !isEmptyItem(item) && canonicalMaterial(item.name) === material ? sum + itemQty(item) : sum
    ), Math.floor(Number(homeOf(char)?.stores?.[material]) || 0));
};

/* Postih za lepší materiál ubúda s každým stupňom talentu nad ten, ktorý si pýta. */
const easedPenalty = (char, effect, penalty, talent) => {
    const needed = effect.requiredTalent;
    const above = needed ? charTalentRank(char, needed.name) - needed.minRank : talent?.name ? talent.rank - 1 : 0;
    return Math.max(0, penalty - Math.max(0, above));
};

/* Špeciálne suroviny v batohu, ktoré nahrádzajú danú surovinu. S receptom len
   tie, čo sa naň hodia, a s účinkom práve na túto vec. */
export const findSubstitutes = (char, material, catalog, recipe = null, talent = null) => {
    if (!material) return [];
    const seen = new Set();
    return catalogList(catalog).flatMap(item => {
        const name = canonicalMaterial(item?.Předmět);
        if (!name || name === material || seen.has(name)) return [];
        const full = materialEffect(item, catalog);
        if (full.replaces !== material) return [];
        const available = countMaterial(char, name);
        if (available <= 0) return [];
        seen.add(name);
        const effect = recipe ? fitMaterial(full, recipe) : full;
        return effect ? [{ material: name, available, effect: { ...effect, penalty: easedPenalty(char, full, effect.penalty, talent) } }] : [];
    });
};

/* Palivá v batohu (dřevěné / černé uhlí, koks…). */
export const findFuels = (char, catalog) => {
    const seen = new Set();
    return catalogList(catalog).flatMap(item => {
        const name = canonicalMaterial(item?.Předmět);
        if (!name || seen.has(name)) return [];
        const effect = parseMaterialEffect(item);
        if (!effect.fuel) return [];
        const available = countMaterial(char, name);
        if (available <= 0) return [];
        seen.add(name);
        return [{ material: name, available, bonus: effect.rollBonus }];
    });
};

/* --- Plán výroby --- */

/* Jednotky na n kusov: zlomky sa sčítajú a zaokrúhlia nahor. */
export const unitsFor = (needPerItem, count) => Math.ceil(needPerItem * count - 1e-9);

const QUALITY_TIME = { 0: 1, 1: 2, 2: 4 };
/* Pečlivá práca (Příručka str. 53): dvojnásobný čas +1, štvornásobný +2. */
export const EXTRA_TIME = { 1: 0, 2: 1, 4: 2 };
export const RETRY_DAYS = 7;

/* Po nevydarenej výrobe čaká ten istý predmet týždeň alebo na vyššie Řemesla
   (Příručka str. 52). Vráti počet dní, ktoré ešte ostávajú. */
export const craftWait = (char, recipe) => {
    const failed = char?.craftFails?.[recipeName(recipe)];
    if (!failed || (Number(char?.skills?.crafting) || 0) > failed.level) return 0;
    const passed = (Number(char?.day) || 1) - failed.day;
    return passed < 0 ? 0 : Math.max(0, RETRY_DAYS - passed);
};

/* Čo si najatý remeselník neprinesie: dielňu a oheň. */
const WORKSHOPS = new Set(['kovarna', 'ohen']);

/* --- Čím sa hádže ---
   Lektvary: Zboží pri nich talent neuvádza, podľa talentov skupiny ich varí
   Alchymista hodom na Léčení. Jed zvládne Travič Řemesly aj Léčením. */
const isPotion = (recipe) => recipe?.Category === 'Lektvary';
/* Čo Zboží nehovorí, ale talenty skupiny áno. Koželuh I: „výroba praků jako Lukař“. */
export const impliedTalent = (recipe) => (isPotion(recipe) ? 'Alchymista' : recipeName(recipe) === 'Prak' ? 'Koželuh' : null);
export const recipeRequirement = (recipe) => {
    const requirement = parseTalentRequirement(recipe?.Talent || recipe?.['Talent/nářadí'] || '');
    const extra = impliedTalent(recipe);
    return extra && !requirement.talents.some(({ name }) => name === extra)
        ? { ...requirement, talents: [...requirement.talents, { name: extra, minRank: 1 }] }
        : requirement;
};
const poisonOf = (recipe, requirement) => (
    requirement.talents.some(({ name }) => name === 'Travič') ? venomOf({ name: recipeName(recipe) }) : null
);
const diceFor = (char, skill) => {
    const { attribute } = SKILLS[skill];
    return {
        skill,
        attribute,
        base: Math.max(0, Number(char?.attributes?.[attribute]?.current) || 0),
        level: Math.max(0, Number(char?.skills?.[skill]) || 0)
    };
};
const rollWith = (char, recipe, poison, wanted) => {
    const skills = isPotion(recipe) ? ['healing'] : poison ? ['crafting', 'healing'] : ['crafting'];
    const options = skills.map(skill => diceFor(char, skill));
    const best = [...options].sort((a, b) => b.base + b.level - a.base - a.level)[0];
    return { ...(options.find(option => option.skill === wanted) || best), skills };
};

/* --- Spracovanie surovín ---
   Kožušina na useň, vlna na látku, ruda na železo. V dielni bez hodu, až dvanásť
   jednotiek za čtvrtden (Příručka str. 165 – 172, stĺpec Čas v Zboží). Koželuh
   a Krejčí to zvládnu aj bez nej: každý ⚔ premení k6 jednotiek a neúspech zničí
   všetko, čo do toho dali. Železo ide bez kovárny po jednej jednotke. Sklo chce
   kovárnu aj hod o 2 ťažší a za čtvrtden je hotové len jedno (`hard`). */
const WORKSHOP_NAMES = {
    kovarna: 'Kovárna', kozeluzna: 'Koželužna', 'krejcovska dilna': 'Krejčovská dílna', krejcovstvi: 'Krejčovská dílna',
    destilerie: 'Destilerie', mlyn: 'Mlýn', pekarna: 'Pekárna'
};
const workshopOf = (tool) => WORKSHOP_NAMES[normalizeSearchText(tool)] || null;
const PER_QUARTER = 12;
const processOf = (recipe, requirement, tools) => {
    const workshop = recipe?.Category === 'Suroviny' ? tools.map(workshopOf).find(Boolean) : null;
    if (!workshop) return null;
    const byBatch = requirement.talents.some(({ name }) => name === 'Koželuh' || name === 'Krejčí');
    const pace = String(recipe?.Čas ?? '').match(/(\d+)\s*\/\s*čtvrtden/);
    const hard = Number(String(recipe?.Poznámky ?? '').match(/úprava\s*[-−–]\s*(\d+)/i)?.[1]) || 0;
    return {
        workshop,
        perQuarter: pace ? Number(pace[1]) : hard ? 1 : PER_QUARTER,
        hard,
        bare: byBatch ? 'batch' : recipeName(recipe) === 'Železo' ? 'single' : null
    };
};

/* Koľko čoho treba na jeden kus. Rovnaká surovina vo viacerých zložkách sa sčíta,
   polovičná náhrada (kosť, pravostříbro v zbroji) si pýta aj pôvodnú surovinu. */
const materialNeeds = (components) => {
    const needs = new Map();
    components.filter(component => !component.manual).forEach(({ usedMaterial, needPerItem, rest }) => {
        [[usedMaterial, needPerItem], ...(rest ? [[rest.material, rest.needPerItem]] : [])].forEach(([material, amount]) => {
            needs.set(material, (needs.get(material) || 0) + amount);
        });
    });
    return needs;
};

/* Farbenie kože (Koželuh III): kožená zbroj s bonusom +1 za postih −2. */
export const DYES = { stealth: 'Plížení', manipulation: 'Manipulace' };
const DYE_PENALTY = 2;

export const planCraft = ({
    char, recipe, catalog, quantity = 1, choices = {}, substitutes = {}, doubles = {}, quality = 0, finish = 'price', dye = null, fuel = null,
    manualOk = {}, pace = 1, hired = false, workshop = null, skill = null, extra = 'potency'
} = {}) => {
    const reasons = [];
    const notes = [];
    // Talent, alebo najatý remeselník v tvrzi: ten vyrobí jeden kus bez hodu.
    const basic = recipeRequirement(recipe);
    // Lukař I vyrobí z kostí aj zbraň nablízko.
    const bones = recipe?.Category === 'Zbraně nablízko' && Object.values(substitutes).some(name => canonicalMaterial(name) === 'Kost');
    const requirement = bones ? { ...basic, talents: [...basic.talents, { name: 'Lukař', minRank: 1 }] } : basic;
    const parsed = parseMaterials(recipe?.Suroviny || recipe?.Zdroj || '');
    const craftsman = craftsmanFor(char, requirement.talents, parsed.map(component => component.options[0].material));
    const byHired = Boolean(hired && craftsman);

    const tools = [...requirement.tools];
    if (!isBlank(recipe?.Nářadí)) {
        splitTopLevel(String(recipe.Nářadí), (source, index) => (source[index] === ',' ? 1 : 0)).forEach(tool => {
            if (!tools.some(existing => normalizeSearchText(existing) === normalizeSearchText(tool))) tools.push(tool);
        });
    }
    // Čo stojí doma, na to sa netreba pýtať. Remeselník má svoje náradie, dielňu nie.
    const ready = new Set(homeWorkshops(char).map(normalizeSearchText));
    const atHome = (tool) => ready.has(normalizeSearchText(workshopOf(tool) || tool));

    const found = processOf(recipe, requirement, tools);
    const home = Boolean(found) && atHome(found.workshop);
    const process = found && { ...found, home, inside: workshop ?? home };
    if (process && !process.inside && (byHired || !process.bare)) reasons.push(`Bez dílny to nejde: ${lowerFirst(process.workshop)}`);

    const auto = byHired || Boolean(process?.inside && !process.hard);
    const poison = process ? null : poisonOf(recipe, requirement);
    // Silnejší jed je jeden kus; pri lektvare a ostatných veciach je každý ⚔ ďalší kus.
    const stronger = Boolean(poison) && !byHired && extra !== 'pieces';
    const wanted = (byHired && !process) || stronger ? 1 : Math.max(1, Math.floor(Number(quantity) || 1));
    const qualityLevel = auto || process || poison ? 0 : Math.min(2, Math.max(0, Math.floor(Number(quality) || 0)));
    const owned = talentRankFor(char, requirement);
    const required = requirement.talents.find(talent => talent.name === owned.name);
    if (requirement.talents.length > 0 && !byHired) {
        const names = requirement.talents.map(talent => (
            talent.minRank > 1 ? `${talent.name} (úroveň ${talent.minRank})` : talent.name
        ));
        if (!owned.name) reasons.push(`Chybí talent: ${names.join(' nebo ')}`);
        else if (required && owned.rank < required.minRank) {
            reasons.push(`Talent ${owned.name} vyžaduje úroveň ${required.minRank} (máš ${owned.rank})`);
        }
    }
    const die = talentDie(owned.rank);
    const talent = { name: owned.name, rank: owned.rank, die, required: requirement.talents };

    // Suroviny
    let modifier = process && !auto ? -process.hard : 0;
    let itemBonus = 0;
    let itemBonusDie = 0;
    const touch = { manipulation: 0, damage: 0, heavier: 1, lighter: 0, easesMove: 0 };
    const usedSubstitutes = [];

    const components = parsed.map((component, index) => {
        const optionIndex = Math.min(Math.max(0, Number(choices[index]) || 0), component.options.length - 1);
        const option = component.options[optionIndex];
        const manual = !option.material;
        let usedMaterial = option.material;
        let substitute = null;
        let needPerItem = option.qty;
        let rest = null;

        const chosen = process ? null : substitutes[index];
        if (chosen && !manual) {
            const substituteName = canonicalMaterial(chosen) || chosen;
            const catalogItem = catalogItemForMaterial(catalog, substituteName);
            const effect = catalogItem ? materialEffect(catalogItem, catalog) : null;
            const fit = effect && fitMaterial(effect, recipe, Boolean(doubles[index]));
            if (!effect || effect.replaces !== option.material) {
                reasons.push(`${sayMaterial(substituteName, true)} nenahrazuje ${sayMaterial(option.material)}`);
            } else if (!fit) {
                reasons.push(misfitText(substituteName, effect, recipe));
            } else {
                usedMaterial = substituteName;
                needPerItem = option.qty * fit.units;
                if (fit.share < 1) rest = { material: option.material, needPerItem: option.qty * (1 - fit.share) };
                const { requiredTalent } = effect;
                if (requiredTalent && charTalentRank(char, requiredTalent.name) < requiredTalent.minRank) {
                    reasons.push(`${sayMaterial(substituteName, true)} vyžaduje ${requiredTalent.name}${requiredTalent.minRank > 1 ? ` (úroveň ${requiredTalent.minRank})` : ''}`);
                }
                const penalty = easedPenalty(char, effect, fit.penalty, owned);
                modifier += fit.rollBonus - penalty;
                itemBonus += fit.itemBonus;
                itemBonusDie = Math.max(itemBonusDie, fit.itemBonusDie);
                touch.manipulation = Math.max(touch.manipulation, fit.manipulation);
                touch.damage += fit.damage;
                touch.heavier = Math.max(touch.heavier, fit.heavier);
                touch.lighter = Math.max(touch.lighter, fit.lighter);
                touch.easesMove = Math.max(touch.easesMove, fit.easesMove);
                if (effect.notes) notes.push(`${substituteName}: ${effect.notes}`);
                substitute = { ...fit, material: substituteName, penalty };
                usedSubstitutes.push(substitute);
            }
        }

        const have = manual ? null : countMaterial(char, usedMaterial);
        if (rest) rest = { ...rest, needTotal: unitsFor(rest.needPerItem, wanted), have: countMaterial(char, rest.material) };
        return {
            index,
            raw: component.raw,
            label: option.label,
            options: component.options,
            optionIndex,
            material: option.material,
            usedMaterial,
            substitute,
            needPerItem,
            needTotal: unitsFor(needPerItem, wanted),
            rest,
            have,
            manual,
            ok: manual ? Boolean(manualOk[index]) : false
        };
    });

    const needByMaterial = materialNeeds(components);
    const enoughFor = (count) => [...needByMaterial.entries()].every(([material, need]) => (
        unitsFor(need, count) <= countMaterial(char, material)
    ));
    const manualReady = components.every(component => !component.manual || component.ok);

    let maxCraftable = 0;
    if (manualReady) {
        for (let count = process && !auto && (process.hard || process.bare === 'single') ? 1 : wanted; count >= 1; count -= 1) {
            if (enoughFor(count)) { maxCraftable = count; break; }
        }
    }

    components.forEach(component => {
        if (component.manual) {
            if (!component.ok) reasons.push(`Potvrď surovinu: ${component.label}`);
            return;
        }
        component.ok = [component.usedMaterial, component.rest?.material].filter(Boolean).reduce((ready, material) => {
            const need = unitsFor(needByMaterial.get(material), 1);
            const have = countMaterial(char, material);
            if (have >= need) return ready;
            const reason = `Chybí surovina: ${sayMaterial(material)} (potřeba ${need}, máš ${have})`;
            if (!reasons.includes(reason)) reasons.push(reason);
            return false;
        }, true);
    });

    // Kvalita z talentu: bonus predmetu, u Krejčího cena alebo ochrana látkovej zbroje.
    const kind = kindForCatalogItem(recipe);
    const wearable = kind === 'armor' || kind === 'helmet';
    const clothArmor = wearable && owned.name === 'Krejčí';
    let priceMultiplier = 1;
    if (qualityLevel > 0) {
        const neededRank = qualityLevel + 1;
        const priceTalent = QUALITY_PRICE_TALENTS.includes(owned.name);
        const bonusTalent = QUALITY_BONUS_TALENTS.includes(owned.name) || (clothArmor && finish === 'armor');
        if (!bonusTalent && !priceTalent) {
            reasons.push(`Kvalitu lze zvýšit jen talentem ${[...QUALITY_BONUS_TALENTS, ...QUALITY_PRICE_TALENTS].join(', ')}`);
        } else if (owned.rank < neededRank) {
            reasons.push(`Kvalita +${qualityLevel} vyžaduje ${owned.name} úrovně ${neededRank}`);
        }
        if (bonusTalent) itemBonus += qualityLevel;
        else if (priceTalent) priceMultiplier = qualityLevel === 1 ? 2 : 4;
        modifier -= bonusTalent && clothArmor ? 2 * qualityLevel : qualityLevel;
    }

    const canDye = wearable && !process && charTalentRank(char, 'Koželuh') >= 3
        && components.some(component => /useň|kůže/i.test(component.usedMaterial || ''));
    const dyed = !auto && canDye && DYES[dye] ? dye : null;
    if (dyed) modifier -= DYE_PENALTY;

    // Palivo pomáha každému hodu na výrobu; pri koži a vlne nemá čo hriať.
    const fuelable = !auto && process?.bare !== 'batch';
    let fuelInfo = null;
    if (fuel && fuelable) {
        const fuelName = canonicalMaterial(fuel) || fuel;
        const catalogItem = catalogItemForMaterial(catalog, fuelName);
        const effect = catalogItem ? parseMaterialEffect(catalogItem) : null;
        const available = countMaterial(char, fuelName);
        if (!effect || !effect.fuel) reasons.push(`${fuelName} není palivo`);
        else if (available < 1) reasons.push(`Chybí palivo: ${lowerFirst(fuelName)}`);
        else {
            modifier += effect.rollBonus;
            fuelInfo = { material: fuelName, bonus: effect.rollBonus, available };
        }
    }

    const extraTime = auto || process || EXTRA_TIME[pace] === undefined ? 1 : Number(pace);
    modifier += EXTRA_TIME[extraTime];

    // Vlastnosť + dovednosť (+1 za k6 talentu) ± modifikátor, artefaktová kocka talentu.
    // Pod nulou sa z postihu stávajú záporné kocky (Příručka str. 47).
    const roll = rollWith(char, recipe, poison, skill);
    const total = roll.level + (die === 6 ? 1 : 0) + modifier;
    const dice = {
        base: roll.base,
        skill: Math.max(0, total),
        negative: Math.max(0, -total),
        // Krejčovská dílna v tvrzi: vybavenie +2 k šitiu.
        gear: requirement.talents.some(({ name }) => name === 'Krejčí') && stands(homeOf(char), 'tailorShop') ? 2 : 0,
        d8: die === 8 ? 1 : 0,
        d10: die === 10 ? 1 : 0,
        d12: die === 12 ? 1 : 0
    };

    const timeMultiplier = QUALITY_TIME[qualityLevel] * extraTime;
    const baseTime = isBlank(recipe?.Čas) ? '' : craftTime(recipe.Čas);
    const slower = [qualityLevel > 0 ? 'kvalita' : '', extraTime > 1 ? 'víc času' : ''].filter(Boolean).join(', ');
    const timeText = process
        ? counted(process.inside ? Math.ceil(Math.max(1, maxCraftable) / process.perQuarter) : 1, ['čtvrtden', 'čtvrtdny', 'čtvrtdnů'])
        : baseTime ? [baseTime, timeMultiplier > 1 ? `× ${timeMultiplier} (${slower})` : ''].filter(Boolean).join(' ') : '';

    if (parsed.length === 0 && isBlank(recipe?.Suroviny) && isBlank(recipe?.Zdroj)) notes.push('Recept nemá suroviny.');

    const isWorkshop = (tool) => Boolean(process) && workshopOf(tool) === process.workshop;
    return {
        canCraft: reasons.length === 0 && maxCraftable >= 1,
        reasons,
        talent,
        tools: tools.filter(tool => !atHome(tool) && !isWorkshop(tool) && (!byHired || WORKSHOPS.has(normalizeSearchText(tool)))),
        workshops: tools.filter(tool => atHome(tool) && !isWorkshop(tool)),
        craftsman,
        auto,
        process,
        poison: poison && { type: poison.type, stronger },
        roll: { skill: roll.skill, attribute: roll.attribute, skills: roll.skills },
        components,
        maxCraftable,
        quantity: wanted,
        quality: qualityLevel,
        finish: clothArmor && finish === 'armor' ? 'armor' : 'price',
        clothArmor,
        canDye,
        dye: dyed,
        substitutes: usedSubstitutes,
        fuel: fuelInfo,
        dice,
        modifier,
        itemBonus,
        itemBonusDie,
        touch,
        fuelable,
        priceMultiplier,
        timeText,
        timeMultiplier,
        pace: extraTime,
        wait: auto || process ? 0 : craftWait(char, recipe),
        notes
    };
};

/* --- Výsledok hodu --- */

/* Odoberie z batohu jednotky suroviny naprieč stohmi; minutý stoh zmizne
   (batoh je obyčajný zoznam bez prázdnych riadkov). */
export const consumeMaterial = (inventory, material, units) => {
    let remaining = units;
    const next = inventory.flatMap(item => {
        if (isEmptyItem(item)) return [];
        if (remaining <= 0 || canonicalMaterial(item.name) !== material) return [item];
        const qty = itemQty(item);
        const used = Math.min(qty, remaining);
        remaining -= used;
        return qty - used > 0 ? [{ ...item, qty: qty - used }] : [];
    });
    return { inventory: next, consumed: units - remaining };
};

/* Zaplatí surovinou: najprv z batohu, zvyšok zo skladu tvrze. */
export const spendMaterial = (char, material, units) => {
    const { inventory, consumed } = consumeMaterial(char?.inventory || [], material, units);
    const hold = homeOf(char);
    const stored = Math.min(units - consumed, Math.floor(Number(hold?.stores?.[material]) || 0));
    return {
        char: { ...char, inventory, ...(stored > 0 ? { stronghold: addStores(hold, { [material]: -stored }) } : {}) },
        consumed: consumed + Math.max(0, stored)
    };
};

const formatBonus = (template, number) => (
    String(template ?? '').trim().startsWith('+') || String(template ?? '').trim() === '' ? `${number >= 0 ? '+' : ''}${number}` : String(number)
);

const addToValue = (value, amount, plus) => {
    const current = parseGearValue(value);
    if (current === null) {
        if (String(value ?? '').trim() === '' || isBlank(value)) return plus ? `+${amount}` : String(amount);
        return null;
    }
    return plus ? formatBonus(value, current + amount) : String(current + amount);
};

/* Jed má účinnosť 3 a každý ⚔ navyše ju zvýši o bod (talent Travič); každý bod
   zdvojnásobí cenu (Zboží). */
const BASE_POTENCY = 3;
const poisonItem = (recipe, type, potency) => {
    const base = itemFromCatalog(recipe);
    if (potency <= BASE_POTENCY) return base;
    return {
        ...base,
        catalogId: null,
        name: `${getPoisonType(type).label} (účinnost ${potency})`,
        price: base.price?.value ? { ...base.price, value: base.price.value * 2 ** (potency - BASE_POTENCY) } : base.price
    };
};

const addProperty = (properties, text) => [properties, text].filter(Boolean).join(', ');
/* „MRŠTNOST -2“ → „MRŠTNOST -1“; z −1 neostane nič. */
const easeMove = (properties, amount) => String(properties || '').split(/,\s*/).flatMap(part => {
    const [, name, value] = part.match(/^(mrštnost)\s*[-−]\s*(\d+)$/i) || [];
    if (!name) return part ? [part] : [];
    return Number(value) > amount ? [`${name} -${Number(value) - amount}`] : [];
}).join(', ');

/* Hotový kus: bonus, zranenie, váha a vlastnosti z materiálu, kvality a farby. */
export const craftedItem = (recipe, plan, hits = 1) => {
    if (plan.poison?.stronger) return poisonItem(recipe, plan.poison.type, BASE_POTENCY - 1 + hits);
    const base = itemFromCatalog(recipe);
    const noteParts = plan.substitutes.map(sub => sayMaterial(sub.material));
    if (plan.quality > 0) noteParts.push(`kvalita +${plan.quality}`);
    const item = { ...base };
    const bonus = plan.itemBonus;
    if (bonus) {
        const tool = item.kind === 'gear' ? parseToolBonus(recipe?.Účinek || recipe?.Efekt) : null;
        if (item.kind === 'weapon') {
            const next = addToValue(item.bonus, bonus, true);
            if (next !== null) { item.bonus = next; item.bonusMax = next; } else noteParts.push(`bonus +${bonus}`);
        } else if (usesRating(item)) {
            const next = addToValue(item.rating, bonus, false);
            if (next !== null) { item.rating = next; item.ratingMax = next; } else noteParts.push(`zbroj +${bonus}`);
        } else if (tool) {
            // Lepší nástroj: číslo v bonuse má prednosť pred tým zo Zboží.
            item.bonus = String(tool.bonus + bonus);
            item.bonusMax = item.bonus;
        } else {
            noteParts.push(`bonus +${bonus}`);
        }
    }
    const { manipulation, damage, heavier, lighter, easesMove } = plan.touch;
    if (damage) {
        const next = addToValue(item.damage, damage, false);
        if (next !== null) item.damage = next; else noteParts.push(`zranění +${damage}`);
    }
    if (heavier > 1 || lighter) item.weight = Math.max(0, item.weight * heavier - lighter);
    if (easesMove) item.properties = easeMove(item.properties, easesMove);
    const charm = manipulation + (plan.dye === 'manipulation' ? 1 : 0);
    if (charm) item.properties = addProperty(item.properties, `${DYES.manipulation} +${charm}`);
    if (plan.dye === 'stealth') item.properties = addProperty(item.properties, `${DYES.stealth} +1`);
    if (plan.dye) noteParts.push('barvená kůže');
    if (plan.itemBonusDie) item.properties = addProperty(item.properties, `artefaktová kostka k${plan.itemBonusDie}`);
    if (plan.priceMultiplier > 1) {
        if (item.price?.value) item.price = { ...item.price, value: item.price.value * plan.priceMultiplier };
        noteParts.push(`cena ×${plan.priceMultiplier}`);
    }
    if (noteParts.length > 0) {
        const traits = plan.substitutes.map(sub => MATERIAL_TRAITS[sub.material]).filter(Boolean);
        const note = [`Vyrobeno: ${noteParts.join(', ')}`, ...traits].join('. ');
        item.notes = item.notes ? `${item.notes}; ${note}` : note;
    }
    return item;
};

/* Pokusy o výrobu, ktoré sa nepodarili a ešte bránia ďalšiemu. */
const rememberFail = (char, recipe, failed) => {
    const day = Number(char?.day) || 1;
    const name = recipeName(recipe);
    const kept = Object.entries(char?.craftFails || {}).filter(([id, entry]) => id !== name && day - entry.day < RETRY_DAYS);
    if (failed) kept.push([name, { day, level: Number(char?.skills?.crafting) || 0 }]);
    return Object.fromEntries(kept);
};

const rollMany = (count, random) => Array.from({ length: count }, () => rollDie(6, random)).reduce((sum, value) => sum + value, 0);

/* Zapíše výsledok hodu: spotrebuje suroviny (a palivo), pridá výrobky do batohu.
   Nevydarený pokus zničí suroviny na jeden kus (Příručka str. 52), pri spracovaní
   bez dielne celú dávku. V dielni sa nehádže a vyjde všetko.
   Vstupná postava sa nemení. */
export const applyCraftResult = ({ char, plan, recipe, successes, random } = {}) => {
    // Prázdne riadky sa zahodia, aby putInInventory výrobky pridal na koniec.
    let next = { ...char, inventory: (char?.inventory || []).filter(item => !isEmptyItem(item)) };
    const consumed = [];
    const take = (material, units) => {
        const spent = spendMaterial(next, material, units);
        next = spent.char;
        return spent.consumed;
    };
    const hits = Math.max(0, Math.floor(Number(successes) || 0));
    const most = plan?.maxCraftable || 0;
    const batch = Boolean(plan?.process) && !plan.auto && plan.process.bare === 'batch';
    const pieces = plan?.process && plan.auto ? most : batch ? rollMany(hits, random) : hits;
    const crafted = hits >= 1 ? Math.min(pieces, most) : 0;

    const used = crafted || (batch ? most : Math.min(1, most));
    if (used > 0) {
        materialNeeds(plan.components).forEach((need, material) => {
            consumed.push({ material, units: take(material, unitsFor(need, used)) });
        });
        plan.components.filter(component => component.manual).forEach(component => {
            consumed.push({ material: null, label: component.label, units: unitsFor(component.needPerItem, used), manual: true });
        });
    }

    // Palivo sa spáli vždy, aj pri neúspechu.
    if (plan?.fuel?.material) {
        const burned = take(plan.fuel.material, 1);
        if (burned > 0) consumed.push({ material: plan.fuel.material, units: burned, fuel: true });
    }

    next = { ...next, craftFails: rememberFail(char, recipe, crafted === 0 && !plan?.process) };
    const hold = homeOf(next);
    let item = null;
    // Čo sa spracovalo v dielni tvrze, tam aj ostane.
    const material = plan?.process?.home && plan.process.inside && hold ? canonicalMaterial(recipeName(recipe)) : null;
    if (material && crafted) next = { ...next, stronghold: addStores(hold, { [material]: crafted }) };
    for (let count = 0; count < (material ? 0 : crafted); count += 1) {
        item = craftedItem(recipe, plan, hits);
        next = putInInventory(next, createItem({ ...item, id: undefined, qty: 1 })).char;
    }

    const name = item?.name || recipe?.Předmět || recipe?.name || '';
    const consumedText = consumed
        .filter(entry => !entry.manual)
        .map(entry => `${entry.units}× ${sayMaterial(entry.material)}`)
        .join(', ');
    // Čas na kus × počet vyrobených kusov (appka čas sama neposúva).
    const timeText = plan?.timeText ? `${plan.timeText}${crafted > 1 && !plan.process ? ` × ${crafted} ks` : ''}` : '';
    const message = crafted > 0
        ? [`Vyrobeno ${crafted}× ${name}${material ? ', je ve skladu' : ''}.`, consumedText ? `Spotřebováno: ${consumedText}.` : '', timeText ? `Čas: ${timeText}.` : '']
            .filter(Boolean).join(' ')
        : [`${name}: nepovedlo se.`, consumedText ? `Přišlo nazmar: ${consumedText}.` : ''].filter(Boolean).join(' ');

    return { char: next, crafted, consumed, item, message, timeText };
};
