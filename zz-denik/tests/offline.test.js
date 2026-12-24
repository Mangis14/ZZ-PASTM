import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { offlinePlugin } from '../scripts/offlinePlugin.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const build = (bundle) => {
    const plugin = offlinePlugin();
    let worker = '';
    plugin.configResolved({ publicDir: fileURLToPath(new URL('../public', import.meta.url)) });
    plugin.generateBundle.handler.call({ emitFile: ({ source }) => { worker = source; } }, null, bundle);
    return { worker, files: JSON.parse(worker.match(/const FILES = (\[.*\]);/)[1]), version: worker.match(/PREFIX \+ '(\w+)'/)[1] };
};
const page = { fileName: 'index.html', source: '<html></html>' };
const script = (code) => ({ 'index.html': page, 'assets/a.js': { fileName: 'assets/a.js', code } });

test('service worker pozná celý build, každá zmena je nová verzia', () => {
    const first = build(script('1'));
    assert.ok(first.files.includes('./index.html') && first.files.includes('./assets/a.js') && first.files.includes('./manifest.webmanifest'));
    assert.equal(new Set(first.files).size, first.files.length);
    assert.equal(build(script('1')).version, first.version);
    assert.notEqual(build(script('2')).version, first.version);
    assert.doesNotThrow(() => new Function('self', 'caches', 'fetch', first.worker));
});

/* Service worker s umelou sieťou a úložiskom; vráti, čo sa uložilo. */
const install = async (answer) => {
    const { worker, files } = build(script('1'));
    const stored = new Map();
    const running = { now: 0, most: 0 };
    const events = {};
    const caches = { open: async () => ({ put: async (file, response) => { stored.set(file, response); } }), match: async () => undefined };
    const fetch = async (file) => {
        running.now += 1;
        running.most = Math.max(running.most, running.now);
        await new Promise(resolve => setTimeout(resolve, 1));
        running.now -= 1;
        return answer(file);
    };
    new Function('self', 'caches', 'fetch', worker)({ addEventListener: (name, handler) => { events[name] = handler; } }, caches, fetch);
    let done = null;
    events.install({ waitUntil: (promise) => { done = promise; } });
    return { done, stored, files, running };
};
const reply = (file, type = file.endsWith('.html') ? 'text/html; charset=utf-8' : 'image/png') => ({ ok: true, status: 200, body: file, headers: new Headers({ 'Content-Type': type }) });

test('service worker uloží celú appku po kúskoch a stránku pod cudzím menom odmietne', async () => {
    const good = await install(reply);
    await good.done;
    assert.deepEqual([...good.stored.keys()].sort(), good.files);
    assert.ok(good.running.most <= 4, `naraz sa sťahovalo ${good.running.most} súborov`);
    const wrong = await install(file => reply(file, 'text/html'));
    await assert.rejects(wrong.done, /200/);
    const missing = await install(file => ({ ...reply(file), ok: !file.endsWith('a.js'), status: 404 }));
    await assert.rejects(missing.done, /a\.js: 404/);
});

test('presmerovanú stránku uloží ako čistú, inak by sa bez signálu neotvorila', async () => {
    const { done, stored } = await install(file => ({ ...reply(file), redirected: file.endsWith('.html'), blob: async () => new Blob(['<p>denník</p>']) }));
    await done;
    const page = stored.get('./index.html');
    assert.equal(page.redirected, false);
    assert.equal(await page.text(), '<p>denník</p>');
    assert.match(page.headers.get('content-type'), /text\/html/);
});

test('skratky z plochy majú všetky platformy rovnaké a appka ich pozná', () => {
    const known = [...read('src/native/launch.js').match(/const TARGETS = new Map\(\[([\s\S]*?)\n\]\);/)[1].matchAll(/^\s+\['(\w+)',/gm)].map(match => match[1]).sort();
    const web = JSON.parse(read('public/manifest.webmanifest')).shortcuts;
    const android = read('android/app/src/main/res/xml/shortcuts.xml');
    const ios = read('ios/App/App/Info.plist');
    assert.deepEqual(web.map(({ url }) => url.split('=')[1]).sort(), known);
    assert.deepEqual([...android.matchAll(/android:data="[\w.]+:\/\/(\w+)/g)].map(match => match[1]).sort(), known);
    assert.deepEqual([...ios.matchAll(/UIApplicationShortcutItemType<\/key>\s*<string>(\w+)/g)].map(match => match[1]).sort(), known);
    web.forEach(({ icons }) => icons.forEach(({ src }) => assert.ok(readFileSync(new URL(`../public/${src}`, import.meta.url)).length > 0, src)));
});

/* S iným ID by sa nová verzia nainštalovala ako ďalšia appka a postavy by ostali v tej predošlej. */
test('ID appky je všade rovnaké a nemení sa', () => {
    const all = (path, pattern) => [...new Set([...read(path).matchAll(pattern)].map(match => match[1]))];
    const id = ['com.zz.denik2'];
    assert.deepEqual(all('android/app/build.gradle', /applicationId "([^"]+)"/g), id);
    assert.deepEqual(all('android/app/src/main/res/values/strings.xml', /(?:package_name|custom_url_scheme)">([^<]+)</g), id);
    assert.deepEqual(all('android/app/src/main/res/xml/shortcuts.xml', /(?:targetPackage="|android:data=")([\w.]+)/g), id);
    assert.deepEqual(all('capacitor.config.json', /"appId": "([^"]+)"/g), id);
    assert.deepEqual(all('ios/App/App.xcodeproj/project.pbxproj', /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g), id);
});

test('verzia je všade rovnaká', () => {
    const { version } = JSON.parse(read('package.json'));
    assert.equal(JSON.parse(read('package-lock.json')).version, version);
    assert.equal(read('android/app/build.gradle').match(/versionName "([^"]+)"/)[1], version);
    const ios = read('ios/App/App.xcodeproj/project.pbxproj');
    assert.deepEqual([...new Set([...ios.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map(match => match[1]))], [version]);
    assert.deepEqual([...new Set([...ios.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map(match => match[1]))], [read('android/app/build.gradle').match(/versionCode (\d+)/)[1]]);
});
