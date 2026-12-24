/* Kto si v telefóne vypol animácie, má pokoj aj tu. */
export const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/* `ref={reveal}`: nový výsledok pod okrajom listu sa sám vysunie do pohľadu. */
export const reveal = (node) => node?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
