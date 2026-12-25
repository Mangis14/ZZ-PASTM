/* Tabuľky nehôd – parafráza Příručky (str. 119, 148–157) s účinkom, ktorý vie
   appka jedným ťuknutím zapísať do denníka.
   effects: { damage: { atribut: n }, conditions: [...], crit: tabuľka,
              critFixed: { table, roll }, supplies: { druh: -1 }, attack: { dice,
              attribute, damage }, roll: dovednosť na únik, cold: hod proti zime,
              noSleep, stuck, disease, reputation, loseItem } */
const row = (from, to, title, text, effects = {}) => ({ from, to, title, text, effects });

export const MAGIC_MISHAPS = [
    row(11, 13, 'Svědek', 'Někdo tvou magii viděl a roznese to dál. Reputace stoupá o 1.', { reputation: 1 }),
    row(14, 15, 'Magický hlad', 'Kouzlo tě vyčerpalo a máš obrovský hlad.', { conditions: ['hungry'] }),
    row(16, 21, 'Magická žízeň', 'V ústech máš náhle prach. Jsi žíznivý.', { conditions: ['thirsty'] }),
    row(22, 23, 'Bezesné noci', 'Magie ti sebrala spánek na k6 dní.', { conditions: ['sleepy'], roll: { sides: 6, label: 'dní beze spánku' } }),
    row(24, 25, 'Vysátá energie', 'Tělo ti ztěžklo. 1 zranění Obratnosti.', { damage: { agility: 1 } }),
    row(26, 31, 'Pálí to v žilách', 'Magie ti ublížila. 1 zranění Síly.', { damage: { strength: 1 } }),
    row(32, 33, 'Opojení mocí', 'Ostatní ti připadají jako mravenci. 1 zranění Osobnosti.', { damage: { empathy: 1 } }),
    row(34, 35, 'Démonické vidiny', 'Vidíš věci, které tu nemají být. 1 zranění Bystrosti.', { damage: { wits: 1 } }),
    row(36, 41, 'Magická nákaza', 'Vypukne nemoc s nakažlivostí 2k6. Ohroženi jste ty i všichni na délku paže až do konce příštího čtvrtdne.', { disease: '2k6' }),
    row(42, 45, 'Zbloudilé kouzlo', 'Kouzlo zasáhne i přítele nebo jiný nechtěný cíl. Prospěšné kouzlo pomůže i nepříteli.'),
    row(46, 46, 'Znamení', 'Magie natrvalo změní tvůj vzhled. Jak, rozhodne Vypravěč.'),
    row(51, 51, 'Oslepnutí', 'Celý příští den jednáš jako v úplné tmě.'),
    row(52, 55, 'Zlomená mysl', 'Hned si hoď na kritické zranění – hrůza.', { crit: 'horror' }),
    row(56, 56, 'Praskající kosti', 'Hned si hoď na kritické zranění – tupé.', { crit: 'blunt' }),
    row(61, 61, 'Přilákaný démon', 'Během příštího čtvrtdne se zjeví démon a přinese potíže.'),
    row(62, 65, 'Obrácené kouzlo', 'Kouzlo se obrátí proti tobě: útok zasáhne tebe, léčení zraňuje, vyvolaná bytost zaútočí.'),
    row(66, 66, 'Trhlina', 'Démon tě stáhne na druhou stranu. Postava je pryč – vrátí se za k66 dní jako změněná cizí postava.', { fatal: true })
];

