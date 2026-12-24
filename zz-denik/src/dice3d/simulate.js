/* Hod kociek: fyzika sa prepočíta dopredu (niekoľko milisekúnd), prehráva sa
   už len hotový záznam. Výsledok neurčuje fyzika – kocka sa pred hodom
   natočí tak, aby na konci ukázala číslo z generátora pravidiel. */
import {
    add, cross, dot, length, normalize, quatBetween, quatFromAxis, quatMultiply, quatNormalize, rotate, scale, slerp, sub
} from './math.js';
import { faceForValue, faceSwap, getSolid } from './solids.js';

const STEP = 1 / 120;
const GRAVITY = -34;
const MAX_STEPS = 460;
const DOWN = [0, -1, 0];

const randomQuat = (random) => quatFromAxis([random() - 0.5, random() - 0.5, random() - 0.5], random() * Math.PI * 2);

const restingFace = (solid, q) => {
    let best = 0;
    let reach = -2;
    solid.faces.forEach((face, index) => {
        const down = -rotate(q, face.normal)[1];
        if (down > reach) { reach = down; best = index; }
    });
    return { index: best, tilt: reach };
};
const topFace = (solid, q) => {
    let best = 0;
    let reach = -2;
    solid.faces.forEach((face, index) => {
        const up = rotate(q, face.normal)[1];
        if (up > reach) { reach = up; best = index; }
    });
    return best;
};

/* dice: [{ sides, value, held?: { position, quat } }], area: { x, z } = polovice
   podnosu. Vracia záznam pohybu, čas ustálenia a údery pre zvuk. */
