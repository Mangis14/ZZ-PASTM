/* V čom je stránka otvorená. Messenger a spol. otvárajú odkazy vo vlastnom okne
   s vlastným úložiskom: denník by ostal len v ňom a prehliadač by o ňom nevedel. */
const APPS = [
    [/FBAN\/Messenger|FB_IAB\/(MESSENGER|Orca)/i, 'Messenger'],
    [/Instagram/i, 'Instagram'],
    [/FBAN|FBAV|FB_IAB/, 'Facebook'],
    [/Snapchat/i, 'Snapchat'],
    [/\bLine\//, 'LINE']
];

/* Názov appky, v ktorej okne sme; pri neznámej prázdny text, v prehliadači null. */
export const insideOf = (agent) => {
    const known = APPS.find(([sign]) => sign.test(agent));
    if (known) return known[1];
    // „; wv)“ hlási každé okno stránky v cudzej appke na Androide.
    return /Android.*; wv\)/.test(agent) ? '' : null;
};
export const isAndroid = (agent) => /Android/i.test(agent);
/* iPad sa predstavuje ako Mac, prezradí ho dotykový displej. */
export const isApple = (agent, touches = 0) => /iPhone|iPad/.test(agent) || (/Macintosh/.test(agent) && touches > 1);
