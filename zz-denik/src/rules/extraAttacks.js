/* Útoky, ktoré dávajú talenty nad rámec bežného seknutia a bodnutia: druhá
   ruka, úder štítom, zákeřný útok, hbité prsty a nastavená kopija. Vracia
   hotové ponuky pre obrazovku boja; `will` je cena, platí sa pri hode. */
import { SOURCE } from './sources.js';
import { attackTypesFor, weaponTraits } from './weapons.js';
import { isEmptyItem } from '../utils/gear.js';
import { getTalentRank } from '../utils/talents.js';

const armed = (char) => (char?.weapons || [])
    .map((weapon, index) => ({ weapon, index, traits: weaponTraits(weapon) }))
    .filter(({ weapon, traits }) => !isEmptyItem(weapon) && traits.melee);

/* Štít ako zbraň: tupá rana, 1 zranenie, kocky má podľa svojho stavu. */
export const shieldAsWeapon = (shield) => ({
    id: shield.id, name: shield.name, kind: 'weapon', bonus: shield.rating, damage: '1', range: 'Paže', hands: '1', properties: 'tupá', weight: shield.weight
});

const PACE = { slow: 'dlouhá akce', fast: 'krátká akce', free: 'zdarma' };

/* once = kľúč do round.extras, aby sa ponuka v tom istom kole neopakovala. */
export const extraAttacks = (char, round = {}) => {
    const rank = (id) => getTalentRank(char, id);
    const used = round.extras || {};
    const list = [];
    const offer = (entry) => list.push({ ...entry, hint: [PACE[entry.speed], entry.hint].filter(Boolean).join(', '), used: Boolean(entry.once && used[entry.once]) });
    const melee = armed(char);

    const dual = rank('obouruky');
    const oneHanded = melee.filter(({ traits }) => !traits.twoHanded);
    if (dual > 0 && oneHanded.length > 1) {
        const fitting = oneHanded.filter(({ traits }) => (dual === 1 ? traits.light : !traits.heavy));
        // Prvá zbraň je hlavná; vo vedľajšej ruke je tá ďalšia.
        const second = fitting.length > 1 ? fitting.filter(({ index }) => index !== oneHanded[0].index) : fitting;
        second.forEach(({ weapon, index }) => offer({
            id: `offhand-${index}`, name: `Druhou rukou: ${weapon.name}`, icon: 'Swords', weaponIndex: index, attack: attackTypesFor(weapon)[0], speed: 'fast', once: 'offhand',
            hint: dual < 3 ? 'postih −2' : '',
            modifiers: [
                ...(dual < 3 ? [{ id: 'offhand', label: `Obouruký ${dual === 1 ? 'I' : 'II'}`, value: -2, on: true, locked: true, source: SOURCE.talent, hint: 'vedlejší ruka' }] : []),
                ...(dual >= 4 ? [{ id: 'offhand-damage', label: 'Obouruký IV', value: 0, damage: 1, on: true, source: SOURCE.talent, hint: 'stejný cíl jako hlavní zbraň' }] : [])
            ]
        }));
        if (dual >= 4 && rank('dykar') >= 2) {
            oneHanded.filter(({ traits }) => traits.knife).slice(-1).forEach(({ weapon, index }) => offer({
                id: `knife-${index}`, name: `Bodnout navíc: ${weapon.name}`, icon: 'Stab', weaponIndex: index, attack: 'stab', speed: 'free', once: 'knife', hint: 'jednou za kolo'
            }));
        }
    }

    const bearer = rank('stitonos');
    if (bearer >= 2 && !isEmptyItem(char?.shield)) {
        const free = bearer >= 4 && !used.bash;
        offer({ id: 'bash', name: 'Seknout štítem', icon: 'Shield', weapon: shieldAsWeapon(char.shield), gearTarget: { slot: 'shield' }, attack: 'slash', speed: free ? 'free' : 'fast', extra: 'bash', hint: 'tupá rána, 1 zranění' });
    }

    const sneak = rank('zakernik');
    if (sneak > 0) {
        melee.filter(({ traits }) => traits.light).slice(0, 2).forEach(({ weapon, index }) => offer({
            id: `sneak-${index}`, name: `Zákeřný útok: ${weapon.name}`, icon: 'Ghost', weaponIndex: index, attack: attackTypesFor(weapon)[0], skill: 'sleightOfHand', speed: null,
            hint: 'ze zálohy Zlodějinou, zbroj neplatí',
            notes: [
                'Zákeřník I: zbroj cíle neplatí.',
                sneak >= 2 && 'Zákeřník II: zraněný cíl v příštím kole nepromluví ani neuteče.',
                sneak >= 3 && 'Zákeřník III: zraněný cíl hází Výdrží proti tvým ⚔. Neuspěje a je vyřazený s kritickým zraněním. Neplatí na nestvůry.'
            ].filter(Boolean)
        }));
    }

    // Cesta šikovnosti II: ľahká zbraň na blízko alebo vrhacia, Zlodějina za 1 Vůli.
    if (rank('path_of_dexterity') >= 2) {
        (char?.weapons || [])
            .map((weapon, index) => ({ weapon, index, traits: weaponTraits(weapon) }))
            .filter(({ weapon, traits }) => !isEmptyItem(weapon) && (traits.thrown || (traits.melee && traits.light)))
            .forEach(({ weapon, index }) => offer({
                id: `nimble-${index}`, name: `Hbité prsty: ${weapon.name}`, icon: 'Stab', weaponIndex: index, attack: attackTypesFor(weapon)[0], skill: 'sleightOfHand', speed: null,
                path: 'path_of_dexterity', will: 1, hint: '1 Vůle, útok Zlodějinou'
            }));
    }

    const spearman = rank('kopinik');
    if (spearman >= 2) {
        melee.filter(({ traits }) => traits.spear).slice(0, 1).forEach(({ weapon, index }) => offer({
            id: 'brace', name: 'Nastavené kopí', icon: 'Arrow', weaponIndex: index, attack: attackTypesFor(weapon).includes('stab') ? 'stab' : 'slash', speed: spearman >= 4 ? 'fast' : 'slow', once: 'brace',
            hint: 'když k tobě soupeř přiskočí, i mimo pořadí'
        }));
    }
    return list;
};
