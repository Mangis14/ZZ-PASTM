/* Minimum lineárnej algebry pre kocky: vektory [x,y,z], kvaternióny [x,y,z,w],
   matice 4 × 4 po stĺpcoch. */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a) => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a) => {
    const size = length(a) || 1;
    return [a[0] / size, a[1] / size, a[2] / size];
};
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const quatMultiply = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];
export const quatNormalize = (q) => {
    const size = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / size, q[1] / size, q[2] / size, q[3] / size];
};
export const quatConjugate = (q) => [-q[0], -q[1], -q[2], q[3]];
export const quatFromAxis = (axis, angle) => {
    const [x, y, z] = normalize(axis);
    const s = Math.sin(angle / 2);
    return [x * s, y * s, z * s, Math.cos(angle / 2)];
};
export const rotate = (q, v) => {
    const [x, y, z, w] = q;
    const tx = 2 * (y * v[2] - z * v[1]);
    const ty = 2 * (z * v[0] - x * v[2]);
    const tz = 2 * (x * v[1] - y * v[0]);
    return [
        v[0] + w * tx + y * tz - z * ty,
        v[1] + w * ty + z * tx - x * tz,
        v[2] + w * tz + x * ty - y * tx
    ];
};
/* Najkratšie natočenie jednotkového vektora `from` do `to`. */
export const quatBetween = (from, to) => {
    const d = dot(from, to);
    if (d > 0.999999) return [0, 0, 0, 1];
    if (d < -0.999999) {
        const axis = Math.abs(from[0]) < 0.9 ? cross(from, [1, 0, 0]) : cross(from, [0, 1, 0]);
        return quatFromAxis(axis, Math.PI);
    }
    const axis = cross(from, to);
    return quatNormalize([axis[0], axis[1], axis[2], 1 + d]);
};
export const slerp = (a, b, t) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const sign = d < 0 ? -1 : 1;
    d *= sign;
    let ka = 1 - t;
    let kb = t * sign;
    if (d < 0.9995) {
        const angle = Math.acos(d);
        const s = Math.sin(angle);
        ka = Math.sin((1 - t) * angle) / s;
        kb = (Math.sin(t * angle) / s) * sign;
    }
    return quatNormalize([a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb]);
};
/* Kvaternión z ortonormálnej bázy (stĺpce = obrazy osí x, y, z). */
export const quatFromBasis = (x, y, z) => {
    const trace = x[0] + y[1] + z[2];
    if (trace > 0) {
        const s = Math.sqrt(trace + 1) * 2;
        return quatNormalize([(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]);
    }
    if (x[0] > y[1] && x[0] > z[2]) {
        const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
        return quatNormalize([s / 4, (x[1] + y[0]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]);
    }
    if (y[1] > z[2]) {
        const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
        return quatNormalize([(x[1] + y[0]) / s, s / 4, (y[2] + z[1]) / s, (z[0] - x[2]) / s]);
    }
    const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
    return quatNormalize([(z[0] + x[2]) / s, (y[2] + z[1]) / s, s / 4, (x[1] - y[0]) / s]);
};

export const matMultiply = (a, b) => {
    const out = new Float32Array(16);
    for (let column = 0; column < 4; column += 1) {
        for (let row = 0; row < 4; row += 1) {
            out[column * 4 + row] = a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1]
                + a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
        }
    }
    return out;
};
export const perspective = (fovY, aspect, near, far) => {
    const f = 1 / Math.tan(fovY / 2);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
};
export const lookAt = (eye, target, up) => {
    const z = normalize(sub(eye, target));
    const x = normalize(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
};
/* Matica telesa z polohy, natočenia a mierky (zapisuje do `out`). */
export const composeModel = (out, position, q, size) => {
    const [x, y, z, w] = q;
    out[0] = (1 - 2 * (y * y + z * z)) * size;
    out[1] = 2 * (x * y + z * w) * size;
    out[2] = 2 * (x * z - y * w) * size;
    out[3] = 0;
    out[4] = 2 * (x * y - z * w) * size;
    out[5] = (1 - 2 * (x * x + z * z)) * size;
    out[6] = 2 * (y * z + x * w) * size;
    out[7] = 0;
    out[8] = 2 * (x * z + y * w) * size;
    out[9] = 2 * (y * z - x * w) * size;
    out[10] = (1 - 2 * (x * x + y * y)) * size;
    out[11] = 0;
    out[12] = position[0];
    out[13] = position[1];
    out[14] = position[2];
    out[15] = 1;
    return out;
};
