/* Vyrobí grafiku denníka z vlastných ciest – žiadne cudzie obrázky.

     node scripts/build_art.mjs

   Výstup: papier (dlaždica), ručne rezané okraje pre CSS, ikony aplikácie pre
   web, Android a iOS a úvodná obrazovka. Náhoda je so semienkom, takže opakované
   spustenie dá rovnaké súbory. */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMBLEM } from '../src/ui/emblem.js';
import { GLYPHS } from '../src/ui/glyphs.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (path) => {
    const file = join(ROOT, path);
    mkdirSync(dirname(file), { recursive: true });
    return file;
};

const seeded = (seed) => {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
};

/* --- PNG ------------------------------------------------------------------ */
const CRC = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
const crc32 = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(body));
    return Buffer.concat([head, body, tail]);
};
const CHANNELS = { 0: 1, 2: 3, 4: 2, 6: 4 };
const png = (width, height, pixels, colorType = 6) => {
    const channels = CHANNELS[colorType];
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = colorType;
    const raw = Buffer.alloc((width * channels + 1) * height);
    for (let y = 0; y < height; y += 1) {
        const offset = y * (width * channels + 1);
        // Filter Sub zmenší plochy jednej farby aj prechody.
        raw[offset] = 1;
        for (let x = 0; x < width * channels; x += 1) {
            const value = pixels[y * width * channels + x];
            const left = x >= channels ? pixels[y * width * channels + x - channels] : 0;
            raw[offset + 1 + x] = (value - left) & 0xff;
        }
    }
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))
    ]);
};

/* --- Rasterizácia mnohouholníkov ------------------------------------------ */
const parsePolygons = (path) => {
    const polygons = [];
    let current = null;
    const tokens = path.match(/[MLZ]|-?\d*\.?\d+/g) || [];
    for (let index = 0; index < tokens.length; index += 1) {
        const token = tokens[index];
        if (token === 'M') { current = []; polygons.push(current); continue; }
        if (token === 'L') continue;
        if (token === 'Z') { current = null; continue; }
        current.push([Number(token), Number(tokens[index + 1])]);
        index += 1;
    }
    return polygons;
};

/* Pokrytie 0..1 pre každý pixel; evenodd, 4 podriadky × presný vodorovný rozsah. */
const coverage = (path, width, height, transform) => {
    const result = new Float32Array(width * height);
    const polygons = parsePolygons(path).map(points => points.map(transform));
    const SUB = 4;
    for (let row = 0; row < height * SUB; row += 1) {
        const y = (row + 0.5) / SUB;
        const crossings = [];
        polygons.forEach(points => {
            points.forEach(([x1, y1], index) => {
                const [x2, y2] = points[(index + 1) % points.length];
                if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
            });
        });
        crossings.sort((a, b) => a - b);
        const line = Math.floor(row / SUB) * width;
        for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
            const from = Math.max(0, crossings[pair]);
            const to = Math.min(width, crossings[pair + 1]);
            for (let x = Math.floor(from); x < Math.min(width, Math.ceil(to)); x += 1) {
                const part = Math.min(to, x + 1) - Math.max(from, x);
                if (part > 0) result[line + x] += part / SUB;
            }
        }
    }
    return result;
};

const hex = (value) => [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16));

/* Papier: vlákna, škvrny a jemný šum v odtieňoch danej farby. */
const paintGround = (width, height, color, { seed = 7, strength = 1, vignette = 0 } = {}) => {
    const random = seeded(seed);
    const [r, g, b] = hex(color);
    const shade = new Float32Array(width * height);
    for (let index = 0; index < shade.length; index += 1) shade[index] = (random() - 0.5) * 7;
    const fibres = Math.round((width * height) / 900);
    for (let fibre = 0; fibre < fibres; fibre += 1) {
        let x = random() * width;
        let y = random() * height;
        let angle = random() * Math.PI * 2;
        const tone = (random() - 0.55) * 16;
        const length = 8 + random() * 34;
        for (let step = 0; step < length; step += 1) {
            x += Math.cos(angle);
            y += Math.sin(angle);
            angle += (random() - 0.5) * 0.35;
            const px = ((Math.floor(x) % width) + width) % width;
            const py = ((Math.floor(y) % height) + height) % height;
            shade[py * width + px] += tone * (1 - Math.abs(step / length - 0.5));
        }
    }
    const pixels = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const index = y * width + x;
            const dx = (x / width - 0.5) * 2;
            const dy = (y / height - 0.5) * 2;
            const dark = vignette * Math.max(0, dx * dx + dy * dy - 0.5) * 60;
            const add = Math.round((shade[index] * strength) / 4) * 4 - Math.round(dark);
            pixels[index * 4] = Math.max(0, Math.min(255, r + add));
            pixels[index * 4 + 1] = Math.max(0, Math.min(255, g + add * 0.96));
            pixels[index * 4 + 2] = Math.max(0, Math.min(255, b + add * 0.86));
            pixels[index * 4 + 3] = 255;
        }
    }
    return pixels;
};

