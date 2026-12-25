/* Scéna s kockami: vlastný malý WebGL renderer. Kreslí len vtedy, keď sa niečo
   hýbe; po ustálení sa slučka zastaví a nestojí žiadnu batériu. */
import { ATLAS_GRID, drawAtlas, faceCell, loadDiceFont } from './atlas.js';
import { composeModel, lookAt, matMultiply, normalize, perspective, slerp } from './math.js';
import { restPose, simulateThrow } from './simulate.js';
import { getSolid } from './solids.js';

const rgb = (hex) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);

/* Farby kociek podľa oficiálnej sady: vlastnosť svetlá, dovednosť červená,
   vybavenie čierne, artefakty zelená / modrá / oranžová. */
const LOOK = {
    base: { body: '#e6d8b4', edge: '#fbf3dc', ink: '#221a11' },
    skill: { body: '#a32c1b', edge: '#d4604a', ink: '#f7ead0' },
    gear: { body: '#2b2620', edge: '#6b6050', ink: '#efe3c6' },
    negative: { body: '#8a7f6b', edge: '#b9ad95', ink: '#7a1208' },
    number: { body: '#e6d8b4', edge: '#fbf3dc', ink: '#221a11' },
    8: { body: '#40611f', edge: '#86a552', ink: '#f4ebcf' },
    10: { body: '#2a4f86', edge: '#7698cd', ink: '#f1ead7' },
    12: { body: '#b8621b', edge: '#e8a55c', ink: '#2a1606' }
};
Object.values(LOOK).forEach(look => Object.keys(look).forEach(key => { look[key] = rgb(look[key]); }));
const lookOf = (die) => (die.kind === 'artifact' ? LOOK[die.sides] || LOOK.skill : LOOK[die.kind] || LOOK.base);

const VERTEX = `
attribute vec3 aPosition; attribute vec3 aNormal; attribute vec2 aUv; attribute vec2 aCell; attribute float aEdge;
uniform mat4 uModel; uniform mat4 uView;
varying vec3 vNormal; varying vec3 vWorld; varying vec3 vObject; varying vec2 vUv; varying vec2 vCell; varying float vEdge;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz; vObject = aPosition; vNormal = mat3(uModel) * aNormal; vUv = aUv; vCell = aCell; vEdge = aEdge;
  gl_Position = uView * world;
}`;
const FRAGMENT = `
precision highp float;
varying vec3 vNormal; varying vec3 vWorld; varying vec3 vObject; varying vec2 vUv; varying vec2 vCell; varying float vEdge;
uniform sampler2D uAtlas; uniform vec3 uBody; uniform vec3 uEdge; uniform vec3 uInk; uniform vec3 uEye; uniform vec3 uLight;
uniform vec3 uGlow; uniform float uGlowAmount; uniform float uHot; uniform float uDim; uniform float uSeed;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float symbol(vec2 uv) {
  if (abs(uv.x) > 0.99 || abs(uv.y) > 0.99) return 0.0;
  return texture2D(uAtlas, (vCell + vec2(uv.x * 0.5 + 0.5, 0.5 - uv.y * 0.5)) / ${ATLAS_GRID}.0).a;
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 spot = vObject + uSeed;
  float fibre = noise(spot * vec3(6.0, 30.0, 6.0));
  float speck = noise(spot * 38.0);
  float grain = fibre * 0.65 + speck * 0.35;
  vec3 color = uBody * (0.80 + 0.34 * grain);
  color = mix(color, uEdge, vEdge * (0.30 + 0.55 * speck));
  float mark = symbol(vUv);
  float cut = symbol(vUv + vec2(0.035, -0.035)) - mark;
  color = mix(color, uInk, mark * (0.84 + 0.16 * grain));
  color += cut * 0.10;
  float light = max(dot(n, uLight), 0.0);
  float shade = 0.40 + 0.18 * n.y + 0.62 * light;
  vec3 view = normalize(uEye - vWorld);
  float shine = pow(max(dot(n, normalize(view + uLight)), 0.0), 22.0) * 0.26 * (1.0 - mark);
  float ground = 0.72 + 0.28 * smoothstep(0.0, 0.55, vWorld.y);
  color = color * shade * ground + shine;
  float rim = pow(1.0 - max(dot(n, view), 0.0), 2.0);
  color = mix(color, color * 0.42 + vec3(0.05, 0.045, 0.035), uDim);
  // Žiara: symbol sa rozpáli, hrany zachytia svetlo, telo kocky ostane čitateľné.
  vec3 lit = mix(color, uGlow, 0.16 + 0.5 * rim);
  lit = mix(lit, uGlow * 0.55 + color * 0.25, mark * uHot);
  color = mix(color, lit, uGlowAmount);
  gl_FragColor = vec4(color, 1.0);
}`;
const SHADOW_VERTEX = `
attribute vec3 aPosition; uniform mat4 uModel; uniform mat4 uView; uniform vec3 uLight; varying float vHeight;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vHeight = world.y;
  vec3 flat_ = world.xyz - uLight * (world.y / uLight.y);
  gl_Position = uView * vec4(flat_.x, 0.003, flat_.z, 1.0);
}`;
const SHADOW_FRAGMENT = `
precision mediump float; varying float vHeight; uniform float uAlpha;
void main() { gl_FragColor = vec4(0.03, 0.02, 0.01, uAlpha * (1.0 - 0.55 * smoothstep(0.0, 3.0, vHeight))); }`;

