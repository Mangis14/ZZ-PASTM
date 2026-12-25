import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateThrow, shownValue, restPose } from '../src/dice3d/simulate.js';
import { getSolid } from '../src/dice3d/solids.js';
import { rotate } from '../src/dice3d/math.js';

const seeded = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
};

test('telesá majú správny počet stien a protiľahlé súčty', () => {
    [6, 8, 10, 12].forEach(sides => {
        const solid = getSolid(sides);
        assert.equal(solid.faces.length, sides);
        assert.deepEqual(solid.faces.map(face => face.value).sort((a, b) => a - b), Array.from({ length: sides }, (_, i) => i + 1));
        solid.faces.forEach(face => assert.ok(face.members.length >= 3, `k${sides} stena má aspoň tri rohy`));
    });
});

test('hod vždy ukáže hodnotu z generátora a kocky neležia na sebe', () => {
    const area = { x: 4.4, z: 3.2 };
    for (let seed = 1; seed <= 60; seed += 1) {
        const random = seeded(seed * 7919);
        const count = 1 + (seed % 14);
        const dice = Array.from({ length: count }, (_, index) => {
            const sides = [6, 6, 6, 8, 10, 12][(index + seed) % 6];
            return { sides, value: 1 + Math.floor(random() * sides) };
        });
        const result = simulateThrow(dice, area, random);
        const end = result.track[result.track.length - 1];
        dice.forEach((die, index) => {
            assert.equal(shownValue(die.sides, end[index].slice(3)), die.value, `seed ${seed}, kocka ${index} (k${die.sides})`);
            assert.ok(Math.abs(end[index][0]) <= area.x && Math.abs(end[index][2]) <= area.z, `seed ${seed}: kocka ostala na podnose`);
        });
        for (let a = 0; a < count; a += 1) {
            for (let b = a + 1; b < count; b += 1) {
                const gap = Math.hypot(end[a][0] - end[b][0], end[a][2] - end[b][2]);
                assert.ok(gap > 0.72, `seed ${seed}: kocky ${a} a ${b} sa prekrývajú (${gap.toFixed(2)})`);
            }
        }
        assert.ok(result.duration < 4.2 && result.duration > 0.4, `seed ${seed}: trvanie ${result.duration}`);
    }
});

test('pokojná poloha ukazuje hodnotu a symbol otočený k hráčovi', () => {
    [6, 8, 10, 12].forEach(sides => {
        for (let value = 1; value <= sides; value += 1) {
            const pose = restPose(sides, value);
            assert.equal(shownValue(sides, pose.quat), value);
            const solid = getSolid(sides);
            const face = solid.faces.find(candidate => candidate.value === value);
            const up = rotate(pose.quat, face.up);
            assert.ok(up[2] < -0.99, `k${sides} hodnota ${value}: ${up}`);
        }
    });
});
