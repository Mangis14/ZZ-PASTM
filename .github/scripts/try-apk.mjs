/* Skúška APK v emulátore: nainštaluje ho vedľa starej 1.8.x a prejde ako hráč.
   Do appky sa pripája cez DevTools vo WebView (debug APK ich má zapnuté), takže
   nepotrebuje žiadnu knižnicu. Výsledok je pri behu workflow ako poznámka.
   Na porte 8787 musí bežať server družiny (`npm run dev:server`).
   Keď neprejde appka, a nie emulátor, ostane po skúške súbor appka-nepresla.

   node .github/scripts/try-apk.mjs nové.apk staré.apk */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PARTY, narrate } from './narrator.mjs';

const [apk, oldApk] = process.argv.slice(2);
const ID = 'com.zz.denik2';
const OLD_ID = 'com.zz.denik';
const ACTIVITY = `${ID}/com.zz.denik.MainActivity`;
const OLD_ACTIVITY = `${OLD_ID}/com.zz.denik.MainActivity`;
const PORT = 9222;
// Telefón naň cez adb reverse vidí ako na vlastný.
const SERVER = 'http://127.0.0.1:8787';

const sleep = (time) => new Promise(resolve => setTimeout(resolve, time));
const call = (args, timeout) => execFileSync('adb', args, { encoding: 'utf8', timeout, maxBuffer: 1 << 26 }).trim();
const adb = (...args) => call(args, 180000);
const note = (kind, title, text) => console.log(`::${kind} title=${title}::${String(text).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A').slice(0, 3900)}`);

// Postava v tvare, v akom ju má uloženú 1.8.x.
const OLD_HERO = {
    id: 'stara', name: 'Hrom', kin: 'člověk', profession: 'Lovec', age: '27', reputation: 1,
    attributes: { strength: { current: 3, max: 4 }, agility: { current: 4, max: 4 }, wits: { current: 3, max: 3 }, empathy: { current: 2, max: 2 } },
    conditions: { hungry: false, thirsty: false, sleepy: false, cold: false },
    skills: { melee: 1, marksmanship: 3, scouting: 2, survival: 2 }, talents: [{ id: 'path_of_the_arrow', name: 'Cesta šípu', rank: 2 }],
    weapons: [{ name: 'Krátký luk', bonus: '2', damage: '1', range: 'Střední', note: '' }, { name: '', bonus: '', damage: '' }, { name: '', bonus: '', damage: '' }],
    armor: { name: 'Kožená zbroj', rating: '2', weight: 1 }, helmet: { name: '', rating: '' }, shield: { name: '', bonus: '' },
    inventory: [{ name: 'Lano', weight: 1 }], consumables: { food: 'K8', water: 'K8', arrows: 'K10', torches: 0 },
    money: { gold: 0, silver: 7, copper: 5 }, experience: 4, willpower: 2, timeOfDay: 1, criticalInjuries: [], mounts: [], notes: ''
};

const errors = [];
/* Capacitor vkladá rozmery líšt aj do strany, ktorá sa ešte len otvára, a potom sa na
   to v konzole posťažuje. Po načítaní ich vloží znova; krok s reštartom to overuje. */
const HARMLESS = /^Error injecting safe area CSS/;
let page = null;
let target = ID;
let pid = '';
const pidof = (id = ID) => { try { return adb('shell', 'pidof', id); } catch { return ''; } };

