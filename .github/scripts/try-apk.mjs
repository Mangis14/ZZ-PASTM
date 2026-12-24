/* Skúška APK v emulátore: nainštaluje ho vedľa starej 1.8.x a prejde ako hráč.
   Do appky sa pripája cez DevTools vo WebView (debug APK ich má zapnuté), takže
   nepotrebuje žiadnu knižnicu. Výsledok je pri behu workflow ako poznámka.

   node .github/scripts/try-apk.mjs nové.apk staré.apk */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const [apk, oldApk] = process.argv.slice(2);
const ID = 'com.zz.denik2';
const OLD_ID = 'com.zz.denik';
const ACTIVITY = `${ID}/com.zz.denik.MainActivity`;
const PORT = 9222;

const sleep = (time) => new Promise(resolve => setTimeout(resolve, time));
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 26 }).trim();
const note = (kind, title, text) => console.log(`::${kind} title=${title}::${String(text).replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A').slice(0, 3900)}`);

// Záloha v tvare, v akom ju dáva „Kopírovat text“ v 1.8.x.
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
let page = null;
let pid = '';
const pidof = () => { try { return adb('shell', 'pidof', ID); } catch { return ''; } };

const connect = (address) => new Promise((resolve, reject) => {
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
            errors.push(params.args.map(arg => arg.value ?? arg.description ?? '').join(' '));
        }
    };
    socket.onerror = () => reject(new Error('Spojenie s appkou zlyhalo.'));
    socket.onclose = () => [...waiting.keys()].forEach(id => settle(id, one => one.fail(lost())));
    socket.onopen = () => send('Runtime.enable').then(() => resolve({ send, close: () => socket.close() }), reject);
});
const attach = async () => {
    page?.close();
    for (let turn = 0; turn < 90; turn += 1) {
        try {
            pid = pidof();
            adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`);
            const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
            const found = pages.find(({ type, url }) => type === 'page' && /^https?:\/\/localhost/.test(url));
            if (found) { page = await connect(found.webSocketDebuggerUrl); return; }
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
/* Ťukne prstom do stredu tlačidla; keď ich je viac, do najvrchnejšieho. */
const tap = async (label, exact = false) => {
    const place = `(() => {
        const name = ${JSON.stringify(label)};
        const fits = (value) => ${exact ? 'value === name' : 'value.startsWith(name)'};
        const node = [...document.querySelectorAll('button, [role=button]')].filter(item => item.offsetParent !== null).reverse()
            .find(item => fits(item.textContent.trim()) || fits(item.getAttribute('aria-label') || ''));
        if (!node) return null;
        node.scrollIntoView({ block: 'center' });
        const box = node.getBoundingClientRect();
        const spot = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        return node.contains(document.elementFromPoint(spot.x, spot.y)) ? spot : null;
    })()`;
    let spot = null;
    await waitFor(`tlačidlo „${label}“`, async () => { spot = await run(place); return spot; });
    await sleep(250);
    spot = await run(place) || spot;
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [spot] });
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(600);
};

const shots = 'shots';
mkdirSync(shots, { recursive: true });
let count = 0;
const shot = (name) => {
    count += 1;
    writeFileSync(`${shots}/${String(count).padStart(2, '0')}-${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
};
const start = (...args) => adb('shell', 'am', 'start', '-W', '-n', ACTIVITY, ...args);
const back = () => adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');

/* Kde na displeji leží WebView: súčet posunov v strome okien. */
const webViewTop = () => {
    const views = adb('shell', 'dumpsys', 'activity', ACTIVITY).split('\n')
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
const log = (pattern, buffers) => {
    try { return adb('logcat', '-d', '-v', 'brief', '-b', buffers).split('\n').filter(line => pattern.test(line)).slice(-28).join('\n').slice(-3600); } catch { return ''; }
};

const done = [];
let current = '';
const step = async (name, action) => {
    current = name;
    console.log(`… ${name}`);
    const extra = await action();
    done.push(extra ? `${name} (${extra})` : name);
    console.log(`✔ ${done.at(-1)}`);
};

const walk = async () => {
    await step('otvorí sa', async () => {
        adb('logcat', '-c');
        const time = start().match(/TotalTime: (\d+)/)?.[1];
        await attach();
        await sees('Vytvořit postavu');
        await sleep(2500);
        shot('obalka');
        return `${time} ms`;
    });
    await step('prevezme postavu zo zálohy 1.8.x', async () => {
        await tap('Načíst zálohu');
        await tap('Vložit text');
        await run(`document.querySelector('textarea').focus()`);
        await page.send('Input.insertText', { text: JSON.stringify({ stara: OLD_HERO }) });
        await tap('Načíst', true);
        await sees(OLD_HERO.name, 'header');
        shot('postavy');
    });
    await step('otvorí všetky štyri strany', async () => {
        for (const [tab, words] of [['Boj', 'Kdo hraje první'], ['Výprava', 'Co teď děláš'], ['Knihy', 'Najít cokoli'], ['Deník', 'Svaly']]) {
            await tap(tab, true);
            await sees(words, 'main');
            await sleep(900);
            shot(tab.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase());
        }
    });
    await step('nič nie je pod lištami systému', async () => {
        const [above, below, start] = [bar('statusBars'), bar('navigationBars'), webViewTop()];
        if (!above || !below || start === null) return 'nezmerané';
        const page = await run(`(() => {
            const edges = (where, side) => [...document.querySelectorAll(where + ' button')].filter(node => node.offsetParent !== null).map(node => node.getBoundingClientRect()[side] * devicePixelRatio);
            return { top: Math.min(...edges('[data-mobile-header]', 'top')), bottom: Math.max(...edges('nav[aria-label="Hlavní"]', 'bottom')) };
        })()`);
        const gaps = { hore: Math.round(start + page.top - above.bottom), dole: Math.round(below.top - start - page.bottom) };
        if (gaps.hore < -1 || gaps.dole < -1) throw new Error(`Ovládanie zasahuje pod lišty: ${JSON.stringify({ gaps, above, below, start, page })}`);
        return `rezerva hore ${gaps.hore} px, dole ${gaps.dole} px`;
    });
    await step('hodí kockami', async () => {
        await tap('Boj zblízka');
        await sees('Hodit', '[role=dialog]');
        await tap('Hodit');
        await sees('Hotovo', '[role=dialog]');
        await sleep(600);
        shot('hod');
        return await run(`document.querySelector('[role=dialog] canvas') ? '3D' : 'ploché'`);
    });
    await step('tlačidlo Späť zavrie list a appku nechá otvorenú', async () => {
        back();
        await waitFor('zavretý list', () => run(`!document.querySelector('[role=dialog]')`));
        if (!adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity.*/)?.[0].includes(ID)) throw new Error('Appka nie je v popredí.');
    });
    await step('v boji nezhasne displej', async () => {
        await tap('Boj', true);
        await tap('Začít boj');
        await sleep(2500);
        shot('boj-karta');
        const awake = adb('shell', 'dumpsys', 'window', 'windows').split(/Window #\d+/).some(part => part.includes(ACTIVITY.split('/')[0]) && /KEEP_SCREEN_ON/.test(part));
        if (!awake) throw new Error('Okno nemá KEEP_SCREEN_ON.');
        back();
        await sleep(700);
    });
    await step('skratka z ikony otvorí výpravu', async () => {
        start('-a', 'android.intent.action.VIEW', '-d', `${ID}://vyprava`);
        await attach();
        await sees('Co teď děláš', 'main');
    });
    await step('na šírku nič nepretečie', async () => {
        adb('shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0');
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '1');
        await waitFor('otočenie', () => run('innerWidth > innerHeight'));
        await sleep(1200);
        shot('na-sirku');
        const over = await run('document.documentElement.scrollWidth - innerWidth');
        adb('shell', 'settings', 'put', 'system', 'user_rotation', '0');
        await waitFor('otočenie späť', () => run('innerWidth < innerHeight'));
        if (over > 0) throw new Error(`Strana pretiekla o ${over} px.`);
    });
    await step('po vypnutí a zapnutí má postavu stále uloženú', async () => {
        adb('shell', 'am', 'force-stop', ID);
        start();
        await attach();
        await sees(OLD_HERO.name, 'header');
        shot('po-restarte');
    });
};

try {
    // Skratky z ikony smie skúšať len root. Prepnutie reštartuje adb, preto hneď na začiatku.
    adb('root');
    await sleep(3000);
    adb('wait-for-device');
    await step('nainštaluje sa vedľa 1.8.x', async () => {
        adb('install', '-r', oldApk);
        adb('install', '-r', apk);
        const installed = adb('shell', 'pm', 'list', 'packages', OLD_ID).split(/\s+/).sort().join(' ');
        if (installed !== `package:${OLD_ID} package:${ID}`) throw new Error(`Nainštalované: ${installed}`);
    });
    /* Čerstvo naštartovaný systém vie okno appky sám obnoviť (napr. keď nastaví
       farby podľa tapety) a tým zavrie spojenie. Keď proces žije ďalej, nie je to
       pád a prechádzka sa zopakuje od začiatku. */
    for (let turn = 1; ; turn += 1) {
        try {
            await walk();
            break;
        } catch (error) {
            await sleep(2000);
            if (!error.lost || turn === 3 || pidof() !== pid) throw error;
            note('warning', 'Obnovené okno', `Pri kroku „${current}“ systém obnovil okno appky (proces ${pid} žije), skúšam odznova.\n${log(/wm_(re)?(launch|start|create|destroy)|configuration_changed/i, 'events')}`);
            adb('shell', 'pm', 'clear', ID);
            done.length = 1;
        }
    }
    const crash = adb('logcat', '-b', 'crash', '-d');
    if (crash.includes(ID)) throw new Error(`Pád appky:\n${crash.slice(0, 2500)}`);
    if (errors.length) throw new Error(`Chyby v appke:\n${[...new Set(errors)].join('\n').slice(0, 2500)}`);

    const android = adb('shell', 'getprop', 'ro.build.version.release');
    const webView = adb('shell', 'dumpsys', 'webviewupdate').match(/Current WebView package[^:]*: \(([^)]+)\)/)?.[1] || 'WebView ?';
    note('notice', `Android ${android}`, `${webView}\n${done.map(line => `✔ ${line}`).join('\n')}`);
} catch (error) {
    try { shot('chyba'); } catch { /* obrazovka je len na pomoc */ }
    note('error', 'Skúška APK', `Pri kroku „${current}“: ${error.message}\nHotové: ${done.join(', ') || 'nič'}\nProces: ${pid || '–'} → ${pidof() || 'nebeží'}\n${[...new Set(errors)].slice(0, 5).join('\n')}`);
    note('error', 'Pád', log(/./, 'crash') || 'V zázname pádov nič nie je.');
    note('error', 'Udalosti', log(new RegExp(`${ID.replaceAll('.', '\\.')}|lowmemorykiller|am_low_memory`, 'i'), 'events'));
    note('error', 'Záznam', log(/capacitor|chromium|AndroidRuntime|WebViewFactory|libc|DEBUG|zz\.denik2/i, 'main,system'));
    process.exitCode = 1;
} finally {
    page?.close();
}
process.exit();
