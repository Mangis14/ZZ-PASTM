/* Štart novej postavy: výbava a zásoby podľa povolania, nápady na mená, hrdosť
   a tajomstvá. Štyri povolania z vašich talentov Příručka nepozná – tie majú
   `suggested` a výbavu podľa najbližšieho príbuzného. */

export const BEGINNINGS = {
    Válečník: { silver: 6, supplies: { food: 8, water: 6 }, choices: [{ label: 'Jednoruční zbraň', options: ['Široký meč', 'Krátký meč', 'Sekyrka', 'Palcát', 'Válečné kladivo', 'Krátké kopí', 'Řemdih', 'Tesák'] }, { label: 'Zbroj', options: ['Pokovaná kožená zbroj'] }], free: 1 },
    Druid: { silver: 6, supplies: { food: 8, water: 8 }, choices: [{ label: 'Hůl, nebo nůž', options: ['Hůl', 'Nůž'] }], free: 1 },
    Kouzelník: { silver: 8, supplies: { food: 6, water: 8 }, choices: [{ label: 'Hůl, nebo nůž', options: ['Hůl', 'Nůž'] }], free: 1 },
    Lovec: { silver: 6, supplies: { food: 8, water: 8, arrows: 10 }, choices: [{ label: 'Luk, nebo prak', options: ['Krátký luk', 'Dlouhý luk', 'Prak'] }], free: 2 },
    Bard: { silver: 8, supplies: { food: 8, water: 6 }, choices: [{ label: 'Nástroj', options: ['Loutna', 'Flétna'] }, { label: 'Zbraň', options: ['Nůž'] }], free: 1 },
    Kupec: { silver: 12, supplies: { food: 8, water: 8 }, choices: [{ label: 'Zbraň', options: ['Nůž'] }], free: 3 },
    Jezdec: { silver: 6, supplies: { food: 8, water: 8, arrows: 10 }, mount: 'Kůň', choices: [{ label: 'Kopí, nebo sekyrka', options: ['Krátké kopí', 'Sekyrka'] }, { label: 'Luk, nebo prak', options: ['Krátký luk', 'Prak'] }], free: 1 },
    Zloděj: { silver: 10, supplies: { food: 6, water: 6 }, choices: [{ label: 'Zbraň', options: ['Dýka'] }], free: 2 },
    Šampion: { suggested: 'Válečníka', silver: 6, supplies: { food: 8, water: 6 }, choices: [{ label: 'Zbraň', options: ['Obouruční meč', 'Obouruční sekera', 'Těžké válečné kladivo', 'Halapartna', 'Široký meč'] }, { label: 'Zbroj', options: ['Pokovaná kožená zbroj'] }], free: 1 },
    Řemeslník: { suggested: 'Kupce', silver: 8, supplies: { food: 8, water: 8 }, choices: [{ label: 'Nástroj i zbraň', options: ['Válečné kladivo', 'Sekyrka', 'Nůž'] }], free: 2 },
    Švihák: { suggested: 'Barda', silver: 8, supplies: { food: 8, water: 6 }, choices: [{ label: 'Čepel', options: ['Šavle', 'Krátký meč', 'Dýka'] }, { label: 'Na sebe', options: ['Pěkné oblečení'] }], free: 1 },
    Lupič: { suggested: 'Zloděje', silver: 10, supplies: { food: 6, water: 6, torches: 6 }, choices: [{ label: 'Zbraň', options: ['Dýka', 'Krátký meč'] }], free: 2 }
};

export const NAMES = {
    Člověk: ['Borek', 'Radka', 'Vítek', 'Ludmila', 'Hynek', 'Jitka', 'Oldřich', 'Zdena', 'Matouš', 'Dobrava', 'Kunhuta', 'Ješek', 'Blažena', 'Sobek'],
    Elf: ['Ailinor', 'Sylvaer', 'Ithiela', 'Naervan', 'Caladis', 'Ermiriel', 'Vaelin', 'Lissaeth', 'Oruvel', 'Taliane'],
    Trpaslík: ['Borgrim', 'Dagna', 'Hroudek', 'Brunda', 'Kovald', 'Grimhilda', 'Orvald', 'Runa', 'Skaldin', 'Bergata'],
    Půlelf: ['Erian', 'Mirela', 'Tavis', 'Selen', 'Korvin', 'Ilsa', 'Daerin', 'Sorela', 'Jarel', 'Neve'],
    Půlčík: ['Pepka Buchtová', 'Vojta Kopeček', 'Bětka Medová', 'Tonda Pecínek', 'Rozárka Lípová', 'Bohouš Koláč', 'Máňa Džbánková', 'Cyril Bochánek'],
    Vlken: ['Uhhra', 'Vrrak', 'Raguna', 'Harruk', 'Sivá Tlapa', 'Arrgho', 'Luhrra', 'Krev na Sněhu', 'Tichý Dech'],
    Ork: ['Grakka', 'Urzog', 'Mograša', 'Draguk', 'Hurna', 'Žorg', 'Bagruk', 'Skarna', 'Tuzga'],
    Skřet: ['Fňukal', 'Šmejdík', 'Krysna', 'Prskla', 'Čmuchal', 'Zizla', 'Drápek', 'Mordulka', 'Kašlík']
};

