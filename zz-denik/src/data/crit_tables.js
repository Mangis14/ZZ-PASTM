/* Kritické zranenia podľa Příručky (str. 196–200).

   Riadok: min–max na k66, účinok, liečenie, smrteľnosť, limit a poznámka pre
   hráča. Strojovo čitateľné časti:
   - mods: postihy k dovednostiam/vlastnostiam počas liečenia
   - rules: twoHanded = obojručné zbrane sa nedajú použiť, slowRun = BĚH je
     dlouhá akce, prone = nehybný
   - hurts: hod na tieto dovednosti stojí 1 zranenie Síly
   - healPenalty: postih k hodu na LÉČENÍ, ktorý má zachrániť život
   - disease: nakažlivosť choroby */
const DEATH = 'OKAMŽITÁ SMRT';

const row = (min, max, effect, heal, note, extra = {}) => ({
    min, max, effect, heal, note, lethal: 'Ne', mods: [], rules: [], hurts: [], ...extra
});
const lethal = (limit, extra = {}) => ({ lethal: 'Ano', limit, ...extra });
const death = (min, max, effect, note) => row(min, max, effect, '-', note, { lethal: DEATH });
const skill = (id, value) => ({ skill: id, value });
const attribute = (id, value) => ({ attribute: id, value });

const TWO_HANDED = 'Nelze používat obouruční zbraně';
const SLOW_RUN = 'Běh je dlouhá akce';

