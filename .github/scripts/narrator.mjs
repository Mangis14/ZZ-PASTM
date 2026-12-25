/* Vypravěč bez obrazovky: založí družinu na danom serveri a hovorí s ním tými istými
   správami ako appka. Skúška APK ním overí, že sa telefón so serverom rozumie. */
export const PARTY = 'Popelavé vrány';

export const narrate = async (server) => {
    const response = await fetch(`${server}/api/party`, { method: 'POST', body: JSON.stringify({ name: PARTY, player: 'Marta', dm: true, world: { day: 5, quarter: 1, terrain: 'plains' } }) });
    const { party, token, error } = await response.json();
    if (error) throw new Error(`Družina sa nezaložila: ${error}`);

    const socket = new WebSocket(`${server.replace(/^http/, 'ws')}/api/party/${party}/live`);
    const messages = [];
    const waiting = new Set();
    socket.onmessage = ({ data }) => {
        if (data === 'pong') return;
        messages.push(JSON.parse(data));
        waiting.forEach(check => check());
    };
    /* Prvá správa, ktorá vyhovie; aj taká, čo už prišla. */
    const got = (what, fits) => new Promise((resolve, reject) => {
        const check = () => {
            const found = messages.find(fits);
            if (!found) return;
            clearTimeout(timer);
            waiting.delete(check);
            resolve(found);
        };
        const timer = setTimeout(() => { waiting.delete(check); reject(new Error(`Vypravěč sa nedočkal: ${what}.`)); }, 25000);
        waiting.add(check);
        check();
    });
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('Server družiny neodpovedá.')); });
    socket.send(JSON.stringify({ t: 'hello', v: 1, token, known: {} }));
    const welcome = await got('privítania', ({ t }) => t === 'welcome');

    let count = 0;
    const ask = async (message) => {
        count += 1;
        const n = count;
        socket.send(JSON.stringify({ ...message, n }));
        const answer = await got(`odpovede na ${message.t}`, item => item.n === n);
        if (answer.t !== 'ok') throw new Error(`Server odmietol ${message.t}: ${answer.why}`);
        return answer;
    };
    const world = welcome.docs.find(({ doc }) => doc === 'world');
    return {
        code: `${party}${welcome.party.join}`,
        /* Postava tak, ako ju Vypravěč uvidel prvýkrát. */
        hero: async (name) => {
            const view = await got(`postavy ${name}`, ({ t, set }) => t === 'view' && set?.name === name);
            return { doc: view.doc, ...view.set };
        },
        turn: () => ask({ t: 'save', doc: 'world', base: world.rev, set: { quarter: world.body.quarter + 1, turns: 1 } }),
        give: (to, name) => ask({ t: 'move', from: null, to, thing: { name }, qty: 1 }),
        /* Počká na zmenu v postave, ktorú urobil hráč v telefóne. */
        change: (doc, what, fits) => got(what, message => message.t === 'view' && message.doc === doc && message.from && fits(message.set || {})),
        close: () => socket.close()
    };
};
