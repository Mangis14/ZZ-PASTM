/* Čo talent robí po hode – vety k výsledku. Text drží znenie skupiny. */
import { getTalentRank } from '../utils/talents.js';
import { talentName, toRoman } from './talentBonuses.js';

const attack = (test) => ({ kind, traits }) => kind === 'attack' && test(traits);
const skill = (id, activities) => ({ kind, skill: rolled, activity }) => kind === 'skill' && rolled === id && (!activity || activities.includes(activity));
const heavyMelee = attack(traits => traits.heavy && traits.melee);
const bluntMelee = attack(traits => traits.blunt && traits.melee);
const staffWork = ({ kind, traits, action }) => traits.staff && (kind === 'parry' || ['disarm', 'shove'].includes(action));

const NOTES = [
    { talent: 'kladivar', rank: 2, when: bluntMelee, text: 'zásah dá aspoň 1 zranění, i kdyby ho zbroj celý zastavila.' },
    { talent: 'kladivar', rank: 4, when: bluntMelee, text: 'soupeři platí jen polovina ⚔ ze zbroje.' },
    { talent: 'harpunar', rank: 2, when: attack(traits => traits.spearThrown), text: 'zraněný cíl krvácí. Na začátku každého kola ztratí 1 Sílu, dokud ho někdo neošetří.' },
    { talent: 'sekernik', rank: 2, when: attack(traits => traits.axe && !traits.thrown), text: 'zranění je rovnou i kritické. Neplatí na zvířata a nestvůry.' },
    { talent: 'rychlostrelec', rank: 2, when: attack(traits => traits.bow), text: 'k výstřelu můžeš zároveň běžet.' },
    { talent: 'bojovnik_s_tezkou_zbrani', rank: 2, when: heavyMelee, text: ({ traits }) => `soupeř má k odražení −${traits.twoHanded ? 2 : 1}.` },
    { talent: 'bojovnik_s_tezkou_zbrani', rank: 3, when: heavyMelee, text: 'zbroj cíle utrpí o 1 poškození víc.' },
    { talent: 'bojovnik_s_tezkou_zbrani', rank: 4, when: heavyMelee, text: 'čím soupeř odrážel, to ztratí 1 za každou tvou ☠.' },
    { talent: 'bojovnik_s_holi', rank: 2, when: staffWork, text: 'úspěchy navíc můžou soupeře zranit.' },
    { talent: 'intuitivni', rank: 1, when: skill('insight', ['readPeople']), text: 'každý další ⚔ prozradí motiv, minulost nebo co skrývá.' },
    { talent: 'ostry_jazycek', rank: 1, when: skill('manipulation', ['insult']), text: 'při urážce je každý další ⚔ zranění Osobnosti.' },
    { talent: 'desivy', rank: 1, when: skill('manipulation', ['threaten']), text: 'po výhrůžce po tobě soupeř nemůže nic chtít.' }
];

export const talentNotes = (char, ctx) => NOTES
    .filter(note => getTalentRank(char, note.talent) >= note.rank && note.when(ctx))
    .map(note => `${talentName(note.talent)} ${toRoman(note.rank)}: ${typeof note.text === 'function' ? note.text(ctx) : note.text}`);

/* Čo má o tebe vedieť soupeř, keď ťa chce zhodiť, odzbrojiť alebo prehovoriť. */
export const guardNotes = (char, held = []) => {
    const stance = getTalentRank(char, 'pevny_postoj');
    const grip = getTalentRank(char, 'pevny_stisk');
    const big = held.some(traits => traits.twoHanded);
    const small = held.some(traits => !traits.twoHanded);
    const cost = [small && `${grip + 1} ⚔`, big && `${grip + 2} ⚔${small ? ' u obouruční zbraně' : ''}`].filter(Boolean).join(', ');
    return [
        stance === 1 && 'Povalit tě stojí 2 ⚔.',
        stance >= 2 && 'Povalit tě nejde.',
        (grip === 1 || grip === 2) && cost && `Odzbrojit tě stojí ${cost}.`,
        grip >= 3 && (grip >= 4 && big && held.length > 1 ? 'Obouruční zbraň v jedné ruce ti vyrazí za 2 ⚔, jinak tě odzbrojit nejde.' : 'Odzbrojit tě nejde.'),
        getTalentRank(char, 'zasadovy') >= 3 && 'Zmanipulovat tě nejde.'
    ].filter(Boolean);
};
