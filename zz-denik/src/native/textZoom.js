/* Android zväčšuje text podľa nastavenia telefónu. Pomer odmeriame na skúšobnom
   znaku a CSS ho cez --text-zoom použije tam, kde by sa názov už nezmestil. */
const measure = () => {
    const probe = document.createElement('span');
    probe.textContent = 'x';
    probe.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;line-height:1';
    document.body.append(probe);
    const zoom = probe.offsetHeight / 100;
    probe.remove();
    document.documentElement.style.setProperty('--text-zoom', String(zoom || 1));
};

export const watchTextZoom = () => {
    measure();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) measure(); });
};
