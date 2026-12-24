import test from 'node:test';
import assert from 'node:assert/strict';
import { createLink } from '../src/party/link.js';

/* Spojenie s falošnou zásuvkou a časom v rukách testu. */
const setup = (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    const sockets = [];
    class Socket {
        constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); }
        send(text) { this.sent.push(text); }
        close() { this.readyState = 3; }
        opens() { this.readyState = 1; this.onopen?.(); }
        says(message) { this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) }); }
        falls(code = 1006) { this.readyState = 3; this.onclose?.({ code }); }
    }
    const states = [];
    const received = [];
    const link = createLink({ url: 'ws://test', hello: () => ({ t: 'hello' }), onMessage: message => received.push(message), onState: state => states.push(state), Socket, random: () => 0.5 });
    return { link, sockets, states, received, last: () => sockets.at(-1), wait: (ms) => t.mock.timers.tick(ms) };
};

test('spojenie: predstaví sa, počúva a po výpadku sa vráti samo, čoraz pomalšie', (t) => {
    const { link, sockets, states, received, last, wait } = setup(t);
    link.start();
    assert.equal(link.send({ t: 'x' }), false, 'pred otvorením sa nedá poslať nič');
    last().opens();
    assert.deepEqual(last().sent, ['{"t":"hello"}']);
    last().says({ t: 'welcome' });
    last().says('nezmysel{');
    assert.deepEqual([received, states], [[{ t: 'welcome' }], ['connecting']]);
    last().falls();
    assert.equal(states.at(-1), 'offline');
    [400, 1000, 2000].forEach((delay, index) => {
        wait(delay - 1);
        assert.equal(sockets.length, index + 1);
        wait(1);
        assert.equal(sockets.length, index + 2);
        last().falls();
    });
    // Po úspešnom pripojení sa čakanie počíta odznova.
    wait(4000);
    last().opens();
    last().says({ t: 'welcome' });
    last().falls();
    wait(400);
    assert.equal(sockets.length, 6);
});

test('mlčiaca zásuvka: bez odpovede na ping sa spojenie obnoví', (t) => {
    const { link, sockets, states, last, wait } = setup(t);
    link.start();
    last().opens();
    last().says({ t: 'welcome' });
    wait(25000);
    assert.equal(last().sent.at(-1), 'ping');
    last().says('pong');
    wait(25000);
    assert.equal(sockets.length, 1);
    wait(8000);
    assert.equal(states.at(-1), 'offline', 'druhý ping ostal bez odpovede');
    wait(400);
    assert.equal(sockets.length, 2);
    // Zásuvka, ktorá sa ani neotvorí.
    wait(16000);
    assert.equal(states.at(-1), 'offline');
});

test('správa bez odpovede a hlásená strata signálu odhalia mŕtvu zásuvku skôr než ping', (t) => {
    const { link, sockets, states, last, wait } = setup(t);
    link.start();
    last().opens();
    last().says({ t: 'welcome' });
    link.send({ t: 'change' });
    wait(7999);
    last().says({ t: 'ok' });
    wait(8000);
    assert.equal(sockets.length, 1, 'odpoveď prišla včas');
    link.send({ t: 'change' });
    wait(8000);
    assert.equal(states.at(-1), 'offline');
    wait(400);
    last().opens();
    last().says({ t: 'welcome' });
    link.send({ t: 'change' });
    link.check();
    assert.equal(last().sent.at(-1), 'ping');
    wait(1499);
    assert.equal(states.at(-1), 'connecting');
    wait(1);
    assert.equal(states.at(-1), 'offline', 'zariadenie signál naozaj stratilo');
    link.check();
    assert.equal(sockets.length, 2, 'bez spojenia nie je čo overovať');
});

test('návrat do appky nečaká; bye skončí nadobro; 4205 znamená hneď odznova', (t) => {
    const { link, sockets, received, last, wait } = setup(t);
    link.start();
    last().falls();
    link.nudge();
    assert.equal(sockets.length, 2, 'nečaká na ďalší pokus');
    last().opens();
    last().says({ t: 'welcome' });
    link.nudge();
    assert.equal(last().sent.at(-1), 'ping', 'otvorené spojenie len overí');
    last().says('pong');
    last().falls(4205);
    wait(0);
    assert.equal(sockets.length, 3);
    last().opens();
    last().says({ t: 'bye', why: 'left' });
    assert.deepEqual(received.at(-1), { t: 'bye', why: 'left' });
    link.nudge();
    wait(60000);
    assert.equal(sockets.length, 3, 'po rozlúčke sa už nevracia');
});
