/* Service worker pre webovú verziu: po prvej návšteve funguje denník bez signálu.
   Zoznam súborov aj značka verzie vznikajú pri builde, takže si prehliadač uloží
   presne túto verziu a nezmenené súbory druhýkrát nesťahuje. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const worker = (version, files) => `/* Vygenerované pri builde (scripts/offlinePlugin.js). */
const PREFIX = 'zz-denik-';
const CACHE = PREFIX + '${version}';
const FILES = ${JSON.stringify(files)};

// Hlavička Vary od servera nesmie rozhodovať, či súbor v telefóne máme.
const find = (request) => caches.match(request, { ignoreSearch: true, ignoreVary: true });
const download = async (file) => {
    const response = await fetch(file, { cache: 'reload' });
    if (!response.ok) throw new Error(file + ': ' + response.status);
    return response;
};

// Nová verzia čaká, kým hráč starú nezavrie – uprostred hry sa nič nevymení.
self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await Promise.all(FILES.map(async (file) => {
            const known = file.startsWith('./assets/') ? await find(file) : null;
            await cache.put(file, known || await download(file));
        }));
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

// Stránku berieme zo siete (nová verzia), po 2,5 s alebo bez signálu z telefónu.
const openPage = async (request) => {
    const saved = await find('./index.html');
    if (!saved) return fetch(request);
    return Promise.race([
        fetch(request).then(response => (response.ok ? response : saved.clone())).catch(() => saved.clone()),
        new Promise(resolve => setTimeout(() => resolve(saved.clone()), 2500))
    ]);
};

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
    event.respondWith(request.mode === 'navigate'
        ? openPage(request)
        : find(request).then(saved => saved || fetch(request)));
});
`;

const listFiles = (folder) => (existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => join(entry.parentPath || entry.path, entry.name))
    : []);

export const offlinePlugin = () => {
    let publicDir = '';
    return {
        name: 'zz-offline',
        apply: 'build',
        configResolved(config) { publicDir = config.publicDir; },
        generateBundle: {
            order: 'post',
            handler(_, bundle) {
                const hash = createHash('sha256');
                const built = Object.values(bundle).map(({ fileName, code, source }) => {
                    hash.update(fileName).update(code ?? source ?? '');
                    return fileName;
                });
                const copied = listFiles(publicDir).map(file => {
                    const name = relative(publicDir, file).replaceAll('\\', '/');
                    hash.update(name).update(readFileSync(file));
                    return name;
                });
                const files = [...built, ...copied].filter(name => !name.endsWith('.map')).sort().map(name => `./${name}`);
                this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(hash.digest('hex').slice(0, 12), files) });
            }
        }
    };
};