export const PRIDES = {
    Válečník: ['Můj štít ještě nikdo neprorazil.', 'Slovo dané před bitvou platí i po ní.', 'Slabšího nenechám padnout.'],
    Šampion: ['Dav křičí moje jméno.', 'Každou výzvu na souboj přijmu.', 'Nikdy neudeřím zezadu.'],
    Řemeslník: ['Co vyrobím já, to se nerozbije.', 'Ruce mi nezklamou ani ve tmě.', 'Cizí šmejd poznám na dva kroky.'],
    Zloděj: ['Není zámek, který by mi odolal.', 'Od chudých neberu nic.', 'Nikdo neslyšel, že jdu.'],
    Lovec: ['Z lesa se vždycky vrátím.', 'Zbytečně nezabíjím.', 'Stopu, kterou jednou najdu, už neztratím.'],
    Lupič: ['Past poznám podle prachu na podlaze.', 'Do každé hrobky vlezu první.', 'Mrtví své poklady nepotřebují.'],
    Jezdec: ['Můj kůň mě nikdy neshodí.', 'Do sedla patřím od narození.', 'Vzkaz doručím, i kdyby hořel svět.'],
    Druid: ['Strom, který tu roste, je starší než vaši králové.', 'Zvířata mi věří dřív než lidé.', 'Duchové ke mně mluví.'],
    Kouzelník: ['Znám slova, která jiní neumí ani napsat.', 'Strach mají mít oni.', 'Žádná kniha přede mnou nezůstane zavřená.'],
    Švihák: ['Poslední slovo je moje.', 'Z každého maléru se vymluvím.', 'Dobrý vkus neztratím ani v bažině.'],
    Bard: ['Moje písně přežijí krále.', 'Rozesměju i oběšence.', 'Umím příběh každé vesnice.'],
    Kupec: ['Ze dvou stříbrných udělám tři.', 'Na mou váhu je spoleh.', 'Dobrý obchod cítím přes tři kopce.']
};
export const SECRETS = {
    Válečník: ['Mám na svědomí člověka z vlastní družiny.', 'Bez pití v noci neusnu.', 'Zabíjení se mi líbí víc, než přiznám.'],
    Šampion: ['Můj slavný souboj byl domluvený.', 'Dlužím život někomu, koho nenávidím.', 'Pod helmou se třesu.'],
    Řemeslník: ['Zbraň z mých rukou zabila nevinného.', 'Nejlepší dílo pod mým jménem není moje.', 'Dílna neshořela sama.'],
    Zloděj: ['Ukradl se mi do ruky prsten, který mě chce zpátky.', 'Bratrstvo rzi zná moji tvář.', 'Beru i přátelům.'],
    Lovec: ['Nechávám v lese úlitby něčemu, co nemá jméno.', 'Mezi lidmi se dusím.', 'Šíp, který ho trefil, byl můj.'],
    Lupič: ['Něco z poslední hrobky odešlo se mnou.', 'Partu z minulé výpravy hledá rodina. Marně.', 'Bojím se zavřených víček.'],
    Jezdec: ['Kůň, na kterém jedu, není můj.', 'Zpráva nedošla včas a vesnice shořela.', 'Mezi zdmi se neudýchám.'],
    Druid: ['Les mi přestal odpovídat.', 'Něco se mnou sdílí sny.', 'Lidi mi nechybí. Ani trochu.'],
    Kouzelník: ['Za první kouzlo zaplatil někdo jiný.', 'Slyším hlas zpoza závoje a odpovídám mu.', 'Bez magie nejsem nic.'],
    Švihák: ['Můj titul je vymyšlený.', 'Srdce mám v zástavě u nepřítele.', 'Učení mi nejde, jen to dobře hraju.'],
    Bard: ['Nejlepší píseň je ukradená.', 'Miluju někoho, koho nesmím.', 'Hrdina z mého příběhu byl vrah.'],
    Kupec: ['Dlužím stříbro špatným lidem.', 'Zboží v poslední truhle dýchalo.', 'Vlastní rodinu mám zapsanou v dluzích.']
};
