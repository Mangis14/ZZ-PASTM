/* QR kód pozvánky. Knižnica sa stiahne, až keď sa naozaj ukáže. */
import React, { useEffect, useState } from 'react';

const QUIET = 3;

const QrCode = ({ text, label, className = '' }) => {
    const [path, setPath] = useState(null);
    useEffect(() => {
        let alive = true;
        import('qrcode-generator').then(({ default: qrcode }) => {
            const code = qrcode(0, 'M');
            code.addData(text);
            code.make();
            const size = code.getModuleCount();
            // Susedné štvorčeky v riadku sa spoja do jedného pásu.
            let d = '';
            for (let row = 0; row < size; row += 1) {
                for (let column = 0; column < size; column += 1) {
                    if (!code.isDark(row, column)) continue;
                    const from = column;
                    while (column + 1 < size && code.isDark(row, column + 1)) column += 1;
                    d += `M${from} ${row}h${column - from + 1}v1h${from - column - 1}z`;
                }
            }
            if (alive) setPath({ d, size });
        }).catch(() => { /* bez kódu ostáva odkaz a opísaný kód */ });
        return () => { alive = false; };
    }, [text]);
    const side = (path?.size || 33) + 2 * QUIET;
    return (
        <svg viewBox={`${-QUIET} ${-QUIET} ${side} ${side}`} className={className} role="img" aria-label={label} shapeRendering="crispEdges">
            <rect x={-QUIET} y={-QUIET} width={side} height={side} fill="#fbf6e8" />
            {path && <path d={path.d} fill="#17110b" />}
        </svg>
    );
};

export default QrCode;