export const LEAD_MISHAPS = [
    row(11, 12, 'Pohyblivý písek', 'Zapadli jste. Svaly, jinak 1 zranění Obratnosti a hoď znovu. Kdo je venku, pomáhá ostatním. Dnes už nikam nedojdete.', { roll: 'might', failDamage: { agility: 1 }, stuck: true }),
    row(13, 21, 'Zatarasená cesta', 'Skály, padlé stromy nebo voda. Svaly či Mrštnost, jinak 1 zranění Síly a hoď znovu. Tenhle čtvrtden žádný postup.', { roll: 'move', failDamage: { strength: 1 }, stuck: true }),
    row(22, 26, 'Ztraceni', 'Chodíte v kruhu a nikam nedojdete. Ven z hexu vás dostane úspěšné Přežití, jeden hod za čtvrtden.', { roll: 'survival', stuck: true }),
    row(31, 32, 'Vymknutý kotník', 'Průvodce upadl: tupé kritické zranění 25–26.', { critFixed: { table: 'blunt', roll: 25 } }),
    row(33, 34, 'Roztržené šaty', 'Hoď na odolání zimě. Oděv spraví úspěšná Řemesla.', { cold: true }),
    row(35, 36, 'Sesuv', 'Země se otevřela. Mrštnost, jinak útok 4 kostkami, zranění 1, tupé.', { roll: 'move', attack: { dice: 4, attribute: 'strength', damage: 1, table: 'blunt' } }),
    row(41, 45, 'Průtrž', 'Liják nebo sněhová bouře. Hoď na odolání zimě a čekejte v úkrytu. Žádný postup.', { cold: true, stuck: true }),
    row(46, 52, 'Mlha', 'O hex méně, v těžkém terénu vůbec nikam. Každý 1 zranění Osobnosti.', { damage: { empathy: 1 }, slower: 1 }),
    row(53, 54, 'Vosí hnízdo', 'Mrštnost, jinak útok 4 kostkami na Obratnost.', { roll: 'move', attack: { dice: 4, attribute: 'agility' } }),
    row(55, 61, 'Hejno komárů', 'Útok 4 kostkami na Osobnost.', { attack: { dice: 4, attribute: 'empathy' } }),
    row(62, 64, 'Divoké zvíře', 'Vlk, medvěd nebo jiná šelma se cítí ohrožená a útočí. Vybírá Vypravěč.'),
    row(65, 66, 'Neodbytné zvíře', 'Veverka nebo pták vás sleduje a dělá potíže: hluk, ukradené jídlo, ztracená drobnost.')
];

export const FORAGE_MISHAPS = [
    row(1, 1, 'Jedovatá rostlina', 'Najdeš jednu jednotku plodin, ale je jedovatá (účinnost 3). Zjistíš to až u jídla.'),
    row(2, 2, 'Pijavice', '1 zranění Síly. Léčení je sundá, neúspěch stojí další bod.', { damage: { strength: 1 } }),
    row(3, 3, 'Vymknutý kotník', 'Tupé kritické zranění 25–26.', { critFixed: { table: 'blunt', roll: 25 } }),
    row(4, 4, 'Roztržené šaty', 'Hoď na odolání zimě. Oděv spraví úspěšná Řemesla.', { cold: true }),
    row(5, 5, 'Divoké zvíře', 'Šelma se cítí ohrožená a útočí.'),
    row(6, 6, 'Neodbytné zvíře', 'Malé zvíře tě sleduje a dělá potíže.')
];

export const HUNT_MISHAPS = [
    row(1, 1, 'Vymknutý kotník', 'Tupé kritické zranění 25–26.', { critFixed: { table: 'blunt', roll: 25 } }),
    row(2, 2, 'Ztracená výbava', 'Přišel jsi o zbraň nebo loveckou výbavu. Vybírá Vypravěč.', { loseItem: true }),
    row(3, 3, 'Roztržené šaty', 'Hoď na odolání zimě. Oděv spraví úspěšná Řemesla.', { cold: true }),
    row(4, 4, 'Cizí past', '1 zranění Síly a ven se dostaneš hodem na Mrštnost.', { damage: { strength: 1 }, roll: 'move' }),
    row(5, 5, 'Divoké zvíře', 'Šelma se cítí ohrožená a útočí.'),
    row(6, 6, 'Nemocná kořist', 'Ulovíš náhodné zvíře, ale kdo jí maso, čelí nemoci s nakažlivostí 3.', { disease: '3' })
];

