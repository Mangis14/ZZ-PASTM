import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { insideOf, isAndroid, isApple } from '../src/native/browser.js';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A546B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.200 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

test('okno vo vnútri inej appky sa rozpozná, prehliadače nie', () => {
    assert.equal(insideOf(`${ANDROID} [FB_IAB/Orca-Android;FBAV/488.0.0.71.119;]`), 'Messenger');
    assert.equal(insideOf(`${ANDROID} [FB_IAB/MESSENGER;FBAV/310.0.0.0;]`), 'Messenger');
    assert.equal(insideOf(`${IPHONE} Mobile/22B83 [FBAN/MessengerLiteForiOS;FBAV/488.0.0.30.103;FBDV/iPhone15,2]`), 'Messenger');
    assert.equal(insideOf(`${ANDROID} [FB_IAB/FB4A;FBAV/493.0.0.0;]`), 'Facebook');
    assert.equal(insideOf(`${IPHONE} Mobile/22B83 Instagram 361.0.0.35.82 (iPhone15,2; iOS 18_1)`), 'Instagram');
    assert.equal(insideOf(ANDROID), '', 'neznáma appka');
    [
        'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
        'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
        `${IPHONE} Version/18.1 Mobile/15E148 Safari/604.1`,
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    ].forEach(agent => assert.equal(insideOf(agent), null, agent));
});

/* Vite prepíše novšiu syntax, chýbajúce funkcie však nedoplní. Tieto nepozná Chrome 87
   ani Safari 14 a appka by na staršom telefóne spadla. */
test('appka nepoužíva funkcie, ktoré staršie telefóny nemajú', () => {
    const NEW = /\bObject\.(hasOwn|groupBy)\(|[\w)\]]\.at\(-?\d|\.(replaceAll|findLast|findLastIndex|toSorted|toReversed|toSpliced)\(|\bstructuredClone\(|\brandomUUID\b|\bAbortSignal\.(timeout|any)\b|\(\?<[=!]/;
    const folder = fileURLToPath(new URL('../src', import.meta.url));
    const found = readdirSync(folder, { recursive: true }).filter(name => /\.jsx?$/.test(name))
        .flatMap(name => readFileSync(join(folder, name), 'utf8').split('\n').map((line, index) => (NEW.test(line) ? `${name}:${index + 1} ${line.trim().slice(0, 90)}` : null)))
        .filter(Boolean);
    assert.deepEqual(found, []);
});

test('Android a zariadenia od Apple, aj iPad, ktorý sa tvári ako Mac', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
    assert.deepEqual([isAndroid(ANDROID), isAndroid(IPHONE)], [true, false]);
    assert.deepEqual([isApple(IPHONE), isApple(ANDROID), isApple(mac, 0), isApple(mac, 5)], [true, false, false, true]);
});