const blend = (pixels, mask, color) => {
    const [r, g, b] = hex(color);
    for (let index = 0; index < mask.length; index += 1) {
        const a = Math.min(1, mask[index]);
        if (a <= 0) continue;
        pixels[index * 4] = Math.round(pixels[index * 4] * (1 - a) + r * a);
        pixels[index * 4 + 1] = Math.round(pixels[index * 4 + 1] * (1 - a) + g * a);
        pixels[index * 4 + 2] = Math.round(pixels[index * 4 + 2] * (1 - a) + b * a);
        pixels[index * 4 + 3] = Math.max(pixels[index * 4 + 3], Math.round(a * 255));
    }
};

const drawEmblem = (pixels, width, height, { size, ink, cut, dy = 0 }) => {
    const scale = size / 100;
    const left = (width - size) / 2;
    const top = (height - size) / 2 + dy;
    EMBLEM.forEach(([layer, path]) => {
        blend(pixels, coverage(path, width, height, ([x, y]) => [left + x * scale, top + y * scale]), layer === 'ink' ? ink : cut);
    });
};

/* --- Papier pre appku ------------------------------------------------------ */
const INK = '#1c1610';
const PAPER = '#e9dfc8';
{
    // Dlaždica je neutrálna (šedá s priehľadnosťou), farbu dáva téma.
    const size = 256;
    const random = seeded(41);
    const alpha = new Float32Array(size * size);
    const tone = new Float32Array(size * size);
    for (let index = 0; index < alpha.length; index += 1) {
        const value = random();
        tone[index] = value > 0.5 ? 1 : 0;
        alpha[index] = Math.abs(value - 0.5) * 0.085;
    }
    for (let fibre = 0; fibre < 260; fibre += 1) {
        let x = random() * size;
        let y = random() * size;
        let angle = random() * Math.PI * 2;
        const light = random() > 0.6 ? 1 : 0;
        const length = 10 + random() * 46;
        const weight = 0.05 + random() * 0.09;
        for (let step = 0; step < length; step += 1) {
            x += Math.cos(angle);
            y += Math.sin(angle);
            angle += (random() - 0.5) * 0.4;
            const index = (((Math.floor(y) % size) + size) % size) * size + (((Math.floor(x) % size) + size) % size);
            alpha[index] = Math.max(alpha[index], weight);
            tone[index] = light;
        }
    }
    const pixels = Buffer.alloc(size * size * 2);
    for (let index = 0; index < alpha.length; index += 1) {
        pixels[index * 2] = tone[index] ? 255 : 40;
        // Menej odtieňov priehľadnosti = polovičný súbor, okom nerozoznateľné.
        pixels[index * 2 + 1] = Math.round((alpha[index] * 255) / 4) * 4;
    }
    writeFileSync(out('src/assets/paper.png'), png(size, size, pixels, 4));
}