const connect = (address, errors) => new Promise((resolve, reject) => {
    const socket = new WebSocket(address);
    const waiting = new Map();
    let last = 0;
    const lost = () => Object.assign(new Error('Appka prerušila spojenie.'), { lost: true });
    const settle = (id, how) => {
        const one = waiting.get(id);
        if (!one) return;
        clearTimeout(one.timer);
        waiting.delete(id);
        how(one);
    };
    const send = (method, params = {}) => new Promise((done, fail) => {
        if (socket.readyState !== WebSocket.OPEN) { fail(lost()); return; }
        const id = last += 1;
        const timer = setTimeout(() => settle(id, one => one.fail(new Error(`Appka pol minúty neodpovedá (${method}).`))), 30000);
        waiting.set(id, { done, fail, timer });
        socket.send(JSON.stringify({ id, method, params }));
    });
    socket.onmessage = ({ data }) => {
        const { id, result, error, method, params } = JSON.parse(data);
        if (id) {
            settle(id, one => (error ? one.fail(new Error(error.message)) : one.done(result)));
        } else if (method === 'Runtime.exceptionThrown') {
            errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
        } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
            const said = params.args.map(arg => arg.value ?? arg.description ?? '').join(' ');
            if (!HARMLESS.test(said)) errors.push(said);
        }
    };
    socket.onerror = () => reject(new Error('Spojenie s appkou zlyhalo.'));
    socket.onclose = () => [...waiting.keys()].forEach(id => settle(id, one => one.fail(lost())));
    socket.onopen = () => send('Runtime.enable').then(() => resolve({ send, close: () => socket.close() }), reject);
});
const attach = async (id = ID) => {
    page?.close();
    target = id;
    for (let turn = 0; turn < 90; turn += 1) {
        try {
            pid = pidof(id);
            adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
            const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
            const found = pages.find(({ type, url }) => type === 'page' && /^https?:\/\/localhost/.test(url));
            // Chyby starej appky nás už nezaujímajú.
            if (found) {
                page = await connect(found.webSocketDebuggerUrl, id === ID ? errors : []);
                return;
            }
        } catch { /* appka ešte štartuje */ }
        await sleep(1000);
    }
    throw new Error('Appka sa do minúty a pol neotvorila.');
};

const run = async (expression) => {
    const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
};
const text = (selector) => run(`(document.querySelector(${JSON.stringify(selector)})?.innerText || '').replace(/\\s+/g, ' ')`);
const waitFor = async (what, check, seconds = 20) => {
    for (let turn = 0; turn < seconds * 4; turn += 1) {
        if (await check()) return;
        await sleep(250);
    }
    throw new Error(`Nedočkal som sa: ${what}. Na obrazovke: ${(await text('body')).slice(0, 500)}`);
};
const sees = (words, selector = 'body') => waitFor(`„${words}“`, async () => (await text(selector)).includes(words));
/* Naozajstný dotyk cez systém: keby appku niečo prekrývalo, skončil by tam.
   Poloha appky sa meria zakaždým, systém ju po štarte ešte posunie pod lištu. */
const touch = async ({ x, y }) => {
    adb('shell', 'input', 'tap', String(Math.round(x)), String(Math.round(y + (webViewTop(target) || 0))));
    await sleep(600);
};
/* Zavrie hlásenia systému („… neodpovedá“), dotyky by skončili v nich. */
const closeDialogs = () => adb('shell', 'am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS');
/* Kam mieril dotyk a čo je práve navrchu: podľa toho sa dá zistiť, kde sa stratil. */
const onTop = async ({ x, y }) => {
    const dump = (service, pattern) => { try { return adb('shell', 'dumpsys', service).match(pattern)?.[0] || `${service}: ?`; } catch { return `${service} neodpovedá`; } };
    const inPage = await run(`['strana ' + innerWidth + '×' + innerHeight, 'kurzor v ' + document.activeElement?.tagName, document.hidden ? 'schovaná' : 'viditeľná'].join(', ')`);
    const keys = bar('ime');
    return [`dotyk ${Math.round(x)}, ${Math.round(y + (webViewTop(target) || 0))}`, keys ? `klávesnica ${keys.top}–${keys.bottom}` : 'bez klávesnice', dump('window', /mCurrentFocus=.*/), dump('input_method', /mInputShown=\w+/), dump('power', /mWakefulness=\w+/), inPage].join(' | ');
};
/* Počká, kým prvok dobehne animáciu, a ťukne doň. Zaneprázdnený systém dotyk občas
   zahodí, vtedy ťukne znova. `find` je výraz, ktorý prvok nájde v stránke. */