const LIGHT = normalize([-0.52, 1, -0.38]);
const ELEVATION = (66 * Math.PI) / 180;
const FOV = (30 * Math.PI) / 180;
const GOLD = rgb('#ffc05a');
const BLOOD = rgb('#ff3a1c');
const ease = (t) => 1 - (1 - t) ** 3;

const compile = (gl, vertex, fragment) => {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
        gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'program');
    const uniforms = {};
    const total = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let index = 0; index < total; index += 1) {
        const { name } = gl.getActiveUniform(program, index);
        uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms };
};

export class DiceScene {
    constructor(canvas, { onHits = () => {} } = {}) {
        this.canvas = canvas;
        this.onHits = onHits;
        const options = { alpha: true, antialias: true, stencil: true, premultipliedAlpha: false, powerPreference: 'high-performance' };
        const gl = canvas.getContext('webgl', options);
        if (!gl) throw new Error('WebGL nie je k dispozícii');
        this.gl = gl;
        this.body = compile(gl, VERTEX, FRAGMENT);
        this.shadow = compile(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);
        this.meshes = new Map();
        this.dice = [];
        this.model = new Float32Array(16);
        this.zoom = 1;
        this.zoomTarget = 1;
        this.play = null;
        this.frame = 0;
        this.disposed = false;

        this.texture = gl.createTexture();
        this.uploadAtlas();
        loadDiceFont().then(() => { if (!this.disposed) { this.uploadAtlas(); this.wake(); } });
        this.resize();
    }