export const CRIT_TABLES = {
    slash: {
        title: 'Řezná rána', short: 'Řezná', attribute: 'strength',
        ranges: [
            row(11, 12, 'Krvácející čelo', '-', 'Žádný další efekt'),
            row(13, 14, 'Useknutý nos', 'k6 dní', '-1 Manipulace', { mods: [skill('manipulation', -1)] }),
            row(15, 16, 'Useknutý prst', 'k6 dní', TWO_HANDED, { rules: ['twoHanded'] }),
            row(21, 22, 'Useknutý prst na noze', '2k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(23, 24, 'Krvácející stehno', 'k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(25, 26, 'Rozseknutá pusa', 'k6 dní', '-2 Manipulace', { mods: [skill('manipulation', -2)] }),
            row(31, 32, 'Přeseknutá šlacha', '2k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(33, 34, 'Zraněné rameno', '2k6 dní', TWO_HANDED, { rules: ['twoHanded'] }),
            row(35, 36, 'Useknuté ucho', 'k6 dní', '-1 Ostražitost', { mods: [skill('scouting', -1)] }),
            row(41, 42, 'Rozseknuté oko', '2k6 dní', '-2 Střelba a Ostražitost', { mods: [skill('marksmanship', -2), skill('scouting', -2)] }),
            row(43, 44, 'Probodnutá plíce', 'k6 dní', '-2 Výdrž a Mrštnost', lethal('k6 dní', { mods: [skill('endurance', -2), skill('move', -2)] })),
            row(45, 46, 'Useknuté chodidlo', 'Trvalé', SLOW_RUN, lethal('k6 dní', { rules: ['slowRun'] })),
            row(51, 52, 'Krvácející břicho', 'k6 dní', '1 zranění při každém hodu na Svaly, Mrštnost a Boj zblízka', lethal('k6 hodin', { hurts: ['might', 'move', 'melee'] })),
            row(53, 54, 'Roztržená střeva', '2k6 dní', 'Choroba s nakažlivostí 6', lethal('k6 hodin', { disease: 6 })),
            row(55, 56, 'Useknutá ruka', 'Trvalé', TWO_HANDED, lethal('k6 hodin', { rules: ['twoHanded'], healPenalty: -1 })),
            row(61, 62, 'Useknutá noha', 'Trvalé', SLOW_RUN, lethal('k6 hodin', { rules: ['slowRun'], healPenalty: -1 })),
            row(63, 64, 'Rozseknutý krk', 'k6 dní', '-2 Výdrž', lethal('k6 směn', { mods: [skill('endurance', -2)], healPenalty: -1 })),
            death(65, 65, 'Rozštíplá lebka', 'Umíráš na místě.'),
            death(66, 66, 'Useknutá hlava', 'Hlava opustila tělo.')
        ]
    },
    blunt: {
        title: 'Tupá rána', short: 'Tupá', attribute: 'strength',
        ranges: [
            row(11, 12, 'Omráčený', '-', 'Žádný další efekt'),
            row(13, 14, 'Vyražený dech', '-', 'Žádný další efekt'),
            row(15, 16, 'Otřes mozku', 'k6 dní', '-2 Ostražitost', { mods: [skill('scouting', -2)] }),
            row(21, 22, 'Zlomený nos', 'k6 dní', '-1 Manipulace', { mods: [skill('manipulation', -1)] }),
            row(23, 24, 'Zlomené prsty', 'k6 dní', TWO_HANDED, { rules: ['twoHanded'] }),
            row(25, 26, 'Zlomené prsty na nohou', 'k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(31, 33, 'Vyražené zuby', 'k6 dní', '-1 Manipulace', { mods: [skill('manipulation', -1)] }),
            row(34, 36, 'Rána do rozkroku', 'k6 dní', '1 zranění při každém hodu na Mrštnost a Boj zblízka', { hurts: ['move', 'melee'] }),
            row(41, 43, 'Zlomená žebra', '2k6 dní', '-2 Mrštnost a Boj zblízka', { mods: [skill('move', -2), skill('melee', -2)] }),
            row(44, 45, 'Zlomená ruka', '2k6 dní', TWO_HANDED, { rules: ['twoHanded'] }),
            row(46, 51, 'Zlomená noha', '2k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(52, 53, 'Podlité oko', '2k6 dní', '-2 Střelba a Ostražitost', { mods: [skill('marksmanship', -2), skill('scouting', -2)] }),
            row(54, 55, 'Rozdrcené chodidlo', '3k6 dní', SLOW_RUN, lethal('k6 dní', { rules: ['slowRun'] })),
            row(56, 61, 'Rozdrcený loket', 'Trvalé', TWO_HANDED, lethal('k6 dní', { rules: ['twoHanded'] })),
            row(62, 63, 'Rozdrcené koleno', 'Trvalé', SLOW_RUN, lethal('k6 dní', { rules: ['slowRun'] })),
            row(64, 64, 'Přeražený vaz', '3k6 dní', 'Ochrnutí od krku dolů. Bez ošetření je trvalé.', { rules: ['prone'], permanentUnlessTreated: true }),
            death(65, 66, 'Rozdrcená lebka', 'Tady tvé dobrodružství končí.')
        ]
    },
    stab: {
        title: 'Bodná rána', short: 'Bodná', attribute: 'strength',
        ranges: [
            row(11, 13, 'Propíchnuté ucho', '-', 'Žádný další efekt'),
            row(14, 16, 'Probodnuté chodidlo', 'k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(21, 23, 'Probodnutá dlaň', 'k6 dní', TWO_HANDED, { rules: ['twoHanded'] }),
            row(24, 26, 'Propíchlá tvář', 'k6 dní', '-1 Manipulace', { mods: [skill('manipulation', -1)] }),
            row(31, 33, 'Probodnuté stehno', '2k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(34, 34, 'Přetržená šlacha', '3k6 dní', SLOW_RUN, { rules: ['slowRun'] }),
            row(35, 41, 'Probodnuté rameno', '2k6 dní', TWO_HANDED, { rules: ['twoHanded'] }),
            row(42, 43, 'Píchnutí do oka', '2k6 dní', '-2 Střelba a Ostražitost', { mods: [skill('marksmanship', -2), skill('scouting', -2)] }),
            row(44, 45, 'Probodnutý rozkrok', '2k6 dní', '1 zranění při každém hodu na Mrštnost a Boj zblízka', { hurts: ['move', 'melee'] }),
            row(46, 51, 'Probodnutá plíce', 'k6 dní', '-2 Výdrž a Mrštnost', lethal('k6 dní', { mods: [skill('endurance', -2), skill('move', -2)] })),
            row(52, 54, 'Krvácející břicho', 'k6 dní', '1 zranění při každém hodu na Svaly, Mrštnost a Boj zblízka', lethal('k6 hodin', { hurts: ['might', 'move', 'melee'] })),
            row(55, 56, 'Roztržená střeva', '2k6 dní', 'Choroba s nakažlivostí 6', lethal('k6 hodin', { disease: 6 })),
            row(61, 61, 'Přeseknutá tepna v ruce', 'k6 dní', TWO_HANDED, lethal('k6 minut', { rules: ['twoHanded'], healPenalty: -1 })),
            row(62, 62, 'Přeseknutá tepna v noze', 'k6 dní', SLOW_RUN, lethal('k6 minut', { rules: ['slowRun'], healPenalty: -1 })),
            row(63, 63, 'Probodnutý krk', '2k6 dní', '-2 Výdrž', lethal('k6 směn', { mods: [skill('endurance', -2)], healPenalty: -1 })),
            death(64, 64, 'Proťatá lebka', 'Umíráš na místě.'),
            death(65, 66, 'Probodnuté srdce', 'Srdce ti udeřilo naposledy.')
        ]
    },
    horror: {
        title: 'Hrůza', short: 'Hrůza', attribute: 'wits',
        ranges: [
            row(11, 16, 'Chvění', 'k6 dní', '-1 ke všem hodům na Obratnost', { mods: [attribute('agility', -1)] }),
            row(21, 21, 'Bílé vlasy', 'Trvalé', 'Žádný další efekt'),
            row(22, 24, 'Nervozita', 'k6 dní', '-1 ke všem hodům na Bystrost', { mods: [attribute('wits', -1)] }),
            row(25, 31, 'Rozmrzelost', 'k6 dní', '-1 ke všem hodům na Osobnost', { mods: [attribute('empathy', -1)] }),
            row(32, 35, 'Noční můry', 'k6 dní', 'Každý čtvrtden spánku hod na Empatii, při neúspěchu se spánek nepočítá', { rules: ['nightmares'] }),
            row(36, 41, 'Ponocování', '2k6 dní', 'Spát dokážeš jen za světla', { rules: ['daySleep'] }),
            row(42, 43, 'Fóbie', '2k6 dní', '1 zranění Bystrosti každé kolo na krátkou vzdálenost od toho, co tě zlomilo'),
            row(44, 45, 'Opilectví', '3k6 dní', 'Každý den musíš pít, jinak 1 zranění Obratnosti', { rules: ['drunkard'] }),
            row(46, 51, 'Klaustrofobie', '2k6 dní', '1 zranění Bystrosti každou směnu ve stísněném prostoru'),
            row(52, 52, 'Chorobné lhaní', '2k6 dní', 'Lžeš o všem a neumíš přestat'),
            row(53, 54, 'Stihomam', '2k6 dní', 'Jsi si jistý, že po tobě někdo jde'),
            row(55, 55, 'Bludy', '3k6 dní', 'Pevně věříš něčemu, co vůbec není pravda'),
            row(56, 56, 'Halucinace', '3k6 dní', 'Každý čtvrtden hod na Empatii, při neúspěchu vidíš silný přelud', { rules: ['hallucinations'] }),
            row(61, 62, 'Pozměněná osobnost', 'Trvalé', 'Povaha se ti od základu změní, dohodni se s Vypravěčem'),
            row(63, 63, 'Ztráta paměti', 'k6 dní', 'Nevíš, kdo jsi ani kdo jsou ostatní'),
            row(64, 65, 'Katatonie', 'k6 dní', 'Zíráš do prázdna a na nic nereaguješ', { rules: ['prone'] }),
            death(66, 66, 'Infarkt', 'Srdce ti puklo hrůzou.')
        ]
    }
};

/* Zranenia mimo tabuliek (str. 199): oheň, jed, pád… */
export const NON_TYPICAL_INJURY = row(0, 0, 'Netypické zranění', '-', 'Jsi v bezvědomí, dokud tě někdo nevyléčí, nebo nezemřeš', lethal('k6 dní', { rules: ['prone'] }));

export const CRIT_TYPES = [
    { id: 'slash', label: 'Řezná', icon: 'Slash' },
    { id: 'blunt', label: 'Tupá', icon: 'Blunt' },
    { id: 'stab', label: 'Bodná', icon: 'Stab' },
    { id: 'horror', label: 'Hrůza', icon: 'Ghost' },
    { id: 'other', label: 'Jiná', icon: 'Flame' }
];