const press = async (what, find) => {
    const place = `(() => {
        const node = ${find};
        if (!node) return null;
        node.scrollIntoView({ block: 'center' });
        const box = node.getBoundingClientRect();
        const spot = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        return node.contains(document.elementFromPoint(spot.x, spot.y)) ? { x: spot.x * devicePixelRatio, y: spot.y * devicePixelRatio } : null;
    })()`;
    let lost = '';
    for (let turn = 1; turn <= 3; turn += 1) {
        let spot = null;
        await waitFor(what, async () => {
            const before = spot;
            spot = await run(place);
            return spot && before && Math.hypot(spot.x - before.x, spot.y - before.y) < 1;
        });
        await run(`window.__klik = false; addEventListener('click', () => { window.__klik = true; }, { once: true, capture: true }); 1`);
        await touch(spot);
        for (let wait = 0; wait < 14; wait += 1) {
            if (await run('window.__klik')) return;
            await sleep(250);
        }
        lost += `\n${turn}. ${await onTop(spot).catch(error => error.message)}`;
        closeDialogs();
    }
    throw new Error(`Dotyk na ${what} do appky neprišiel.${lost}`);
};
/* Ťukne na tlačidlo s daným nápisom, z viacerých na najvrchnejšie. */
const tap = (label, exact = false) => press(`tlačidlo „${label}“`, `(() => {
    const name = ${JSON.stringify(label)};
    const fits = (value) => ${exact ? 'value === name' : 'value.startsWith(name)'};
    return [...document.querySelectorAll('button, [role=button]')].filter(item => item.offsetParent !== null).reverse()
        .find(item => fits(item.textContent.trim()) || fits(item.getAttribute('aria-label') || ''));
})()`);

