/* Dláta na kreslenie stavieb. Kresba má štyri vrstvy, ako farebný drevorez:
   shape = čierny blok, cut = zárezy do papiera, light = žiara okien a ohňa,
   mark = čierna kresba navrchu. Kto potrebuje viac, pridá halo (papierový
   obrys pred mark), bars (papier na mark) a ink (čierna celkom navrchu).
   Všetko sú obyčajné SVG cesty. */
const round = (value) => Math.round(value * 10) / 10;
/* Ruka sa trochu chveje, ale vždy rovnako: kresba sa medzi oknami nemení. */
const shake = (seed) => { const value = Math.sin(seed * 91.7 + 3.1) * 9973; return value - Math.floor(value) - 0.5; };

/* Všetky tvary idú rovnakým smerom, aby sa pri prekrytí navzájom nevyrezali. */
export const poly = (...points) => {
    const area = points.reduce((sum, [x, y], index) => { const [a, b] = points[(index + 1) % points.length]; return sum + x * b - a * y; }, 0);
    return `M${(area < 0 ? [...points].reverse() : points).map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
};
export const box = (x, y, w, h, wobble = 0.6) => {
    const at = (index) => shake(x * 1.3 + y * 2.7 + index) * wobble;
    return poly([x + at(1), y + at(2)], [x + w + at(3), y + at(4)], [x + w + at(5), y + h], [x + at(6), y + h]);
};
export const disc = (x, y, r, corners = 13) => poly(...Array.from({ length: corners }, (_, index) => {
    const angle = (index / corners) * Math.PI * 2 + 0.2;
    const reach = r * (1 + shake(x + y + index) * 0.09);
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
}));
/* Zárez dlátom: na koncoch ostrý, pri začiatku najširší. */
export const gouge = (x1, y1, x2, y2, width = 1) => {
    const [dx, dy] = [x2 - x1, y2 - y1];
    const length = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [(-dy / length) * width * 0.5, (dx / length) * width * 0.5];
    const [mx, my] = [x1 + dx * 0.36, y1 + dy * 0.36];
    return poly([x1, y1], [mx + nx, my + ny], [x2, y2], [mx - nx, my - ny]);
};
/* Oblúk dverí alebo okna, špicatý hore. */
export const arch = (x, y, w, h, top = 0.32) => poly(
    [x, y + h], [x, y + h * top], [x + w * 0.2, y + h * top * 0.42], [x + w * 0.5, y], [x + w * 0.8, y + h * top * 0.42], [x + w, y + h * top], [x + w, y + h]
);

/* Murivo: škáry sa vyrežú len zľava, kam dopadá svetlo; pravá strana ostane v tieni. */
export const stones = (x, y, w, h, { size = 4, lit = 0.7, width = 0.9 } = {}) => {
    let path = '';
    for (let row = 1; row * size < h; row += 1) {
        const line = y + row * size;
        for (let at = x + 0.8 + (row % 2) * size * 0.7; at < x + w * lit; at += size * 1.75) {
            const length = size * (1.05 + shake(at + line) * 0.5);
            if (at + length > x + w - 0.6) break;
            path += gouge(at, line + shake(at) * 0.5, at + length, line + shake(line) * 0.5, width);
            if (row % 2 === 0) path += gouge(at + length + 0.4, line - size * 0.85, at + length + 0.3, line - 0.4, width * 0.7);
        }
    }
    return path;
};
/* Dosky, došky a škridly: zárezy od hrebeňa k odkvapu. */
export const strokes = ([ax, ay], [bx, by], [cx, cy], [dx, dy], count, { lit = 0.75, width = 0.9, broken = true } = {}) => {
    let path = '';
    for (let index = 1; index < count; index += 1) {
        const t = (index / count) * lit + 0.02;
        const top = [ax + (bx - ax) * t, ay + (by - ay) * t];
        const bottom = [dx + (cx - dx) * t, dy + (cy - dy) * t];
        const at = (share) => [top[0] + (bottom[0] - top[0]) * share, top[1] + (bottom[1] - top[1]) * share];
        const split = broken ? 0.42 + shake(index + ax) * 0.3 : 1;
        path += gouge(...at(0.1), ...at(split - 0.05), width);
        if (broken) path += gouge(...at(split + 0.06), ...at(0.94), width);
    }
    return path;
};
export const planks = (x, y, w, h, count, width = 0.8) => strokes([x, y], [x + w, y], [x + w, y + h], [x, y + h], count, { lit: 1, width, broken: false });

/* Cimburie zľava doprava; vracia hornú hranu ako body. */
export const battlement = (x, y, w, teeth, height = 3) => {
    const step = w / (teeth * 2 - 1);
    return Array.from({ length: teeth * 2 - 1 }, (_, index) => {
        const top = index % 2 === 0 ? y : y + height;
        return [[x + index * step, top], [x + (index + 1) * step, top]];
    }).flat();
};
export const crenelled = (x, y, w, h, teeth, height = 3) => poly([x, y + h], ...battlement(x, y, w, teeth, height), [x + w, y + h]);
/* Strecha zboku: hrebeň kratší ako odkvap. */
export const roof = (x, y, w, h, lean = 0.16) => {
    const corners = [[x + w * lean, y], [x + w * (1 - lean), y], [x + w, y + h], [x, y + h]];
    return { shape: poly(...corners), corners };
};
export const flame = (x, y, w, h) => poly(
    [x, y], [x - w * 0.1, y - h * 0.32], [x + w * 0.18, y - h * 0.55], [x + w * 0.2, y - h * 0.82], [x + w * 0.42, y - h * 0.62], [x + w * 0.55, y - h],
    [x + w * 0.72, y - h * 0.55], [x + w * 0.9, y - h * 0.7], [x + w * 1.08, y - h * 0.3], [x + w, y]
);
export const turned = (points, angle, [cx, cy]) => points.map(([x, y]) => {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
});

/* Zloží kusy kresby do štyroch vrstiev. */
export const carve = (...parts) => parts.reduce((all, part) => {
    Object.entries(part).forEach(([layer, value]) => { all[layer] = typeof value === 'string' ? (all[layer] || '') + value : value; });
    return all;
}, { shape: '', cut: '', light: '', mark: '' });

/* --- Kusy stavieb --- */
export const house = (x, y, w, h, roofHeight, { over = 3, tiles = 7, stone = false, lean = 0.14 } = {}) => {
    const top = roof(x - over, y - roofHeight, w + over * 2, roofHeight + 1.4, lean);
    return {
        shape: box(x, y, w, h) + top.shape,
        cut: strokes(...top.corners, tiles) + gouge(x - over + 1, y + 1.6, x + w * 0.8, y + 2, 0.9) + (stone ? stones(x, y + 2, w, h - 2) : '')
    };
};
export const gable = (x, y, w, h, roofHeight, { over = 3, stone = true, size = 4 } = {}) => {
    const mid = x + w / 2;
    return {
        shape: poly([x, y + h], [x, y], [mid, y - roofHeight], [x + w, y], [x + w, y + h])
            + poly([x - over, y + 2.2], [mid, y - roofHeight - 2.6], [x + w + over, y + 2.2], [x + w + over - 1.4, y + 4.4], [mid, y - roofHeight + 1.4], [x - over + 1.4, y + 4.4]),
        cut: gouge(mid - 0.4, y - roofHeight + 2.4, x - over + 2.2, y + 4.8, 1.1) + gouge(mid + 0.8, y - roofHeight + 2.8, x + w + over - 3, y + 4.6, 0.7) + (stone ? stones(x, y + 4, w, h - 4, { size }) : '')
    };
};
export const spire = (x, y, w, h, over = 2.4) => {
    const mid = x + w / 2;
    return {
        shape: poly([x - over, y], [mid - 0.5, y - h], [mid + 0.5, y - h], [x + w + over, y], [mid, y + 1.4]),
        cut: gouge(mid - 0.6, y - h + 4, x - over + 2.4, y - 0.6, 1.1) + gouge(mid - 0.2, y - h * 0.62, x + w * 0.34, y - 0.2, 1)
    };
};
export const turret = (x, y, w, h, { teeth = 3, size = 4, foot = 0 } = {}) => ({
    shape: poly([x - foot, y + h], [x, y + h - foot * 3.4], [x, y + 4], [x + w, y + 4], [x + w, y + h - foot * 3.4], [x + w + foot, y + h]) + crenelled(x - 1.8, y, w + 3.6, 6.4, teeth),
    cut: gouge(x - 1, y + 6.4, x + w * 0.8, y + 6.6, 1) + stones(x, y + 7, w, h - 8, { size })
});
/* Svietiace okno s papierovým ostením. */
export const lit = (x, y, w, h, pointed = true) => ({
    cut: pointed ? arch(x - 0.8, y - 1.1, w + 1.6, h + 1.7) : box(x - 0.8, y - 0.8, w + 1.6, h + 1.6, 0.3),
    light: pointed ? arch(x, y, w, h) : box(x, y, w, h, 0.3),
    mark: w > 3 ? box(x + w / 2 - 0.45, y, 0.9, h, 0.1) + (h > 5 ? box(x, y + h * 0.55, w, 0.8, 0.1) : '') : ''
});
export const door = (x, y, w, h, boards = 4) => ({ cut: arch(x, y, w, h, 0.26), mark: planks(x + 0.6, y + h * 0.24, w - 1.2, h * 0.74, boards, 0.9) + disc(x + w * 0.78, y + h * 0.62, 0.7, 6) });