/* --- Drevo ---------------------------------------------------------------
   Dlaždica s vláknami a hrčami; farbu dáva až pozadie podnosu. */
{
    const width = 512;
    const height = 256;
    const random = seeded(4177);
    // Periodický šum: mriežka hodnôt s hladkým prechodom, okraje na seba nadväzujú.
    const lattice = (columns, rows) => {
        const values = Array.from({ length: columns * rows }, () => random());
        const smooth = (t) => t * t * (3 - 2 * t);
        return (x, y) => {
            const gx = (x / width) * columns;
            const gy = (y / height) * rows;
            const x0 = Math.floor(gx);
            const y0 = Math.floor(gy);
            const at = (cx, cy) => values[(((cy % rows) + rows) % rows) * columns + (((cx % columns) + columns) % columns)];
            const fx = smooth(gx - x0);
            const fy = smooth(gy - y0);
            const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
            const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
            return top + (bottom - top) * fy;
        };
    };
    const bend = lattice(4, 6);
    const broad = lattice(3, 14);
    const fibre = lattice(9, 96);
    const hair = lattice(26, 200);
    const pixels = Buffer.alloc(width * height * 2);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const wave = y + bend(x, y) * 26;
            const rings = 0.5 + 0.5 * Math.sin((wave / height) * Math.PI * 2 * 9 + broad(x, wave) * 7);
            const value = rings * 0.36 + fibre(x, wave) * 0.4 + hair(x, wave) * 0.24;
            const dark = value < 0.5;
            const index = (y * width + x) * 2;
            pixels[index] = dark ? 8 : 214;
            pixels[index + 1] = Math.round(dark ? (0.5 - value) * 235 : (value - 0.5) * 62);
        }
    }
    writeFileSync(out('src/assets/wood.png'), png(width, height, pixels, 4));
}

/* --- Rezané okraje pre CSS ------------------------------------------------- */
{
    const wobble = (random, amount) => (random() - 0.5) * 2 * amount;
    const n = (value) => String(Math.round(value * 10) / 10);
    /* Uzavretý tvar „vyrezaný nožom“: obdĺžnik, ktorého hrany majú niekoľko lomov. */
    const cutRect = (random, x0, y0, x1, y1, amount, steps) => {
        const points = [];
        const side = (ax, ay, bx, by, nx, ny) => {
            for (let step = 0; step < steps; step += 1) {
                const t = (step + (step ? wobble(random, 0.18) : 0)) / steps;
                const push = wobble(random, amount);
                points.push([ax + (bx - ax) * t + nx * push, ay + (by - ay) * t + ny * push]);
            }
        };
        side(x0, y0, x1, y0, 0, 1);
        side(x1, y0, x1, y1, 1, 0);
        side(x1, y1, x0, y1, 0, 1);
        side(x0, y1, x0, y0, 1, 0);
        return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join(' ')}Z`;
    };
    const uri = (svg) => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
    const svg = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${extra}>${body}</svg>`;
    const shape = (path, fill = '#000') => `<path fill="${fill}" fill-rule="evenodd" d="${path}"/>`;

    const random = seeded(1312);
    const block = cutRect(random, 1.4, 1.4, 118.6, 58.6, 1.3, 7);
    const blockAlt = cutRect(random, 1.4, 1.4, 118.6, 58.6, 1.3, 6);
    const frame = (width, seed) => {
        const local = seeded(seed);
        return `${cutRect(local, 1, 1, 119, 59, 0.9, 7)} ${cutRect(local, 1 + width, 1 + width, 119 - width, 59 - width, 0.7, 6)}`;
    };
    /* Linka ťahaná brkom: hrúbka sa mení, konce sú špicaté. */
    const rule = (seed, width, thick) => {
        const local = seeded(seed);
        const top = [];
        const bottom = [];
        for (let step = 0; step <= 12; step += 1) {
            const x = (width * step) / 12;
            const taper = step === 0 || step === 12 ? 0.25 : 1;
            top.push([x, 4 - (thick / 2) * taper + wobble(local, 0.35)]);
            bottom.unshift([x, 4 + (thick / 2) * taper + wobble(local, 0.35)]);
        }
        return `M${[...top, ...bottom].map(([x, y]) => `${n(x)} ${n(y)}`).join(' ')}Z`;
    };
    /* Natrhnutý horný okraj listu (opakuje sa vodorovne). */
    const torn = (seed) => {
        const local = seeded(seed);
        const points = [[0, 12], [0, 6]];
        let x = 0;
        while (x < 232) {
            x += 5 + local() * 13;
            if (x >= 232) break;
            points.push([x, 2 + local() * 7]);
        }
        points.push([240, 6], [240, 12]);
        return `M${points.map(([px, py]) => `${n(px)} ${n(py)}`).join(' ')}Z`;
    };

    const themed = (ink, line) => [
        `  --cut-frame: ${uri(svg(120, 60, shape(frame(2.6, 88), ink)))};`,
        `  --cut-line: ${uri(svg(120, 60, shape(frame(1.5, 91), line)))};`,
        `  --cut-rule: ${uri(svg(320, 8, shape(rule(17, 320, 2.6), ink), " preserveAspectRatio='none'"))};`,
        `  --cut-hair: ${uri(svg(320, 8, shape(rule(23, 320, 1.3), line), " preserveAspectRatio='none'"))};`
    ];
    writeFileSync(out('src/styles/cuts.css'), [
        '/* Vygenerované: node scripts/build_art.mjs. Ručne neupravovať. */',
        ':root {',
        `  --cut-block: ${uri(svg(120, 60, shape(block)))};`,
        `  --cut-block-alt: ${uri(svg(120, 60, shape(blockAlt)))};`,
        `  --cut-torn: ${uri(svg(240, 12, shape(torn(5))))};`,
        ...themed('#231c14', '#a8946a'),
        '}',
        '.dark {',
        ...themed('#e9dfc8', '#5a5340'),
        '}',
        ''
    ].join('\n'));
}