    uploadAtlas() {
        const { gl } = this;
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas());
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const anisotropic = gl.getExtension('EXT_texture_filter_anisotropic');
        if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }

    mesh(die) {
        const group = die.kind === 'base' || die.kind === 'gear' ? 'base' : die.kind;
        const key = `${group}:${die.sides}`;
        if (this.meshes.has(key)) return this.meshes.get(key);
        const { gl } = this;
        const { mesh, faces } = getSolid(die.sides);
        const cells = new Float32Array(mesh.count * 2);
        mesh.face.forEach((face, index) => {
            const [column, row] = faceCell(group, faces[face].value);
            cells[index * 2] = column;
            cells[index * 2 + 1] = row;
        });
        const buffer = (data) => {
            const handle = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, handle);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            return handle;
        };
        const entry = {
            count: mesh.count,
            position: buffer(mesh.position), normal: buffer(mesh.normal), uv: buffer(mesh.uv), cell: buffer(cells), edge: buffer(mesh.edge)
        };
        this.meshes.set(key, entry);
        return entry;
    }

    resize() {
        const { canvas, gl } = this;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
        const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        this.aspect = width / height;
        this.layoutHand(true);
        this.wake();
    }

    /* Plocha podnosu, ktorú vidno celú (polovice v osiach x a z). */
    area(zoom = this.zoomTarget) {
        const z = 2.35 * zoom;
        const distance = (z * Math.sin(ELEVATION) * 1.1) / Math.tan(FOV / 2) + 1.2;
        const front = distance - z * Math.cos(ELEVATION);
        const x = front * Math.tan(FOV / 2) * this.aspect;
        return { x: Math.min(x, 9), z, distance };
    }

    fitZoom(amount) {
        // Koľko kociek sa pohodlne zmestí: pri väčšej hŕstke sa kamera oddiali.
        let zoom = 0.9;
        while (zoom < 2.4) {
            const { x, z } = this.area(zoom);
            if (4 * x * z > amount * 2.5 && Math.floor((2 * x) / 1.3) * Math.floor((2 * z) / 1.3) >= amount) break;
            zoom += 0.08;
        }
        return zoom;
    }

    /* Kocky pripravené v ruke, pekne v radoch pred hodom. */
    setHand(dice) {
        const previous = new Map(this.dice.map(die => [die.id, die]));
        this.play?.resolve();
        this.play = null;
        this.settled = false;
        this.dice = dice.map((die, index) => {
            const known = previous.get(die.id);
            return {
                ...die,
                look: lookOf(die),
                seed: known?.seed ?? (index * 1.73) % 7,
                position: known?.position || [0, 0.4, 0],
                quat: known?.quat || restPose(die.sides, die.sides === 6 ? 6 : die.sides).quat,
                size: known?.size ?? 0,
                glow: 0, dim: 0, glowTarget: 0, dimTarget: 0,
                fresh: !known
            };
        });
        this.zoomTarget = this.fitZoom(Math.max(4, dice.length));
        this.layoutHand(false);
        this.wake();
    }

    layoutHand(instant) {
        if (this.play || this.settled || this.dice.length === 0) return;
        const { x } = this.area();
        const columns = Math.max(1, Math.min(this.dice.length, Math.floor((2 * x) / 1.32)));
        const rows = Math.ceil(this.dice.length / columns);
        this.dice.forEach((die, index) => {
            const row = Math.floor(index / columns);
            const inRow = row === rows - 1 ? this.dice.length - row * columns : columns;
            const pose = restPose(die.sides, die.value || die.sides, ((index * 37) % 11 - 5) * 0.045);
            die.home = {
                position: [((index % columns) - (inRow - 1) / 2) * 1.3, pose.height, (row - (rows - 1) / 2) * 1.32],
                quat: pose.quat
            };
            if (die.fresh || instant) {
                die.position = [...die.home.position];
                die.quat = die.home.quat;
                die.fresh = false;
            }
        });
    }

    /* Hod. `dice` nesú výsledné hodnoty; pri `push` sa hádžu len kocky
       s `rerolled`, ostatné ležia. Sľub sa splní po ustálení. */
    throwDice(dice, { push = false, still = false } = {}) {
        const current = new Map(this.dice.map(die => [die.id, die]));
        this.settled = false;
        this.zoomTarget = this.fitZoom(Math.max(4, dice.length));
        const area = this.area();
        const field = { x: area.x * 0.97, z: area.z * 0.97 };
        const next = dice.map((die, index) => {
            const known = current.get(die.id);
            return {
                ...die, look: lookOf(die), seed: known?.seed ?? (index * 1.73) % 7,
                position: known?.position || [0, 3, area.z + 2], quat: known?.quat || [0, 0, 0, 1], size: known?.size || 1,
                glow: known?.glow || 0, dim: known?.dim || 0, glowTarget: 0, dimTarget: 0
            };
        });
        this.dice = next;

        if (still) {
            this.settled = false;
            this.layoutHand(true);
            this.settled = true;
            next.forEach(die => { die.size = 1; });
            this.wake();
            return Promise.resolve();
        }

        const throwing = next.map(die => ({
            sides: die.sides,
            value: die.value,
            held: push && !die.rerolled && !die.added ? { position: die.position, quat: die.quat } : undefined,
            from: push && die.rerolled ? [die.position[0], die.position[1] + 0.4, die.position[2]] : undefined
        }));
        const result = simulateThrow(throwing, field);
        if (push) {
            // Úder do stola: kocky vyskočia z miesta, kde ležali.
            result.slam = true;
        }
        const lead = push ? 0 : 0.12;
        this.onHits(result.hits.map(hit => ({ ...hit, time: hit.time + lead })));
        return new Promise(resolve => {
            this.play = {
                ...result,
                started: null,
                lead,
                from: next.map(die => ({ position: [...die.position], quat: die.quat })),
                resolve
            };
            this.wake();
        });
    }

    /* Zvýrazní úspechy a lebky, ostatné kocky ustúpia do tieňa. */
    highlight(states) {
        this.dice.forEach(die => {
            const state = states[die.id];
            die.glowTarget = state === 'success' || state === 'bane' ? 1 : 0;
            die.glowColor = state === 'bane' ? BLOOD : GOLD;
            die.dimTarget = state === 'idle' ? 1 : 0;
        });
        this.wake();
    }

    wake() {
        if (this.frame || this.disposed) return;
        this.lastTime = 0;
        this.frame = requestAnimationFrame(this.tick);
    }

    tick = (now) => {
        this.frame = 0;
        if (this.disposed) return;
        const delta = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 1 / 60;
        this.lastTime = now;
        const busy = this.advance(now, delta);
        this.draw();
        if (busy) this.frame = requestAnimationFrame(this.tick);
        else this.lastTime = 0;
    };

    advance(now, delta) {
        let busy = false;
        const approach = (value, target, speed) => {
            if (Math.abs(target - value) < 0.002) return target;
            busy = true;
            return value + (target - value) * Math.min(1, delta * speed);
        };
        this.zoom = approach(this.zoom, this.zoomTarget, 9);

        const { play } = this;
        if (play) {
            busy = true;
            if (play.started === null) play.started = now;
            const time = (now - play.started) / 1000 - play.lead;
            const position = Math.max(0, time) / play.step;
            const index = Math.min(play.track.length - 1, Math.floor(position));
            const next = Math.min(play.track.length - 1, index + 1);
            const t = Math.min(1, position - index);
            const blend = play.lead > 0 ? Math.min(1, (time + play.lead) / (play.lead + 0.05)) : Math.min(1, time / 0.14);
            this.dice.forEach((die, dieIndex) => {
                const a = play.track[index][dieIndex];
                const b = play.track[next][dieIndex];
                const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
                const quat = slerp([a[3], a[4], a[5], a[6]], [b[3], b[4], b[5], b[6]], t);
                if (blend < 1) {
                    const from = play.from[dieIndex];
                    const k = ease(Math.max(0, blend));
                    die.position = [0, 1, 2].map(axis => from.position[axis] + (at[axis] - from.position[axis]) * k);
                    die.quat = slerp(from.quat, quat, k);
                } else {
                    die.position = at;
                    die.quat = quat;
                }
                die.size = 1;
                die.glow = approach(die.glow, 0, 14);
                die.dim = approach(die.dim, 0, 14);
            });
            if (time >= play.duration) {
                this.play = null;
                this.settled = true;
                play.resolve();
            }
            return true;
        }

        this.dice.forEach(die => {
            die.size = approach(die.size, 1, 13);
            die.glow = approach(die.glow, die.glowTarget, 9);
            die.dim = approach(die.dim, die.dimTarget, 7);
            if (!this.settled && die.home) {
                const gap = Math.hypot(...[0, 1, 2].map(axis => die.home.position[axis] - die.position[axis]));
                if (gap > 0.004) {
                    busy = true;
                    const k = Math.min(1, delta * 13);
                    die.position = [0, 1, 2].map(axis => die.position[axis] + (die.home.position[axis] - die.position[axis]) * k);
                    die.quat = slerp(die.quat, die.home.quat, k);
                } else {
                    die.position = [...die.home.position];
                    die.quat = die.home.quat;
                }
            }
        });
        return busy;
    }

    draw() {
        const { gl, canvas } = this;
        if (gl.isContextLost()) return;
        const { distance } = this.area(this.zoom);
        const eye = [0, Math.sin(ELEVATION) * distance, Math.cos(ELEVATION) * distance];
        const view = matMultiply(perspective(FOV, canvas.width / canvas.height, 0.5, 80), lookAt(eye, [0, 0, 0], [0, 1, 0]));

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);

        const bind = (program, name, buffer, size) => {
            const location = gl.getAttribLocation(program, name);
            if (location < 0) return;
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.enableVertexAttribArray(location);
            gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
        };

        // Tiene: každý bod podnosu stmavne najviac raz (stencil).
        gl.useProgram(this.shadow.program);
        gl.uniformMatrix4fv(this.shadow.uniforms.uView, false, view);
        gl.uniform3fv(this.shadow.uniforms.uLight, LIGHT);
        gl.uniform1f(this.shadow.uniforms.uAlpha, 0.46);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.EQUAL, 0, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(false);
        this.dice.forEach(die => {
            const mesh = this.mesh(die);
            bind(this.shadow.program, 'aPosition', mesh.position, 3);
            gl.uniformMatrix4fv(this.shadow.uniforms.uModel, false, composeModel(this.model, die.position, die.quat, die.size));
            gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        });
        gl.disable(gl.STENCIL_TEST);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);

        const { program, uniforms } = this.body;
        gl.useProgram(program);
        gl.uniformMatrix4fv(uniforms.uView, false, view);
        gl.uniform3fv(uniforms.uEye, eye);
        gl.uniform3fv(uniforms.uLight, LIGHT);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.uniform1i(uniforms.uAtlas, 0);
        this.dice.forEach(die => {
            const mesh = this.mesh(die);
            bind(program, 'aPosition', mesh.position, 3);
            bind(program, 'aNormal', mesh.normal, 3);
            bind(program, 'aUv', mesh.uv, 2);
            bind(program, 'aCell', mesh.cell, 2);
            bind(program, 'aEdge', mesh.edge, 1);
            gl.uniformMatrix4fv(uniforms.uModel, false, composeModel(this.model, die.position, die.quat, die.size));
            gl.uniform3fv(uniforms.uBody, die.look.body);
            gl.uniform3fv(uniforms.uEdge, die.look.edge);
            gl.uniform3fv(uniforms.uInk, die.look.ink);
            gl.uniform3fv(uniforms.uGlow, die.glowColor || GOLD);
            gl.uniform1f(uniforms.uGlowAmount, die.glow);
            gl.uniform1f(uniforms.uHot, die.look.ink[0] > 0.5 ? 0.2 : 0.85);
            gl.uniform1f(uniforms.uDim, die.dim * 0.8);
            gl.uniform1f(uniforms.uSeed, die.seed);
            gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        });
    }

    dispose() {
        this.disposed = true;
        cancelAnimationFrame(this.frame);
        this.play?.resolve();
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
}
