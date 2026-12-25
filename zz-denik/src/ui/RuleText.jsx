/* Text pravidiel: ⚔ a ☠ kreslia vlastné znaky, nie emoji telefónu, a „- “ na
   novom riadku je bod zoznamu. */
import React from 'react';
import { Skull, Swords } from './icons.jsx';

const SIGN = /([⚔☠])\uFE0F?/;
const LOOK = 'inline-block align-[-0.12em]';

export const signs = (text) => {
    const parts = String(text ?? '').replace(/(^|[\s(])-(?=\d)/g, '$1−').split(SIGN);
    return parts.length === 1 ? parts[0] : parts.map((part, index) => (
        part === '⚔' ? <Swords key={index} size="1em" role="img" aria-label="úspěch" className={LOOK} />
            : part === '☠' ? <Skull key={index} size="1em" role="img" aria-label="lebka" className={LOOK} />
                : part
    ));
};

const RuleText = ({ children }) => {
    const [lead, ...points] = String((Array.isArray(children) ? children.join('') : children) ?? '').split(/\n- /);
    return (
        <>
            {signs(lead)}
            {points.map((point, index) => (
                <span key={index} className="relative mt-1 block pl-[1.05em] before:absolute before:left-[0.15em] before:top-[0.5em] before:h-[0.36em] before:w-[0.36em] before:rotate-45 before:bg-current before:opacity-55">{signs(point)}</span>
            ))}
        </>
    );
};

export default RuleText;
