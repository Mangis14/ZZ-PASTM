/* Korunní svědci: rozohraná družina, ktorú si skupina prinesie do appky aj s tým,
   čo už zažila. Príbeh je výťah zo spoločného denníka hry.

   Zápis je [deň v mesiaci, text, { when, only }]. `null` = denník deň nepozná,
   `when` = deň slovami, `only` = zažila to len jedna postava. */
import { dayOn } from '../rules/calendar.js';

const STORY = {
    Jarazrod: [
        [null, 'Ze Zlomeného meče vyrazili Eregrin Strachard řečený Strakouš, Robin, Tobrag a Zink. Po několika dnech došli do Kotlin.'],
        [null, 'V Kotlinách se zapletli do Pivní války, sporu kolem Yawima a Pollmarové.'],
        [null, 'Zajali je orkové ze Spáleného zubu. Podařilo se jim utéct, Spálený zub při tom vyhořel a Tobrag zahynul.'],
        [null, 'Objevil se tajemný rytíř. Říkali mu Fandaril nebo Fandarin, protože jeho pravé jméno neznali. Do příběhu vstoupil Cedric.'],
        [null, 'Ve Falendaru prozkoumali knihovnu, narazili na stopy Hadího spolku a otevřeli Nepolovu hrobku.'],
        [null, 'Bránili Kotliny před nájezdem.'],
        [null, 'Ke konci měsíce přišel do Kotlin Ovidin. Družina porazila dračího ještěra, Elysie ale lehla popelem.']
    ],
    Jaraskon: [
        [null, 'Probudili Větrohrad. Poprvé padla jména Algar, Stanengist a Rezivec.'],
        [null, 'Yawim mezitím zmizel a po návratu z Větrohradu se vydali za ním.'],
        [null, 'U Větrohradu vykopali zásoby a potkali zlobra a rezavého bratra Okera.'],
        [null, 'Přepadli je otrokáři. Cedric a Robin byli těžce zranění a dlouho se léčili.'],
        [null, 'Narazili na krvavou mlhu. Khan při tom zemřel a Cedric zešedivěl.'],
        [null, 'Našli Údolí mrtvých a Strakouše. Objevil se Kalmax a došlo na boj s upíry.'],
        [null, 'Yawima nakonec našli. Vrátit se odmítl.'],
        [null, 'Potkali kupce Kalafixe a vrátili se do Kotlin. Později vstoupili do chrámu ticha.']
    ],
    Létazrod: [
        [null, 'Potkali Scroma a Haramu. Nasur Kak jim pak uložil osvobodit jednoho ze Sípalů a v Krumhornu se to povedlo.'],
        [null, 'Přepadli je Vlkeni, potom přišli vlci a zatopené údolí.'],
        [null, 'Narazili na ohnivé brnění. Robin při tom zahynul.'],
        [null, 'Cedric a Zink došli do Kotlin. Přišla pozvánka do Krutonic a cestou tam potkali uprchlíka.'],
        [null, 'V Krutonicích zabili obří červy a Krutovládce je obdaroval.'],
        [null, 'Ovidin a Cedric z Kotlin utekli. Družina se tam vrátila a pak zamířila do Podlesí, kde potkala Týgrana a uprchlíky z Elysie.'],
        [null, 'Potkali Astrid. Zabili Emmaline a zůstaly jim nekromantské knihy a prsten.'],
        [null, 'V Podlesí se přidal Strakouš. Následovaly události kolem Teramaldy, Vireldy a Hanese. Teramaldinu zbroj prodali a kovář slíbil vyrobit dýku.'],
        [null, 'Po boji s amébou došli k Jantarové Špici. Objevili se tu AUG a GALF.'],
        [null, 'Ve Špici koupili koně, hledali ohnivého divočáka a potkali modrý plamen. Od Auga dostali odměnu, Strakouše ale modrý oheň zasáhl a upadl do bezvědomí.'],
        [null, 'Zertorme propustil Zinka. Našli pavoučí jeskyni se zlatým klíčem a chrámem pavoučí matky.'],
        [null, 'V Pelagii se seznámili s Kromby. Cedric tu provedl rituál a od té doby měl u sebe démona ve zbrani.']
    ],
    Létaskon: [
        [null, 'Truhlice s dary moře byla prázdná, někdo ji vykradl. Démon zůstal u Cedrica.'],
        [null, 'Šli po zloději kladiva. Do cesty jim vstoupila pavoučí matka a Arvia.'],
        [null, 'Falešný rituál s říčním bohem, drak a Zertorme.'],
        [null, 'Výprava k obchodní stanici za Sauriány. Stanice byla prázdná.'],
        [null, 'Na Hřbitově hromů se Ovidin proměnil v ještěra. Našli květy, utekli z ostrova a Ovidinova smrt byla jen předstíraná.'],
        [null, 'Cestou do Skarnesburgu se přidali Grimdur a Tom.'],
        [null, 'Bylinky odevzdali v Podlesí. Našli dva osly a náramek lovkyně a zase se proměňovali ve zvířata.'],
        [null, 'Ve Skarnesburgu sbírali houby, otrávili vodu a našli výtah. Zabili Baladizmara. Potom přišly na řadu duše, artefakty a výprava k Vondě.'],
        [null, 'Odpočinuli si, opravili výstroj a mluvili s rubíny v koruně. Našli les Věčného lovu, do kterého Talindor odmítl vstoupit. Do Špice se vraceli přes Podlesí pro lektvar a mast.'],
        [null, 'Cedric snesl vejce. To uteklo a falešné vejce přivolalo dračí matku.'],
        [null, 'Ve Špici prodali dračí hlavu Augově skupině. Pak se s Felenou a Zertormem chystali na Falendar.'],
        [null, 'U mostu bojovali se žabáky. Guthram a Strakouš padli, Talindor je přivedl zpátky.'],
        [null, 'Spálený zub našli vypálený a znovu potkali tajemného rytíře.'],
        [null, 'Ve Falendaru zničili nemrtvé stažence. Objevil se Fandarin a také Lida s Kalmaxem.'],
        [null, 'Po odchodu z Falendaru porazili bezhlavého rytíře a nakazili se. Nákazu léčili v Kotlinách, kde se objevili Vlk a trpaslík.'],
        [null, 'Sedm dní otročiny. Talindor během nich prodal Grimdura Kotlinám.'],
        [null, 'Cedric, Fandarin a Vlčí stín se spojili k rituálu, který měl najít vlkodlaka.']
    ],
    Jesněžrod: [
        [null, 'Nájem trpaslíka se prodloužil. Potom přišla poprava Nirvei.'],
        [null, 'Ve Falendaru hledali důkazy, probudili Strakouše a vstoupili do hrobky Chodce v temnotách. Bojovali tam s Varunem a Vohinem.'],
        [null, 'Po návratu do Kotlin přišla vražda Broha. Strakouš se proměnil v divočáka a spojil se s Vikem.'],
        [null, 'Cedric uzavřel smlouvu s démonem, obětoval pět lidí a zavřel portál. Den nato přijel do Kotlin Zertorme a prohlásil je za svobodné.'],
        [null, 'Výprava k hrobce Galopa. Při boji s gryfy uťal Cedric Talindorovi nohu a Talindor přišel i o ruku.'],
        [null, 'Po setkání před hrobkou a boji s trolly šli do Světakraje. Prohledávali tam knihovnu, Kalmax nechal dopis a utekl.'],
        [null, 'Den pravdivého blití: každý ventiloval, co ho trápí. Pak přišla svatba, při které hledali skrytou knihovnu. Nakonec je ze Světakraje vyhnali.'],
        [null, 'Les střetů, spánek v jeskyni a veverky. Do jeskyní se vraceli znovu a znovu, až došli do Podlesí.'],
        [null, 'Vrátili se ke Světakraji, zabili upíra a hledali bylinky.'],
        [null, 'Bojovali s medvědem a vyléčili vesnici. Objevil se při tom Psychopomp, klíč a nové informace.'],
        [null, 'Měsíc uzavřel exorcismus Grimdura.']
    ],
    Jesněškon: [
        [null, 'Věž u jezera Varga a události kolem Exdrika.'],
        [null, 'Návrat do zamlžených Kotlin. Potkali Fandarina a Taru a pak utekli z lesa.'],
        [null, 'Po boji s pavouky sbírali síly. Při střetu s otrokáři koupili otroka Prodigala.'],
        [null, 'Ralberta něco stáhlo pod vodu a Cedric explodoval. Epilog patřil Stanengistu, Onyxu a Ralbertově smrti.'],
        [null, 'Cesta k Labyrintu. Zabili trolla a našli osadu Vlkenů.'],
        [null, 'V komplexu se otrávili medvědem. Komplex byl vyvražděn a těla pohřbili. Khallavi byl vyměněn za Pérka a družina vstoupila do labyrintu.']
    ],
    Zimyzrod: [
        [null, 'Měsíc začal Rotdayem. Vylezli z labyrintu a ten se potom zase obnovil.'],
        [29, 'Čas přeskočil: z komplexu vyšli až dnes.'],
        [34, 'Přišlo vlčí monstrum a skupina se rozdělila.'],
        [40, 'Večer v domě Krutovládce v Krutonicích. Zbraně odevzdali do koše u dveří a v jídelně je čekalo osm impů a sklenice plná naložených prstů. Damien usekl impovi čtyři prsty a strhl se boj. Damienovi probodli srdce a impové přemohli i ostatní.'],
        [40, 'Krutovládce je nechal přivázat k židlím. Zkouška byla očistit sekáček, chtěl si jen promluvit a prohlédnout korunu. Nasadil si ji a dostal záchvat. Dluh za impovy prsty: Červenákův rubín a dva prsty na místě. Strachard dal levý prsteníček, Wyrr levý malíček.'],
        [40, 'Krutovládce přidal lahvičku Ichoru a u stromů na kraji vesnice Damiena oživili.'],
        [41, 'Hostinec v Krutonicích. Damien zjistil, že se mu smrtelná rána na zádech nikdy nezahojí. Wyrr se začal nabízet jako zámečník a při hraní na kouzelnou flétnu propadl podlahou do skladu. Grimdur a Strachard přes noc opravovali výstroj v kovárně. S družinou teď chodí pes Baronet.'],
        [42, 'Talindor a Wyrr přinesli z lovu zajíce. Večer předváděli vesničanům, jak prošli labyrintem. Damien mezitím narazil ve skladu na démonické sněhuláky a v každém bylo dítě z Kotlin. Tři sněhuláky zabili a Wyrr se s flétnou propadl do červích tunelů pod vesnicí.'],
        [42, 'O půlnoci se za ním prokopali. Pod vesnicí našli kořeny Velestromů, podzemní řeku a zdivo studny. Grimdur uvízl ve škvíře a přišel o prst. Wyrra našli živého.'],
        [42, 'Ve velké jeskyni stála na kořeni postava, která čarovala telekinezi. Talindor do ní šťouchl, ozvala se rána a probudila obřího červa. Damien a Strachard zůstali dole. Na povrch se s prvním světlem dostali Wyrr, Grimdur, Pérko a Talindor v podobě netopýra.'],
        [43, 'Hostinský dal Wyrrovi šest stříbrných za vyřešené mizení zásob. Damienovi a Strachardovi vystrojili symbolický pohřeb: prsten, dýka a oheň ze dřeva prastarého kořene. Z tajícího sněhu při něm stoupal krvavý dým.'],
        [43, 'S bardy Bangorou a Prodigalem se vrátili do podzemí. Z Damiena zbyla kostra, erb a dýmka. Strachard se zřejmě prosekal z červa ven, jeho stopy mizí u řeky. Bytost na kořeni se rozpadla v prach. Dutý kmen vede až ke studni v domě Krutovládce.'],
        [43, 'Talindor omylem proměnil v netopýra Prodigala, vrátily ho až začarované bobule. Večer se k nim přidal Richter z Krkavčího bratrstva, jediný přeživší své výpravy. Proroctví splní jen úplná koruna. Další rubín má v žezle Skunsa ve Falendaru.'],
        [44, 'Rozloučili se s Bangorou a Prodigalem. Hostinský Kozolam zuřil, že jeho koza zase stojí na všech čtyřech, a Wyrr ho poslal za Krutovládcem. Sněhová bouře je zahnala zpátky, po poledni vyrazili znovu, podél řeky na sever k mostu u Falendaru.'],
        [45, 'Přešli most. Sníh je zdržoval a rostly obavy ze setkání s Aslény. Richterovi vyprávěli o bývalých členech družiny a jejich paktech s démony.']
    ],
    Zimyskon: [
        [1, 'Falendar. Asléni zrovna chytali posedlé děti živé. Vede je teď Skunsa, Zertorme se vedení vzdal a poslal mu svou masku. Na Skunsově stole leželo žezlo s karmínovým rubínem.'],
        [1, 'Dohoda se Skunsou: družina pomůže s krvavou mlhou a on zváží, jestli jí za to dá žezlo. Cesta vede přes Snílka z Falendaru, který kdysi stvořil vrky. U brány potkali Grimdura.'],
        [2, 'Grimdur překoval kalich posvěcený Chodcem v temnotách na dýku. Ve stanu na ně čekaly dva elixíry Mlhochod a vzkaz podepsaný jen „Z“.'],
        [3, 'Na lovu zranil Richtera vlk a poškodil mu štít. Elfové v koruně prozradili, že umějí chránit před magií a že ve Skunsově žezle cítí svého bratra. Krkavčí země se podle nich jmenují Ailandia.'],
        [4, 'Vyrazili na západ přes zamrzlé močály. Výzkumník Archemix chtěl vejce baziliška, poslali ho počkat do Falendaru.'],
        [5, 'Den ztracený ve sněhu. Wyrr málem přišel o život.'],
        [6, 'U hrobky, kam před týdny zavřeli Fandarina, potkali Kormaka ze Železné gardy. Jeho družina zahynula v krvavé mlze. Vypil Mlhochod a donesl z ní lano.'],
        [6, 'Dole čekal stínovlk. Richter a Kormak padli, Wyrr ho odlákal a Richter mu vrazil do hrudi posvěcenou dýku. Z bestie se stal zase elf: Fánius, Snílek z Falendaru. Kniha mu vrátila část vzpomínek. Richter a Kormak si odnesli kletbu stínodlaka.'],
        [6, 'Fánius navrhl obětovat Pérka: stal by se z něj vrk, který vyčistí krvavou mlhu v Kotlinách. Wyrr byl proti. V jedné z hrobek se k němu připoutala stínová dýka.'],
        [7, 'Ráno tábor obklíčili sněhuláci. Talindor z jednoho zachránil holčičku, od úst jí ale dál stoupala rudá mlha. Kormaka zasáhl strach a od té doby pořádně nespí.'],
        [8, 'Falendar. Kormaka kvůli barvám Rezavé církve odvedli k výslechu. Ostatní se dohadovali o Pérkovi a Skunsa se nabídl, že se obětuje místo něj.'],
        [8, 'Kormak se serval s Fániem a ten ho i s Richterem přitiskl k zemi stínem. V noci nabízela Wyrrovi pomoc s Kotlinami démonka Adakynadak, poslal ji pryč.'],
        [9, 'Porada se Skunsou. Podle Fánia to musí být Pérko, a tak pro něj vyrazili do Krutonic.'],
        [12, 'Krutonice. Porodní bába Lavenda podepsala smlouvu s démonkou, aby jí dcera nikdy neumřela. Družina smlouvu zničila a všechny její dcery zmizely i s tou zachráněnou, byly to démonické kopie. Pérka si odvedli, byl to spíš únos.', { when: 'asi 12.' }],
        [15, 'S Fániem a Pérkem porazili krvavou mlhu v Kotlinách. Zbyla po ní stínová mlha plná vrků.'],
        [19, 'Ve Falendaru našli ukrytý stín Noki, bílé vlčice z labyrintu, a vzali ho v krabici s sebou. Cestou pobili raptory u opuštěného konvoje a doplnili zásoby.', { when: '19.–20.' }],
        [20, 'Wyrr ráno zmizel ze stanu, kde spal vedle krabice. Kormak vlezl za ním a ocitl se v labyrintu. Potkali tam Khanala, podle něj tam byl čtvrt roku. Přivolali Noki, vrátili jí stín a ona pohltila i Kormakův.', { when: '20.–22.' }],
        [22, 'Noki je vyvedla z labyrintu na sever a přes Zubatý les zamířili ke Kotlinám.'],
        [22, 'V Zubatém lese stála v kruhu z černého písku dívka a na nic nereagovala. U mostu našli umírajícího: „Nikdy víc. Koraks se pomstí.“ Zemřel a Noki jeho tělo sežrala, Wyrr z něj stihl vytáhnout dýku.', { when: '22.–25.' }],
        [25, 'Kotliny. S pomocí Noki přemohli Snílka, vlčice ho olízala a vrátila mu zbytek vzpomínek. Je to Poutník s nocí, postava z dávné historie. Stíny nad vesnicí zmizely a Noki poslali portálem domů do labyrintu.'],
        [25, 'Kotliny dál svíral černý obal z nemrtvých. U Tří lebek našel Wyrr měděnou korunu. Duch Nepolovy ženy je obvinil z krádeže, a když mu ji Wyrr hodil, černá mlha se rozplynula. Vesnice je volná.'],
        [25, 'Strom na místě studny spálili, vyhořel s ním i hostinec U Ruky nebožtíka. Před vesnicí je čekal Pérko: je z něj černý vlk a v tlamě nosí kamínky. Přijeli Skunsovi jezdci.'],
        [25, 'Žezlo s rubínem zatím nechali Skunsovi, vrátí se pro něj, až najdou ostatní rubíny. Z osvobozených Kotlin, teď už Pérkova, odešli na západ hledat, kam dopadl meteorit. Mohl by pomoct proti krvavému sněhu.', { when: 'po 25.' }],
        [25, 'Po dlouhých dnech došli k řece. V noci je napadl rohatý démon („Já se pomstím!“) a po smrti z něj zbylo zohavené lidské tělo. Potom všichni usnuli a druhý útočník probodl Talindorovi tvář. Teleportoval se pryč a zůstal po něm černý flek.', { when: 'po 25.' }],
        [25, 'Druhý den přešli řeku. Kormak spadl do vody a Wyrr ho vytáhl hákem, který mu prošel ramenem. Stopy vedly od věže s pastmi, nahoře se zavřel muž s kuší. Kdysi se tam schoval před Železnou gardou.', { when: 'po 25.' }],
        [25, 'Věž vykouřili. Talindor při proměně omylem udělal krkavce i z Kormaka a ten jím zůstal. Muž nahoře zmizel, zbyl po něm stejný černý flek jako po nočním útočníkovi. Možná cestuje v čase.', { when: 'po 25.' }],
        [25, 'Věž patřila Archemixovi. Našli v ní jedny ze tří přesýpacích hodin Chodce v temnotách, pergameny a elixíry se značkou ARCH. Wyrr odtud konečně zahlédl, kam dopadl meteorit.', { when: 'po 25.' }],
        [25, 'Řeka byla ještě divočejší, a tak obešli Jílovo jezero ze západu a prošli Arínským hvozdem kousek od orků. U mostu přespali.', { when: 'po 25.' }],
        [25, 'Nedaleko Kostidrti dohnali vůz Železné gardy. Runár, Ali a Magne na něm vezli spoutaného stínodlaka a Wyrr v něm tušil Richtera. S Talindorem se vydávali za kupce a šli s nimi. Garda míří za Zyterou a rezavým knížetem Kartordou.', { when: 'po 25.' }],
        [25, 'Další den zpíval Wyrr gardistům o polední zastávce žalozpěv a Talindor zatím zkusil odemknout řetězy. Zlomil paklíč.', { when: 'po 25.' }],
        [25, 'Večer se do zámků pustil Wyrr. První povolil a zazvonil o kámen, druhý musel rozleptat kyselinou z věže. Gardista mu z kuše prostřelil ucho a Wyrr omdlel. Talindor se proměnil v medvěda a v boji padl. Stínodlak se vytrhl, jeden gardista utekl, dva zůstali ležet. Po dvou hodinách Wyrr přišel k sobě a stříbrnou dýkou zlomil Richterovu kletbu. Richter žije, půl těla má spálené dračím ohněm. Wyrr si vzpomněl na přesýpací hodiny a pergameny z věže.', { when: 'po 25.', only: 'Wyrr' }]
    ]
};

/* Deň, ktorý denník nepozná, patrí za posledný známy v tom istom mesiaci. */
const tale = Object.entries(STORY).flatMap(([month, entries]) => {
    let last = 1;
    return entries.map(([day, text, more]) => {
        last = day ?? last;
        return { day: dayOn(last, month), text, ...(day === null && { when: '' }), ...more };
    });
}).map((entry, index) => ({ id: `s${String(index + 1).padStart(3, '0')}`, ...entry }));

export const KORUNNI_SVEDCI = {
    name: 'Korunní svědci',
    place: 'Na cestě, kousek od Kostidrti',
    // Posledný deň, ktorý je v denníku napísaný, a odhad, koľko sa hralo potom.
    known: dayOn(25, 'Zimyskon'),
    day: dayOn(40, 'Zimyskon'),
    quarter: 3,
    terrain: 'plains',
    tale
};
