/* Textúra so symbolmi na stenách kociek: číslice, lebka a meče (1–4).
   Kreslí sa z tých istých ciest ako ikony, písmo je Grenze Gotisch. */
import { SKULL, SWORDS } from '../ui/glyphs.js';

export const ATLAS_GRID = 5;
const SKULL_CELL = 12;
const SWORDS_CELL = 13;
const SIZE = 1024;

const cellXY = (index) => [index % ATLAS_GRID, Math.floor(index / ATLAS_GRID)];

/* Ktorý symbol patrí na stenu: kocky zásob a k66 ukazujú čísla, bojové
   lebku na jednotke a meče od šestky (artefakt až štyri). */
export const faceCell = (kind, value) => {
    if (kind === 'number') return cellXY(value - 1);
    if (value === 1 && (kind === 'base' || kind === 'gear')) return cellXY(SKULL_CELL);
    if (kind === 'artifact') {
        if (value < 6) return cellXY(value - 1);
        const swords = value >= 12 ? 4 : value >= 10 ? 3 : value >= 8 ? 2 : 1;
        return cellXY(SWORDS_CELL + swords - 1);
    }
    return value === 6 ? cellXY(SWORDS_CELL) : cellXY(value - 1);
};

const SWORD_SPOTS = {
    1: [[0.5, 0.5, 0.98]],
    2: [[0.27, 0.5, 0.54], [0.73, 0.5, 0.54]],
    3: [[0.5, 0.25, 0.5], [0.25, 0.73, 0.5], [0.75, 0.73, 0.5]],
    4: [[0.26, 0.26, 0.48], [0.74, 0.26, 0.48], [0.26, 0.74, 0.48], [0.74, 0.74, 0.48]]
};

export const drawAtlas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext('2d');
    const cell = SIZE / ATLAS_GRID;
    context.fillStyle = '#fff';
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';

    const glyph = (path, index, spot) => {
        const [column, row] = cellXY(index);
        const [cx, cy, size] = spot;
        const scale = (cell * 0.92 * size) / 24;
        context.save();
        context.translate((column + 0.5) * cell + (cx - 0.5) * cell * 0.92, (row + 0.5) * cell + (cy - 0.5) * cell * 0.92);
        context.scale(scale, scale);
        context.translate(-12, -12);
        context.fill(new Path2D(path), 'evenodd');
        context.restore();
    };

    for (let value = 1; value <= 12; value += 1) {
        const [column, row] = cellXY(value - 1);
        const text = String(value);
        context.font = `700 ${cell * (text.length > 1 ? 0.82 : 1)}px "Grenze Gotisch", Georgia, serif`;
        const box = context.measureText(text);
        const middle = (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
        const y = (row + 0.5) * cell + middle;
        context.fillText(text, (column + 0.5) * cell, y);
        if (value === 6 || value === 9) {
            context.fillRect((column + 0.32) * cell, (row + 0.9) * cell, cell * 0.36, cell * 0.05);
        }
    }
    glyph(SKULL, SKULL_CELL, [0.5, 0.5, 0.98]);
    [1, 2, 3, 4].forEach(amount => SWORD_SPOTS[amount].forEach(spot => glyph(SWORDS, SWORDS_CELL + amount - 1, spot)));
    return canvas;
};

/* Číslice potrebujú načítané písmo; bez neho sa použije náhradné. */
export const loadDiceFont = () => (
    document.fonts?.load ? Promise.race([
        document.fonts.load('700 80px "Grenze Gotisch"', '0123456789'),
        new Promise(resolve => setTimeout(resolve, 1200))
    ]).catch(() => {}) : Promise.resolve()
);