/* Fotí sa len na konci a pri chybe: práve pri fotení emulátor najčastejšie zomrel. */
const shot = (name) => {
    mkdirSync('shots', { recursive: true });
    writeFileSync(`shots/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26, timeout: 60000 }));
};
/* Spustí appku a vráti, ako dlho štartovala. Keď systém nestíha, na appku počká attach. */
const start = (activity, ...args) => {
    try { return call(['shell', 'am', 'start', '-W', '-n', activity, ...args], 60000).match(/TotalTime: (\d+)/)?.[1] || '?'; } catch { return 'vyše 60 000'; }
};
const back = () => adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');

/* Kde na displeji leží WebView: súčet posunov v strome okien. */
const webViewTop = (id) => {
    const views = adb('shell', 'dumpsys', 'activity', id === ID ? ACTIVITY : OLD_ACTIVITY).split('\n')
        .map(line => line.match(/^(\s*)([\w.$]+)\{\w+ \S+ \S+ -?\d+,(-?\d+)--?\d+,-?\d+/)).filter(Boolean)
        .map(([, space, name, top]) => ({ depth: space.length, name, top: Number(top) }));
    const at = views.findIndex(({ name }) => name.endsWith('WebView'));
    if (at < 0) return null;
    let { depth, top } = views[at];
    for (const view of views.slice(0, at).reverse()) if (view.depth < depth) { depth = view.depth; top += view.top; }
    return top;
};
const bar = (type) => {
    const frame = adb('shell', 'dumpsys', 'window').match(new RegExp(`type=${type} frame=\\[-?\\d+,(\\d+)\\]\\[\\d+,([1-9]\\d*)\\]`));
    return frame && { top: Number(frame[1]), bottom: Number(frame[2]) };
};

/* Posledné riadky záznamu systému, ktoré sa appky týkajú. */
const log = (pattern, buffers, ...rest) => {
    try { return adb('logcat', '-d', '-v', 'brief', '-b', buffers, ...rest).split('\n').filter(line => pattern.test(line)).slice(-28).join('\n').slice(-3600); } catch { return ''; }
};

// Čo sa dialo s oknami a procesmi: štarty, obnovenia, pády, nedostatok pamäte.
const LIFE = /am_(proc_died|kill|crash|anr|low_memory)|wm_(create|relaunch|destroy|finish)\w*|configuration_changed/;

/* Ťukne na „Kopírovat text“ a vráti, čo na to appka povedala a čo presne kopírovala. */
const copyBackup = async () => {
    await run(`(() => {
        const clip = navigator.clipboard;
        const write = clip.writeText.bind(clip);
        clip.writeText = (value) => { window.__zaloha = value; return write(value); };
        // Hlásenie do pár sekúnd zmizne, pomalý systém by ho nestihol prečítať.
        window.__hlasenie = '';
        new MutationObserver(() => { window.__hlasenie ||= document.body.innerText.match(/Zkopírováno|Kopírování selhalo|to nepovedlo/i)?.[0] || ''; })
            .observe(document.body, { subtree: true, childList: true, characterData: true });
        return 1;
    })()`);
    await tap('Kopírovat text');
    let said = '';
    for (let turn = 0; turn < 40 && !said; turn += 1) {
        await sleep(250);
        said = await run('window.__hlasenie');
    }
    const backup = await run(`window.__zaloha || ''`);
    // Android potom pár sekúnd ukazuje náhľad schránky a ten by zachytil ďalšie dotyky.
    await sleep(8000);
    return { said, worked: /^zkopírováno/i.test(said), backup };
};
/* Otvorí pole na zálohu a vloží doň schránku ako z klávesnice (alebo daný text).
   Appka si vie schránku prečítať aj sama a pole by hneď zavrela; tu sa skúša ručná cesta. */
const pasteBackup = async (backup = '') => {
    await run(`navigator.clipboard.readText = () => Promise.reject(new Error('ručne')); 1`);
    await tap('Vložit text');
    await sleep(600);
    await touch(await run(`(() => { const box = document.querySelector('textarea').getBoundingClientRect(); return { x: (box.x + box.width / 2) * devicePixelRatio, y: (box.y + box.height / 2) * devicePixelRatio }; })()`));
    await sleep(1000);
    if (!await run(`document.activeElement === document.querySelector('textarea')`)) throw new Error('Dotyk nezameral pole na vloženie.');
    if (backup) await page.send('Input.insertText', { text: backup });
    else adb('shell', 'input', 'keycombination', '113', '50');
    await waitFor('vložený text', () => run(`document.querySelector('textarea').value.includes(${JSON.stringify(OLD_HERO.name)})`), 8);
    return run(`document.querySelector('textarea').value`);
};
/* Ťukne do poľa s daným popisom a napíše doň ako hráč. Klávesnica sa pritom vysunie
   a tlačidlá pred ňou uhnú, preto sa na ňu počká. Vráti, či ju appka zbadala. */
const write = async (label, value) => {
    const field = `[...document.querySelectorAll('[role=dialog] label')].find(node => node.textContent.startsWith(${JSON.stringify(label)}))?.querySelector('input')`;
    await press(`pole „${label}“`, field);
    await waitFor(`kurzor v poli „${label}“`, () => run(`document.activeElement === ${field}`), 5);
    await run(`${field}.select(); 1`);
    await page.send('Input.insertText', { text: value });
    await waitFor(`text v poli „${label}“`, () => run(`${field}.value === ${JSON.stringify(value)}`), 5);
    const typing = () => run(`document.documentElement.classList.contains('keyboard-open')`);
    for (let wait = 0; wait < 24 && !await typing(); wait += 1) await sleep(250);
    return typing();
};
/* Kocky kreslí v emulátore procesor a grafika je jeho najslabší článok. Preto sa
   všetko prejde s plochými a 3D príde na rad až nakoniec. Niektorému emulátoru WebView
   kreslenie v 3D zakáže úplne, tam má appka sama prejsť na ploché. */
const knows3d = () => run(`Boolean(document.createElement('canvas').getContext('webgl'))`);
const setDice = async (dice3d) => {
    await run(`localStorage.setItem('fl_settings', JSON.stringify({ dice3d: ${dice3d} })); setTimeout(() => location.reload(), 100); 1`);
    await sleep(2500);
};
const roll = async (dice3d) => {
    await tap('Boj zblízka');
    await sees('Hodit', '[role=dialog]');
    await tap('Hodit');
    await sees('Hotovo', '[role=dialog]');
    await sleep(600);
    if (await run(`Boolean(document.querySelector('[role=dialog] canvas'))`) !== dice3d) throw new Error(`Kocky mali byť ${dice3d ? '3D' : 'ploché'}.`);
};

const done = [];
let current = '';
const LAST = 'hodí 3D kockami';
const step = async (name, action) => {
    current = name;
    console.log(`… ${name}`);
    const extra = await action();
    done.push(extra ? `${name} (${extra})` : name);
    console.log(`✔ ${done.at(-1)}`);
};

const walk = async () => {
    let old = null;
    adb('logcat', '-c');
    await step('v starej appke skopíruje celú zálohu', async () => {
        start(OLD_ACTIVITY);
        await attach(OLD_ID);
        await sleep(2000);
        const saved = JSON.stringify({ [OLD_HERO.id]: OLD_HERO });
        await run(`localStorage.setItem('fl_characters', ${JSON.stringify(saved)}); localStorage.setItem('fl_last_char_id', '${OLD_HERO.id}'); setTimeout(() => location.reload(), 100); 1`);
        await sleep(2500);
        await tap('Otevřít menu');
        await tap('Export');
        await tap('Celá záloha');
        old = await copyBackup();
        if (!old.backup) throw new Error('Stará appka nedala žiadnu zálohu.');
        return old.worked ? 'cez schránku' : `schránka jej tu ${old.said ? 'zlyhala' : 'neodpovedala'}, text prenesiem bokom`;
    });
    await step('otvorí sa', async () => {
        const time = start(ACTIVITY);
        await attach();
        await sees('Vytvořit postavu');
        await sleep(2500);
        await setDice(false);
        return `${time} ms`;
    });
    await step('prevezme postavu zo zálohy starej', async () => {
        await tap('Načíst zálohu');
        await pasteBackup(old.worked ? '' : old.backup);
        await tap('Načíst', true);
        await sees(OLD_HERO.name, 'header');
        // Výbava, zásoby, mince aj talent prešli bez straty.
        const moved = () => run(`(() => {
            const hero = Object.values(JSON.parse(localStorage.getItem('fl_characters') || '{}'))[0];
            return hero ? [hero.weapons[0]?.name, hero.armor?.name, hero.inventory[0]?.name, hero.consumables.arrows, hero.money.silver, hero.skills.marksmanship, hero.talents.find(one => one.id === 'path_of_the_arrow')?.rank, hero.attributes.strength.current].join(', ') : '';
        })()`);
        const wanted = 'Krátký luk, Kožená zbroj, Lano, K10, 7, 3, 2, 3';
        await waitFor('uloženú postavu', moved);
        if (await moved() !== wanted) throw new Error(`Prenos nie je úplný: ${await moved()} namiesto ${wanted}`);
    });
    await step('skopíruje vlastnú zálohu do schránky', async () => {
        const { said, worked, backup } = await copyBackup();
        if (!worked) throw new Error(`Kopírovanie zlyhalo, appka hlási: ${said || 'nič'}.`);
        const pasted = await pasteBackup();
        if (pasted.replace(/\r/g, '') !== backup) throw new Error(`V schránke je niečo iné: ${pasted.slice(0, 200)}`);
        await tap('Vložit text');
    });
    await step('otvorí všetky štyri strany', async () => {
        for (const [tab, words] of [['Boj', 'Kdo hraje první'], ['Výprava', 'Co teď děláš'], ['Knihy', 'Najít cokoli'], ['Deník', 'Svaly']]) {
            await tap(tab, true);
            await sees(words, 'main');
            await sleep(900);
        }
    });
    await step('nič nie je pod lištami systému', async () => {
        const [above, below, start] = [bar('statusBars'), bar('navigationBars'), webViewTop(ID)];
        if (!above || !below || start === null) return 'nezmerané';
        const page = await run(`(() => {
            const edges = (where, side) => [...document.querySelectorAll(where + ' button')].filter(node => node.offsetParent !== null).map(node => node.getBoundingClientRect()[side] * devicePixelRatio);
            return { top: Math.min(...edges('[data-mobile-header]', 'top')), bottom: Math.max(...edges('nav[aria-label="Hlavní"]', 'bottom')), pixel: devicePixelRatio };
        })()`);
        // Výška strany sa zaokrúhľuje na celé pixely stránky, o jeden sa preto smie minúť.
        const gaps = { hore: Math.round(start + page.top - above.bottom), dole: Math.round(below.top - start - page.bottom) };
        if (Math.min(gaps.hore, gaps.dole) < -page.pixel - 1) throw new Error(`Ovládanie zasahuje pod lišty: ${JSON.stringify({ gaps, above, below, start, page })}`);
        return `rezerva hore ${gaps.hore} px, dole ${gaps.dole} px`;
    });
    await step('hodí plochými kockami', () => roll(false));
    await step('tlačidlo Späť zavrie list a appku nechá otvorenú', async () => {
        back();
        await waitFor('zavretý list', () => run(`!document.querySelector('[role=dialog]')`));
        if (!adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity.*/)?.[0].includes(ID)) throw new Error('Appka nie je v popredí.');
    });
    await step('v boji nezhasne displej', async () => {
        await tap('Boj', true);
        await tap('Začít boj');
        await sleep(2500);
        const awake = adb('shell', 'dumpsys', 'window', 'windows').split(/Window #\d+/).some(part => part.includes(ACTIVITY.split('/')[0]) && /KEEP_SCREEN_ON/.test(part));
        if (!awake) throw new Error('Okno nemá KEEP_SCREEN_ON.');
        back();
        await sleep(700);
    });
    await step('skratka z ikony otvorí výpravu', async () => {
        start(ACTIVITY, '-a', 'android.intent.action.VIEW', '-d', `${ID}://vyprava`);
        await attach();
        await sees('Co teď děláš', 'main');
    });
    await step('na šírku nič nepretečie', async () => {
        adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0');
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '1');
        await waitFor('otočenie', () => run('innerWidth > innerHeight'));
        await sleep(1200);
        const over = await run('document.documentElement.scrollWidth - innerWidth');
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '0');
        await waitFor('otočenie späť', () => run('innerWidth < innerHeight'));
        if (over > 0) throw new Error(`Strana pretiekla o ${over} px.`);
    });
    await step('po vypnutí a zapnutí má postavu stále uloženú', async () => {
        adb('shell', 'am', 'force-stop', ID);
        start(ACTIVITY);
        await attach();
        await sees(OLD_HERO.name, 'header');
        await waitFor('rozmery líšt systému', () => run(`document.documentElement.style.getPropertyValue('--safe-area-inset-top') !== ''`));
    });
    await step('z pozvánky vstúpi do družiny a hrá naživo s Vypravěčom', async () => {
        adb('reverse', `tcp:${new URL(SERVER).port}`, `tcp:${new URL(SERVER).port}`);
        const narrator = await narrate(SERVER);
        // Úvodzovky pre shell v telefóne, inak by odkaz rozdelil na znaku &.
        start(ACTIVITY, '-a', 'android.intent.action.VIEW', '-d', `'${ID}://pozvanka?server=${encodeURIComponent(SERVER)}&kod=${narrator.code}'`);
        await attach();
        await sees(PARTY, '[role=dialog]');
        const typing = await write('Jak se jmenuješ ty', 'Petr');
        await tap('Přidat se', true);
        await sees('Co o mně vidí ostatní', '[role=dialog]');
        back();
        const hero = await narrator.hero(OLD_HERO.name);
        if (hero.inventory?.[0]?.name !== 'Lano') throw new Error(`Vypravěč vidí v batohu: ${JSON.stringify(hero.inventory)}`);
        await narrator.turn();
        await sees('Den 5, večer', 'main');
        await narrator.give(hero.doc, 'Runový klíč');
        await waitFor('dar v batohu', () => run(`(localStorage.getItem('fl_characters') || '').includes('Runový klíč')`));
        // A opačne: čo hráč zmení v telefóne, vidí Vypravěč.
        await tap('Deník', true);
        await tap('Hladový');
        await narrator.change(hero.doc, 'hladu postavy', ({ conditions }) => conditions?.hungry === true);
        await tap('Hladový');
        narrator.close();
        return typing ? 'ťuká aj nad klávesnicou' : `klávesnicu appka nezbadala, ${adb('shell', 'dumpsys', 'input_method').match(/mInputShown=\w+/)?.[0] || 'systém nič nehlási'}`;
    });
    await step(LAST, async () => {
        const able = await knows3d();
        await setDice(true);
        await roll(able);
        shot('hod');
        return able ? '' : 'tento emulátor 3D zakazuje, appka hodila plochými';
    });
};
/* Čo sa stalo s emulátorom na počítači, ktorý ho spúšťa. */
const host = () => {
    try { return execFileSync('sh', ['-c', 'adb devices | tail -n +2; pgrep -a qemu | cut -c1-90; uptime; free -m | head -2; sudo dmesg | tail -6 | cut -c1-220'], { encoding: 'utf8', timeout: 20000 }).trim(); } catch (error) { return error.message; }
};
/* Čerstvý systém po štarte ešte dobieha a pod záťažou stráca dotyky. Počká, kým má
   procesor aspoň sedem sekúnd zväčša voľno, najviac však minútu a pol. */
