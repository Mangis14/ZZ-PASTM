/* Magické talenty povolání (Příručka str. 64–72). Dokument talentov skupiny ich
   nemení, školy a kúzla sú podľa vašich dokumentov v priečinku Kouzla.
   `school` je názov školy v katalógu kúziel. */
const ranks = (school) => [1, 2, 3].map(rank => ({
    rank,
    description: rank === 1
        ? `Umíš sesílat kouzla 1. stupně ze školy ${school} a obecná kouzla 1. stupně.`
        : `Umíš sesílat kouzla do ${rank}. stupně ze školy ${school} a obecná kouzla do ${rank}. stupně.`
}));

export const MAGIC_TALENTS = [
    { id: 'cesta_leceni', name: 'Cesta léčení', profession: 'Druid', school: 'Léčení', magic: true, description: 'Povoláním léčit: síly přírody hojí zraněné i ztracené duše.', ranks: ranks('Léčení') },
    { id: 'cesta_promeny', name: 'Cesta proměny', profession: 'Druid', school: 'Proměna', magic: true, description: 'Jsi zajedno s šelmami světa a umíš si vzít jejich vlastnosti i podobu.', ranks: ranks('Proměna') },
    { id: 'cesta_jasnovidectvi', name: 'Cesta jasnovidectví', profession: 'Druid', school: 'Jasnovidnost', magic: true, description: 'Vidíš za hranice zraku – co se stalo a co se teprve stane.', ranks: ranks('Jasnovidnost') },
    { id: 'cesta_ledu', name: 'Cesta ledu', profession: 'Druid', school: 'Led', magic: true, description: 'Čerpáš sílu ze zmrzlé země. Pomůckou všech kouzel je kus ledu nebo hrst sněhu.', ranks: ranks('Led') },
    { id: 'cesta_krve', name: 'Cesta krve', profession: 'Kouzelník', school: 'Krev', magic: true, description: 'Krev je tvůj nástroj i zdroj moci.', ranks: ranks('Krev') },
    { id: 'cesta_smrti', name: 'Cesta smrti', profession: 'Kouzelník', school: 'Smrt', magic: true, description: 'Mluvíš s mrtvými a poroučíš neklidným.', ranks: ranks('Smrt') },
    { id: 'cesta_symbolu', name: 'Cesta symbolů', profession: 'Kouzelník', school: 'Symbolismus', magic: true, description: 'Kreslíš a tesáš znamení, která ovládají mysl.', ranks: ranks('Symbolismus') },
    { id: 'cesta_kamene', name: 'Cesta kamene', profession: 'Kouzelník', school: 'Kámenpěvec', magic: true, description: 'Zpíváš kameni a kámen ti odpovídá.', ranks: ranks('Kámenpěvec') }
];

export const GENERAL_SCHOOL = 'Obecná';

const normalize = (value) => String(value || '')
    .toLocaleLowerCase('cs')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-\s]+/g, '_');

/* Staršie postavy môžu mať talent s iným id alebo ručne napísaným názvom. */
const SCHOOL_PATTERNS = [
    [/leceni|healing/, 'Léčení'],
    [/promen|tvarozmen|shifting/, 'Proměna'],
    [/jasnov|jasnozr|zraku|sight/, 'Jasnovidnost'],
    [/(^|_)(ledu?|ice)(_|$)/, 'Led'],
    [/krve|krvav|blood/, 'Krev'],
    [/smrti|death/, 'Smrt'],
    [/symbol|znameni|signs/, 'Symbolismus'],
    [/kamen|stone/, 'Kámenpěvec']
];

export const schoolForTalent = (talent) => {
    if (!talent) return null;
    const known = MAGIC_TALENTS.find(item => item.id === talent.id);
    if (known) return known.school;
    if (talent.school) return talent.school;
    const id = normalize(talent.id);
    const name = normalize(talent.name);
    if (!/^(cesta|path)/.test(id) && !/^(cesta|path)/.test(name)) return null;
    // Cesta stálosti, cesta šelmy a pod. nie sú magické – školy majú vlastné slová.
    return SCHOOL_PATTERNS.find(([pattern]) => pattern.test(id) || pattern.test(name))?.[1] || null;
};
