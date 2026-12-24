/* Telesá kociek k6, k8, k10 a k12 so skosenými hranami. Steny sa hľadajú
   z normál, takže stačí zoznam vrcholov. Os y smeruje hore. */
import { add, cross, dot, length, mix, normalize, quatConjugate, quatFromBasis, quatMultiply, scale, sub } from './math.js';

const PHI = (1 + Math.sqrt(5)) / 2;
const signs = [-1, 1];

const cube = () => ({
    vertices: signs.flatMap(x => signs.flatMap(y => signs.map(z => [x, y, z]))),
    normals: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]],
    size: 0.5, bevel: 0.13, symbol: 0.8
});
const octahedron = () => ({
    vertices: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    normals: signs.flatMap(x => signs.flatMap(y => signs.map(z => normalize([x, y, z])))),
    size: 0.86, bevel: 0.12, symbol: 0.86
});
const trapezohedron = () => {
    const ring = Array.from({ length: 10 }, (_, index) => {
        const angle = (index * Math.PI) / 5;
        return [Math.cos(angle), index % 2 ? 0.1056 : -0.1056, Math.sin(angle)];
    });
    const vertices = [[0, 1, 0], [0, -1, 0], ...ring];
    const normals = ring.map((point, index) => {
        const pole = index % 2 ? vertices[1] : vertices[0];
        const next = ring[(index + 1) % 10];
        const previous = ring[(index + 9) % 10];
        const normal = normalize(cross(sub(next, pole), sub(previous, pole)));
        return dot(normal, point) < 0 ? scale(normal, -1) : normal;
    });
    return { vertices, normals, size: 0.82, bevel: 0.1, symbol: 0.78 };
};
const dodecahedron = () => {
    const vertices = [
        ...signs.flatMap(x => signs.flatMap(y => signs.map(z => [x, y, z]))),
        ...signs.flatMap(a => signs.flatMap(b => [[0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [a * PHI, 0, b / PHI]]))
    ].map(vertex => scale(vertex, 1 / Math.sqrt(3)));
    const normals = signs.flatMap(a => signs.flatMap(b => [[a, 0, b * PHI], [a * PHI, b, 0], [0, a * PHI, b]])).map(normalize);
    return { vertices, normals, size: 0.8, bevel: 0.1, symbol: 0.92 };
};

const build = (sides, { vertices, normals, size, bevel, symbol }) => {
    const points = vertices.map(vertex => scale(vertex, size));
    const faces = normals.map(normal => {
        const reach = Math.max(...points.map(point => dot(point, normal)));
        const members = points.map((point, index) => index).filter(index => dot(points[index], normal) > reach - 1e-4);
        const centre = scale(members.reduce((sum, index) => add(sum, points[index]), [0, 0, 0]), 1 / members.length);
        const side = normalize(sub(points[members[0]], centre));
        const other = cross(normal, side);
        const angleOf = (index) => {
            const offset = sub(points[index], centre);
            return Math.atan2(dot(offset, other), dot(offset, side));
        };
        members.sort((a, b) => angleOf(a) - angleOf(b));
        return { normal, reach, centre, members };
    });

    // Smer „hore“ na stene: k hrote (k8, k10, k12), pri kocke k stredu hrany.
    faces.forEach(face => {
        const corners = face.members.map(index => points[index]);
        const target = sides === 6
            ? scale(add(corners[0], corners[1]), 0.5)
            : corners.reduce((best, point) => (length(sub(point, face.centre)) > length(sub(best, face.centre)) + 1e-4 ? point : best), corners[0]);
        face.up = normalize(sub(target, face.centre));
        face.right = cross(face.up, face.normal);
        // Pri k10 sedí symbol lepšie v širšej časti steny.
        const edges = corners.map((corner, index) => [corner, corners[(index + 1) % corners.length]]);
        face.anchor = sides === 10 ? add(face.centre, scale(face.up, -0.06)) : face.centre;
        face.inner = Math.min(...edges.map(([a, b]) => {
            const along = normalize(sub(b, a));
            const offset = sub(face.anchor, a);
            return length(sub(offset, scale(along, dot(offset, along))));
        }));
    });

    // Protiľahlé steny dávajú súčet n + 1 ako na skutočnej kocke.
    let value = 1;
    faces.forEach(face => {
        if (face.value) return;
        const opposite = faces.find(candidate => dot(candidate.normal, face.normal) < -0.999);
        face.value = value;
        opposite.value = sides + 1 - value;
        value += 1;
    });

    // Skosená sieť: zmenšené steny, pásy hrán a uzávery rohov.
    const position = [];
    const normal = [];
    const uv = [];
    const cell = [];
    const edge = [];
    const push = (point, direction, u, v, faceIndex, worn) => {
        position.push(...point);
        normal.push(...direction);
        uv.push(u, v);
        cell.push(faceIndex);
        edge.push(worn);
    };
    const inset = (face, index) => mix(points[index], face.centre, bevel);
    faces.forEach((face, faceIndex) => {
        const half = face.inner * symbol;
        const emit = (point) => {
            const offset = sub(point, face.anchor);
            push(point, face.normal, dot(offset, face.right) / half, dot(offset, face.up) / half, faceIndex, 0);
        };
        face.members.forEach((member, index) => {
            emit(face.centre);
            emit(inset(face, member));
            emit(inset(face, face.members[(index + 1) % face.members.length]));
        });
    });
    const solidPoint = (point, direction) => push(point, direction, 9, 9, 0, 1);
    faces.forEach((face, faceIndex) => {
        face.members.forEach((a, index) => {
            const b = face.members[(index + 1) % face.members.length];
            const otherIndex = faces.findIndex((candidate, candidateIndex) => (
                candidateIndex !== faceIndex && candidate.members.includes(a) && candidate.members.includes(b)
            ));
            if (otherIndex < faceIndex) return;
            const other = faces[otherIndex];
            const quad = [[inset(face, a), face.normal], [inset(other, a), other.normal], [inset(other, b), other.normal], [inset(face, b), face.normal]];
            [[0, 1, 2], [0, 2, 3]].forEach(triangle => triangle.forEach(corner => solidPoint(...quad[corner])));
        });
    });
    points.forEach((point, vertexIndex) => {
        const direction = normalize(point);
        const around = faces.filter(face => face.members.includes(vertexIndex)).map(face => ({ point: inset(face, vertexIndex), normal: face.normal }));
        const side = normalize(sub(around[0].point, scale(direction, dot(around[0].point, direction))));
        const other = cross(direction, side);
        around.sort((a, b) => Math.atan2(dot(a.point, other), dot(a.point, side)) - Math.atan2(dot(b.point, other), dot(b.point, side)));
        for (let index = 1; index + 1 < around.length; index += 1) {
            [around[0], around[index], around[index + 1]].forEach(corner => solidPoint(corner.point, corner.normal));
        }
    });

    return {
        sides,
        points,
        faces,
        inradius: faces[0].reach,
        radius: Math.max(...points.map(length)),
        mesh: {
            count: cell.length,
            position: new Float32Array(position),
            normal: new Float32Array(normal),
            uv: new Float32Array(uv),
            face: cell,
            edge: new Float32Array(edge)
        }
    };
};

const BUILDERS = { 6: cube, 8: octahedron, 10: trapezohedron, 12: dodecahedron };
const cache = {};

export const getSolid = (sides) => {
    const key = BUILDERS[sides] ? sides : 6;
    if (!cache[key]) cache[key] = build(key, BUILDERS[key]());
    return cache[key];
};

/* Otočenie telesa, ktoré presunie stenu `from` na miesto steny `to` –
   vďaka symetrii vyzerá kocka rovnako, len ukazuje inú hodnotu. */
export const faceSwap = (solid, from, to) => {
    const basis = (face) => quatFromBasis(face.right, face.up, face.normal);
    return quatMultiply(basis(solid.faces[to]), quatConjugate(basis(solid.faces[from])));
};

export const faceForValue = (solid, value) => Math.max(0, solid.faces.findIndex(face => face.value === value));