const calm = async () => {
    const load = () => {
        const times = adb('shell', 'head', '-1', '/proc/stat').split(/\s+/).slice(1).map(Number);
        return { idle: times[3] + times[4], all: times.reduce((sum, time) => sum + time, 0) };
    };
    let before = load();
    for (let turn = 0, quiet = 0; turn < 36 && quiet < 3; turn += 1) {
        await sleep(2500);
        const now = load();
        quiet = (now.idle - before.idle) / (now.all - before.all) > 0.6 ? quiet + 1 : 0;
        before = now;
    }
};
let device = '';
const report = (kind, more = '') => note(kind, device.split('\n')[0], `${device.split('\n')[1]}\n${done.map(line => `✔ ${line}`).join('\n')}${more}`);

try {
    // Skratky z ikony smie skúšať len root. Prepnutie reštartuje adb, preto hneď na začiatku.
    adb('root');
    await sleep(3000);
    adb('wait-for-device');
    // Hlásenia „neodpovedá“ iných appiek by zakryli tú našu.
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
    // Rovnaké rozloženie, ale menej ako polovica bodov na kreslenie.
    adb('shell', 'wm', 'size', '720x1600');
    adb('shell', 'wm', 'density', '280');
    await calm();
    closeDialogs();
    device = `Android ${adb('shell', 'getprop', 'ro.build.version.release')}\n${adb('shell', 'dumpsys', 'webviewupdate').match(/Current WebView package[^:]*: \(([^)]+)\)/)?.[1] || 'WebView ?'}`;
    await step('nainštaluje sa vedľa 1.8.x', async () => {
        adb('install', '-r', oldApk);
        adb('install', '-r', apk);
        const installed = adb('shell', 'pm', 'list', 'packages', OLD_ID).split(/\s+/).sort().join(' ');
        if (installed !== `package:${OLD_ID} package:${ID}`) throw new Error(`Nainštalované: ${installed}`);
    });
    /* Čerstvo naštartovaný systém vie okno appky sám obnoviť (napr. keď nastaví
       farby podľa tapety) alebo ju zavrieť spolu so službami Google, od ktorých práve
       niečo čítala. Spojenie sa tým preruší, no nie je to pád a prechádzka sa zopakuje. */
    for (let turn = 1; ; turn += 1) {
        try {
            await walk();
            break;
        } catch (error) {
            await sleep(2000);
            const events = log(LIFE, 'events');
            const alive = pidof(target) === pid || new RegExp(`am_kill.*,${pid},.*depends on provider`).test(events);
            if (!error.lost || turn === 3 || !alive) throw error;
            note('warning', 'Zásah systému', `Pri kroku „${current}“ systém obnovil alebo zavrel appku (proces ${pid}), skúšam odznova.\n${events}`);
            [ID, OLD_ID].forEach(id => adb('shell', 'pm', 'clear', id));
            done.length = 1;
        }
    }
    const crash = adb('logcat', '-b', 'crash', '-d');
    if (crash.includes(ID)) throw new Error(`Pád appky:\n${crash.slice(0, 2500)}`);
    if (errors.length) throw new Error(`Chyby v appke:\n${[...new Set(errors)].join('\n').slice(0, 2500)}`);
    report('notice');
} catch (error) {
    let alive = false;
    try { alive = call(['shell', 'echo', 'zije'], 20000) === 'zije'; } catch { /* emulátor neodpovedá */ }
    if (alive) {
        writeFileSync('appka-nepresla', current);
        try { shot('chyba'); } catch { /* obrazovka je len na pomoc */ }
        note('error', 'Skúška APK', `Pri kroku „${current}“: ${error.message}\nHotové: ${done.join(', ') || 'nič'}\nProces ${target}: ${pid || '–'} → ${pidof(target) || 'nebeží'}\n${[...new Set(errors)].slice(0, 5).join('\n')}`);
        note('error', 'Pád', log(/./, 'crash') || 'V zázname pádov nič nie je.');
        note('error', 'Udalosti', log(LIFE, 'events'));
        if (pid) note('error', 'Záznam', log(/^[WEF]\//, 'main,system', `--pid=${pid}`));
        process.exitCode = 1;
    } else if (current === LAST) {
        // Appka v telefóne celý systém nezhodí, toto je grafika emulátora.
        report('warning', `\n? 3D kocky: prestal odpovedať celý emulátor, nie appka. Všetko ostatné prešlo.\n${host()}`);
    } else {
        note('warning', 'Emulátor', `Pri kroku „${current}“ prestal odpovedať celý emulátor, nie appka: ${error.message}\nHotové: ${done.join(', ') || 'nič'}\n${host()}`);
        process.exitCode = 1;
    }
} finally {
    page?.close();
}
process.exit();
