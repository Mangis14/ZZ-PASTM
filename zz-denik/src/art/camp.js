/* Táborisko družiny: stan, oheň, havran a krajina podľa terénu. Obraz má pole
   400 × 236 a delí sa o hory, kopce a stromy s obrazom tvrze. */
import { SITE_ART } from './buildings.js';
import { box, disc, flame, gouge, poly, strokes } from './carving.js';

/* Stan stojí v poli 110 × 78. */
export const TENT = {
    shape: poly([2, 78], [49, 9], [55, 6], [61, 9], [108, 78]) + poly([48, 12], [42.6, -3], [45.6, -4], [53, 10]) + poly([62, 12], [67.4, -3], [64.4, -4], [57, 10]),
    cut: strokes([48, 13], [53, 13], [39, 77], [6, 77], 7, { lit: 0.92 }) + strokes([57, 13], [62, 13], [104, 77], [71, 77], 7, { lit: 0.5, width: 0.7 })
        + poly([55, 15], [40.8, 77.4], [69.2, 77.4]),
    mark: poly([55, 21], [43.6, 78], [66.4, 78])
};
/* Havran sedí na stane, keď je pri stole Vypravěč. */
export const RAVEN = {
    shape: poly([-3, 21.6], [1, 15.6], [4.6, 10], [8, 5.6], [12, 3], [15.4, 1.4], [19, 2], [21.6, 3.8], [26.4, 5.6], [21.6, 7], [20, 11], [16, 15], [10, 17.6], [4, 19.4])
        + box(10.6, 16.6, 1.2, 5.4, 0.1) + box(14, 15.6, 1.2, 6.2, 0.1),
    cut: disc(18.2, 4.4, 1, 6) + gouge(5.4, 11, 13.6, 12.6, 1.5) + gouge(3.6, 14.6, 11.6, 15.4, 1.3) + gouge(1.6, 18, 8, 17.4, 1)
};

export const LOGS = poly([168, 209], [227, 197], [231, 203], [172, 216]) + poly([232, 209], [173, 197], [169, 203], [228, 216]);
export const LOG_CUTS = gouge(180, 209, 216, 201.4, 1.4) + gouge(184, 201, 220, 209.4, 1.4) + gouge(200, 206.6, 226, 212.4, 1.1);
export const HEARTH = [[163, 213], [176, 219], [192, 221.4], [209, 221.4], [225, 219], [238, 213]].map(([x, y]) => disc(x, y, 5, 7)).join('');
export const HEARTH_CUTS = [[163, 213], [176, 219], [192, 221.4], [209, 221.4], [225, 219], [238, 213]].map(([x, y]) => gouge(x - 3, y - 1.6, x + 1.6, y - 2.6, 1.3)).join('');
/* Plamene v dvoch polohách, medzi ktorými oheň preskakuje. */
export const FLAMES = [
    { outer: flame(178, 208, 44, 60), inner: flame(188, 207, 24, 34) },
    { outer: flame(181, 208, 40, 48), inner: flame(186, 207, 27, 26) }
];
const ring = (rx, ry) => poly(...Array.from({ length: 18 }, (_, index) => {
    const angle = (index / 18) * Math.PI * 2;
    return [200 + Math.cos(angle) * rx * (index % 2 ? 1 : 0.95), 210 + Math.sin(angle) * ry];
}));
export const GLOW = [ring(188, 40), ring(116, 25)];

export const CAMP_GROUND = {
    shape: poly([-4, 240], [-4, 172], [60, 168], [140, 171], [230, 169], [330, 170], [404, 167], [404, 240]),
    cut: [[8, 182, 28, 0], [64, 178, 26], [286, 178, 30, 0], [350, 184, 34], [18, 230, 34, 0], [110, 232, 30], [262, 231, 34, 0], [340, 226, 34], [4, 204, 22], [372, 206, 24, 0]]
        .map(([x, y, w, lean = 1]) => gouge(x, y, x + w, y - lean, 1.3)).join('')
};

/* Čo okolo tábora rastie a stojí: [x, zem, mierka, strom]. */
const SPARSE = [[14, 170, 0.92, 0], [48, 166, 0.66, 1], [352, 166, 0.72, 1], [386, 169, 0.96, 0]];
const EDGE = [[-6, 172, 1.2, 0], [24, 168, 0.98, 0], [54, 165, 0.8, 0], [84, 162, 0.64, 1], [318, 163, 0.7, 1], [346, 166, 0.88, 0], [372, 169, 1.06, 0], [398, 172, 1.24, 0]];
const DEEP = [...EDGE, [8, 160, 0.9, 0], [40, 157, 0.78, 0], [70, 154, 0.7, 0], [102, 152, 0.6, 0], [298, 153, 0.62, 0], [328, 155, 0.74, 0], [358, 158, 0.86, 0], [388, 160, 0.92, 0]];
const REEDS = [[30, 168, 0.5, 2], [76, 166, 0.42, 2], [330, 167, 0.46, 2], [372, 168, 0.54, 2]];
export const SCENERY = {
    plains: { trees: [SPARSE[1], SPARSE[2]] },
    hills: { trees: SPARSE },
    forest: { trees: EDGE },
    darkForest: { trees: DEEP },
    mountains: { trees: [SPARSE[0], SPARSE[3]], peaks: true },
    highMountains: { trees: [], peaks: true },
    lake: { trees: [SPARSE[0], SPARSE[3]], water: true },
    marsh: { trees: REEDS, water: true },
    quagmire: { trees: REEDS, water: true },
    ruins: { trees: [SPARSE[2], SPARSE[3]], ruin: true }
};
export const RUIN = SITE_ART.ruin;
export const WATER = poly([-4, 172], [-4, 146], [70, 143], [160, 145], [250, 143], [340, 145], [404, 142], [404, 172]);
export const WAVES = [[16, 152, 30], [70, 158, 34], [118, 150, 24], [262, 151, 28], [312, 158, 34], [360, 150, 26]].map(([x, y, w]) => gouge(x, y, x + w * 0.5, y - 1.5, 1.5) + gouge(x + w * 0.5, y - 1.5, x + w, y, 1.3)).join('');