/* --- Ikony ----------------------------------------------------------------- */
const icon = (size, { emblem = 0.72, ground = PAPER, ink = INK, cut = PAPER, seed = 3 } = {}) => {
    const pixels = paintGround(size, size, ground, { seed, strength: size < 100 ? 0.4 : 0.9, vignette: 1 });
    drawEmblem(pixels, size, size, { size: size * emblem, ink, cut });
    return png(size, size, pixels);
};
writeFileSync(out('public/icons/icon-192.png'), icon(192));
writeFileSync(out('public/icons/icon-512.png'), icon(512));
writeFileSync(out('public/icons/maskable-512.png'), icon(512, { emblem: 0.58 }));
writeFileSync(out('public/icons/apple-touch-icon.png'), icon(180));
writeFileSync(out('public/icons/favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 112 112"><path fill="${PAPER}" d="M-5 -4 50 -6 105 -5 106 52 104 106 48 105 -6 106Z"/>${EMBLEM.map(([layer, path]) => `<path fill="${layer === 'ink' ? INK : PAPER}" fill-rule="evenodd" d="${path}"/>`).join('')}</svg>\n`);

/* Skratky z plochy (podržanie ikony): značka z denníka na čiernom bloku. */
const SHORTCUTS = { dice: 'Dices', fight: 'Swords', journey: 'Compass', search: 'Search' };
const PLATE = 'M33 6 75 5 103 33 102 75 74 103 34 102 5 74 6 34Z';
const glyphPath = (name) => [GLYPHS[name]].flat().join(' ');
Object.entries(SHORTCUTS).forEach(([id, name]) => {
    const size = 96;
    const pixels = Buffer.alloc(size * size * 4);
    blend(pixels, coverage(PLATE, size, size, ([x, y]) => [x * (size / 108), y * (size / 108)]), INK);
    blend(pixels, coverage(glyphPath(name), size, size, ([x, y]) => [size * 0.24 + x * (size * 0.52 / 24), size * 0.24 + y * (size * 0.52 / 24)]), PAPER);
    writeFileSync(out(`public/icons/shortcut-${id}.png`), png(size, size, pixels));
});

/* Android: vektorové vrstvy pre adaptívnu ikonu, PNG pre staršie verzie. */
const androidPath = (path) => path.replace(/([MZ])/g, ' $1').trim().replace(/M(-?[\d.]+) (-?[\d.]+) /g, 'M$1,$2 L').replace(/L(.*?)(?= ?Z)/g, (_, points) => {
    const numbers = points.trim().split(/\s+/);
    const pairs = [];
    for (let index = 0; index < numbers.length; index += 2) pairs.push(`${numbers[index]},${numbers[index + 1]}`);
    return `L${pairs.join(' ')} `;
});
const vector = (viewport, emblemSize, ink, cut, dp = 108) => {
    const scale = emblemSize / 100;
    const shift = (viewport - emblemSize) / 2;
    return `<?xml version="1.0" encoding="utf-8"?>
<!-- Vygenerované: node scripts/build_art.mjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="${dp}dp"
    android:height="${dp}dp"
    android:viewportWidth="${viewport}"
    android:viewportHeight="${viewport}">
    <group android:scaleX="${scale}" android:scaleY="${scale}" android:translateX="${shift}" android:translateY="${shift}">
${EMBLEM.filter(([layer]) => layer === 'ink' || cut).map(([layer, path]) => `        <path android:fillType="evenOdd" android:fillColor="${layer === 'ink' ? ink : cut}" android:pathData="${androidPath(path)}" />`).join('\n')}
    </group>
</vector>
`;
};
const glyphVector = (name, { plate = null, size = 46 } = {}) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Vygenerované: node scripts/build_art.mjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
${plate ? `    <path android:fillColor="${plate}" android:pathData="${androidPath(PLATE)}" />\n` : ''}    <group android:scaleX="${size / 24}" android:scaleY="${size / 24}" android:translateX="${(108 - size) / 2}" android:translateY="${(108 - size) / 2}">
        <path android:fillType="evenOdd" android:fillColor="${PAPER}" android:pathData="${androidPath(glyphPath(name))}" />
    </group>
</vector>
`;
const RES = 'android/app/src/main/res';
if (existsSync(join(ROOT, RES))) {
    Object.entries(SHORTCUTS).forEach(([id, name]) => {
        writeFileSync(out(`${RES}/drawable/shortcut_${id}.xml`), glyphVector(name, { plate: INK, size: 58 }));
        writeFileSync(out(`${RES}/drawable/shortcut_${id}_glyph.xml`), glyphVector(name));
        writeFileSync(out(`${RES}/drawable-anydpi-v26/shortcut_${id}.xml`), `<?xml version="1.0" encoding="utf-8"?>
<!-- Vygenerované: node scripts/build_art.mjs -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ink"/>
    <foreground android:drawable="@drawable/shortcut_${id}_glyph"/>
</adaptive-icon>
`);
    });
    writeFileSync(out('android/app/src/main/ic_launcher-playstore.png'), icon(512));
    writeFileSync(out(`${RES}/drawable/ic_launcher_foreground.xml`), vector(108, 58, INK, PAPER));
    writeFileSync(out(`${RES}/drawable/ic_launcher_monochrome.xml`), vector(108, 58, '#FF000000', null));
    writeFileSync(out(`${RES}/drawable/splash_icon.xml`), vector(108, 54, PAPER, '#14130f'));
    const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
    Object.entries(densities).forEach(([density, size]) => {
        const folder = join(ROOT, RES, `mipmap-${density}`);
        if (existsSync(folder)) readdirSync(folder).filter(file => /^ic_launcher.*\.(webp|png)$/.test(file)).forEach(file => rmSync(join(folder, file)));
        writeFileSync(out(`${RES}/mipmap-${density}/ic_launcher.png`), icon(size, { emblem: 0.78 }));
        writeFileSync(out(`${RES}/mipmap-${density}/ic_launcher_round.png`), icon(size, { emblem: 0.62 }));
    });
}

/* iOS: jedna ikona 1024 a úvodná obrazovka. */
const IOS = 'ios/App/App/Assets.xcassets';
if (existsSync(join(ROOT, IOS))) {
    const pixels = paintGround(1024, 1024, PAPER, { seed: 3, strength: 0.9, vignette: 1 });
    drawEmblem(pixels, 1024, 1024, { size: 760, ink: INK, cut: PAPER });
    // App Store ikonu s alfa kanálom odmieta – uložíme RGB.
    const rgb = Buffer.alloc(1024 * 1024 * 3);
    for (let index = 0; index < 1024 * 1024; index += 1) pixels.copy(rgb, index * 3, index * 4, index * 4 + 3);
    writeFileSync(out(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`), png(1024, 1024, rgb, 2));
    const splashFolder = join(ROOT, IOS, 'Splash.imageset');
    if (existsSync(splashFolder)) {
        const size = 1366;
        const flat = Buffer.alloc(size * size * 3);
        const [r, g, b] = hex('#14130f');
        for (let index = 0; index < size * size; index += 1) { flat[index * 3] = r; flat[index * 3 + 1] = g; flat[index * 3 + 2] = b; }
        const layer = Buffer.alloc(size * size * 4);
        for (let index = 0; index < size * size; index += 1) { layer[index * 4] = r; layer[index * 4 + 1] = g; layer[index * 4 + 2] = b; layer[index * 4 + 3] = 255; }
        drawEmblem(layer, size, size, { size: 300, ink: PAPER, cut: '#14130f' });
        for (let index = 0; index < size * size; index += 1) layer.copy(flat, index * 3, index * 4, index * 4 + 3);
        const image = png(size, size, flat, 2);
        readdirSync(splashFolder).filter(file => file.endsWith('.png')).forEach(file => writeFileSync(join(splashFolder, file), image));
    }
}

console.log('Grafika hotová.');