export const simulateThrow = (dice, area, random = Math.random) => {
    const bodies = dice.map((die, index) => {
        const solid = getSolid(die.sides);
        if (die.held) {
            return { solid, fixed: true, position: [...die.held.position], quat: die.held.quat, velocity: [0, 0, 0], spin: [0, 0, 0], asleep: true, still: 0 };
        }
        const column = index % 5;
        const row = Math.floor(index / 5);
        const from = die.from || [
            (column - 2) * 0.95 + (random() - 0.5) * 0.5,
            2.6 + row * 1.15 + random() * 0.7,
            area.z + 1.4 + row * 0.5 + random() * 0.6
        ];
        const aim = [(random() - 0.5) * area.x * 1.1, 0, -area.z * (0.15 + random() * 0.55)];
        const push = sub(aim, [from[0], 0, from[2]]);
        const pace = 1.7 + random() * 0.55;
        return {
            solid,
            fixed: false,
            position: [...from],
            quat: randomQuat(random),
            velocity: [push[0] * pace, 1.2 + random() * 2.4, push[2] * pace],
            spin: [-(9 + random() * 13), (random() - 0.5) * 16, (random() - 0.5) * 22],
            asleep: false,
            still: 0
        };
    });

    const frames = [];
    const hits = [];
    const record = () => frames.push(bodies.map(body => [...body.position, ...body.quat]));
    record();

    let step = 0;
    for (; step < MAX_STEPS; step += 1) {
        const time = step * STEP;
        bodies.forEach((body, bodyIndex) => {
            if (body.fixed || body.asleep) return;
            body.velocity[1] += GRAVITY * STEP;
            const inertia = 0.42 * body.solid.inradius * body.solid.radius;
            const offsets = body.solid.points.map(point => rotate(body.quat, point));

            for (let pass = 0; pass < 3; pass += 1) {
                offsets.forEach(offset => {
                    if (body.position[1] + offset[1] > 0.002) return;
                    const speed = add(body.velocity, cross(body.spin, offset));
                    if (speed[1] >= 0) return;
                    const bounce = speed[1] < -1.4 ? 0.34 : 0;
                    const arm = cross(offset, [0, 1, 0]);
                    const jn = (-(1 + bounce) * speed[1]) / (1 + dot(arm, arm) / inertia);
                    const slide = [speed[0], 0, speed[2]];
                    const slideSpeed = length(slide);
                    let impulse = [0, jn, 0];
                    if (slideSpeed > 1e-4) {
                        const along = scale(slide, -1 / slideSpeed);
                        const twist = cross(offset, along);
                        const jt = Math.min(0.42 * jn, slideSpeed / (1 + dot(twist, twist) / inertia));
                        impulse = add(impulse, scale(along, jt));
                    }
                    body.velocity = add(body.velocity, impulse);
                    body.spin = add(body.spin, scale(cross(offset, impulse), 1 / inertia));
                    if (pass === 0 && jn > 1.5) hits.push({ time, force: Math.min(1, jn / 11), die: bodyIndex, x: body.position[0] / area.x });
                });
            }

            const edge = body.solid.radius * 0.86;
            [0, 2].forEach(axis => {
                const limit = (axis === 0 ? area.x : area.z) - edge;
                const side = Math.sign(body.position[axis]);
                // Predná hrana je otvorená, kým kocka letí dnu.
                if (axis === 2 && side > 0 && body.velocity[2] < 0) return;
                if (Math.abs(body.position[axis]) > limit && side * body.velocity[axis] > 0) {
                    if (Math.abs(body.velocity[axis]) > 1.5) hits.push({ time, force: Math.min(0.8, Math.abs(body.velocity[axis]) / 14), die: bodyIndex, x: body.position[0] / area.x });
                    body.velocity[axis] *= -0.46;
                    body.spin[1] += (random() - 0.5) * 7;
                }
            });
        });

        for (let a = 0; a < bodies.length; a += 1) {
            for (let b = a + 1; b < bodies.length; b += 1) {
                const one = bodies[a];
                const two = bodies[b];
                if ((one.fixed || one.asleep) && (two.fixed || two.asleep)) continue;
                const reach = (one.solid.inradius + one.solid.radius) * 0.5 + (two.solid.inradius + two.solid.radius) * 0.5;
                const between = sub(two.position, one.position);
                const gap = length(between);
                if (gap >= reach || gap < 1e-5) continue;
                // Pri zemi sa kocky rozchádzajú do strán, neskladajú sa na seba.
                const low = one.position[1] < 1.1 && two.position[1] < 1.1;
                const normal = normalize(low ? [between[0], 0, between[2]] : between);
                if (!Number.isFinite(normal[0])) continue;
                const freeOne = one.fixed ? 0 : 1;
                const freeTwo = two.fixed ? 0 : 1;
                const total = freeOne + freeTwo;
                const apart = (reach - gap) * 0.55;
                one.position = add(one.position, scale(normal, (-apart * freeOne) / total));
                two.position = add(two.position, scale(normal, (apart * freeTwo) / total));
                const closing = dot(sub(two.velocity, one.velocity), normal);
                if (closing < 0) {
                    const impulse = (-1.42 * closing) / total;
                    one.velocity = add(one.velocity, scale(normal, -impulse * freeOne));
                    two.velocity = add(two.velocity, scale(normal, impulse * freeTwo));
                    if (closing < -1.6) hits.push({ time, force: Math.min(1, -closing / 12), die: a, x: one.position[0] / area.x });
                }
                [one, two].forEach(body => { if (!body.fixed && gap < reach * 0.97) { body.asleep = false; body.still = 0; } });
            }
        }

        bodies.forEach(body => {
            if (body.fixed || body.asleep) return;
            body.position = add(body.position, scale(body.velocity, STEP));
            const turn = length(body.spin) * STEP;
            if (turn > 1e-6) body.quat = quatNormalize(quatMultiply(quatFromAxis(body.spin, turn), body.quat));
            const lowest = Math.min(...body.solid.points.map(point => rotate(body.quat, point)[1])) + body.position[1];
            if (lowest < 0) body.position[1] -= lowest * 0.6;
            const grounded = lowest < 0.03;
            const drag = grounded ? 1.6 : 0.12;
            body.velocity = [body.velocity[0] * (1 - drag * STEP), body.velocity[1], body.velocity[2] * (1 - drag * STEP)];
            body.spin = scale(body.spin, 1 - (grounded ? 2.2 : 0.2) * STEP);
            const calm = grounded && length(body.velocity) < 0.55 && length(body.spin) < 1.1 && restingFace(body.solid, body.quat).tilt > 0.985;
            body.still = calm ? body.still + 1 : 0;
            if (body.still > 7) body.asleep = true;
        });
        record();
        if (bodies.every(body => body.fixed || body.asleep)) break;
    }

    // Dorovnanie na stenu: posledný kúsok pohybu končí presne naplocho.
    const settle = 16;
    const last = bodies.map(body => {
        if (body.fixed) return null;
        const resting = restingFace(body.solid, body.quat).index;
        const flat = quatNormalize(quatMultiply(quatBetween(rotate(body.quat, body.solid.faces[resting].normal), DOWN), body.quat));
        const limitX = area.x - body.solid.radius * 0.8;
        const limitZ = area.z - body.solid.radius * 0.8;
        return {
            from: [...body.position],
            fromQuat: body.quat,
            quat: flat,
            position: [
                Math.max(-limitX, Math.min(limitX, body.position[0])),
                body.solid.faces[resting].reach,
                Math.max(-limitZ, Math.min(limitZ, body.position[2]))
            ]
        };
    });
    for (let index = 1; index <= settle; index += 1) {
        const t = 1 - (1 - index / settle) ** 2;
        frames.push(bodies.map((body, bodyIndex) => {
            const end = last[bodyIndex];
            if (!end) return [...body.position, ...body.quat];
            return [...add(end.from, scale(sub(end.position, end.from), t)), ...slerp(end.fromQuat, end.quat, t)];
        }));
    }

    // Natočenie, aby hore skončila správna hodnota.
    const spins = bodies.map((body, index) => {
        if (body.fixed) return null;
        const landed = topFace(body.solid, last[index].quat);
        return faceSwap(body.solid, faceForValue(body.solid, dice[index].value), landed);
    });
    const track = frames.map(frame => frame.map((entry, index) => {
        if (!spins[index]) return entry;
        const quat = quatMultiply([entry[3], entry[4], entry[5], entry[6]], spins[index]);
        return [entry[0], entry[1], entry[2], ...quat];
    }));

    return { track, step: STEP, duration: (track.length - 1) * STEP, hits: hits.filter((hit, index) => index === 0 || hit.time - hits[index - 1].time > 0.012 || hit.force > 0.5) };
};

/* Ktorá hodnota leží hore (pre testy). */
export const shownValue = (sides, quat) => {
    const solid = getSolid(sides);
    return solid.faces[topFace(solid, quat)].value;
};

/* Pokojné natočenie, v ktorom je hore daná hodnota. */
export const restPose = (sides, value, yaw = 0) => {
    const solid = getSolid(sides);
    const face = solid.faces[faceForValue(solid, value)];
    const flat = quatBetween(face.normal, [0, 1, 0]);
    // Symbol smeruje k hráčovi: „hore“ steny mieri dozadu (−z).
    const up = rotate(flat, face.up);
    const turn = quatFromAxis([0, 1, 0], Math.atan2(-up[0], -up[2]) * -1 + yaw);
    return { quat: quatMultiply(turn, flat), height: solid.faces[faceForValue(solid, sides + 1 - value)].reach };
};