export const FISH_MISHAPS = [
    row(1, 1, 'Zaseklý háček', 'Hoď na Svaly, jinak je náčiní ztracené.', { roll: 'might' }),
    row(2, 2, 'Háček v prstu', '1 zranění Síly. Se sítí hoď znovu.', { damage: { strength: 1 } }),
    row(3, 3, 'Zlomené náčiní', 'Sprav ho Řemesly, nebo si sežeň nové.'),
    row(4, 4, 'Hejno komárů', 'Útok 4 kostkami na Osobnost.', { attack: { dice: 4, attribute: 'empathy' } }),
    row(5, 5, 'Šplouch!', 'Spadl jsi do vody. Každou směnu Výdrž, jinak se topíš.', { roll: 'endurance' }),
    row(6, 6, 'Napaden', 'Zlá ryba nebo úhoř: 1 zranění Síly.', { damage: { strength: 1 } })
];

export const CAMP_MISHAPS = [
    row(11, 13, 'Zkažená voda', 'Celá skupina: kostka vody o stupeň dolů.', { supplies: { water: -1 } }),
    row(14, 16, 'Shnilé jídlo', 'Celá skupina: kostka jídla o stupeň dolů.', { supplies: { food: -1 } }),
    row(21, 25, 'Mizerné místo', 'Nikdo se nevyspí, dokud nenajdete nové tábořiště.', { noSleep: true }),
    row(26, 32, 'Průtrž', 'Tábor je pod vodou. Všichni hodí na odolání zimě a nikdo se nevyspí.', { cold: true, noSleep: true }),
    row(33, 36, 'Oheň zhasl', 'Mokré dřevo. Všichni hodí na odolání zimě.', { cold: true }),
    row(41, 42, 'Hoří!', 'Útok 5 kostkami, zranění 1. Navíc Mrštnost, jinak ztratíš kus výbavy.', { attack: { dice: 5, attribute: 'strength', damage: 1, table: 'other' }, roll: 'move' }),
    row(43, 45, 'Mravenci', '1 zranění Obratnosti a nikdo se nevyspí.', { damage: { agility: 1 }, noSleep: true }),
    row(46, 51, 'Vši', 'Náhodný člen: 1 zranění Obratnosti denně a žádný spánek, dokud nepomůže Léčení.', { damage: { agility: 1 }, noSleep: true }),
    row(52, 54, 'Hejno komárů', 'Útok 4 kostkami na Osobnost.', { attack: { dice: 4, attribute: 'empathy' } }),
    row(55, 56, 'Divoké zvíře', 'Šelma se cítí ohrožená a útočí.'),
    row(61, 63, 'Ztracená výbava', 'Náhodnému členu něco chybí. Vybírá Vypravěč.', { loseItem: true }),
    row(64, 66, 'Rozbitá výbava', 'Jeden předmět náhodného člena je rozbitý. Spraví ho Řemesla.')
];

export const SAIL_MISHAPS = [
    row(1, 1, 'Špatný kurz', 'Sešli jste z kurzu. Tenhle čtvrtden žádný postup.', { stuck: true }),
    row(2, 2, 'Náhlý poryv', 'Důležitý předmět spadl do vody. Vybírá Vypravěč.', { loseItem: true }),
    row(3, 3, 'Vír', 'Přežití kormidelníka, jinak loď uvázne a potřebuje opravu.', { roll: 'survival' }),
    row(4, 4, 'Trhlina', 'Jednu směnu ji spravuje Řemesly, jinak se loď za k6 hodin potopí.', { roll: 'crafting' }),
    row(5, 5, 'Muž přes palubu', 'Někdo spadl do vody. Výdrž každou směnu, v kovové zbroji každé kolo.', { roll: 'endurance' }),
    row(6, 6, 'Na mělčině', 'Loď uvázla. Opustit ji, nebo na břehu spravit Řemesly.', { roll: 'crafting', stuck: true })
];

export const mishapFor = (table, roll) => table.find(entry => roll >= entry.from && roll <= entry.to) || null;
