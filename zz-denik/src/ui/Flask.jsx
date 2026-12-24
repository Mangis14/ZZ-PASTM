/* Baňka s lektvarom: drevorez, v ktorom sa hýbe hladina. Pri pití sa nakloní,
   hladina ostane vodorovná a obsah vytečie hrdlom. */
import React, { useId } from 'react';

const TONE = {
    strength: ['#a8341f', '#6d1a0d'], agility: ['#5f8428', '#34500f'], wits: ['#3767a8', '#1b3a69'], empathy: ['#b57a15', '#6d4604'],
    amber: ['#c78a2c', '#7c4d0b'], ember: ['#d0602a', '#7c2c0c'], pale: ['#a9c0ae', '#5f7a68'], iron: ['#78808a', '#3d444c'],
    will: ['#7a57b0', '#432a70'], night: ['#34466e', '#141d33'], venom: ['#7d8a2a', '#434b10']
};
const GLASS = 'M84 18 84 84C53 92 30 122 30 157 30 197 60 226 100 226 140 226 170 197 170 157 170 122 147 92 116 84L116 18Z';
const WAVE = 'M-160 112Q-140 104-120 112T-80 112-40 112 0 112 40 112 80 112 120 112 160 112 200 112 240 112 280 112 320 112 360 112V400H-160Z';

/* phase: full → pour → done; `mini` = malý obrázok do riadku bez pohybu */
const Flask = ({ tone = 'amber', phase = 'full', mini = false, className = '', ...rest }) => {
    const id = useId();
    const [liquid, deep] = TONE[tone] || TONE.amber;
    if (mini) {
        return (
            <svg viewBox="22 10 156 222" className={className} aria-hidden="true" {...rest}>
                <clipPath id={id}><path d={GLASS} /></clipPath>
                <g clipPath={`url(#${id})`}><path d={GLASS} fill={liquid} opacity="0.18" /><path d="M0 126Q50 114 100 126T200 126V240H0Z" fill={liquid} /><path d="M0 178Q60 200 100 200T200 172V240H0Z" fill={deep} opacity="0.55" /></g>
                <path d={GLASS} fill="none" stroke="currentColor" strokeWidth="11" strokeLinejoin="round" />
                <path d="M72 20H128" stroke="currentColor" strokeWidth="15" strokeLinecap="round" />
            </svg>
        );
    }
    return (
        <svg viewBox="-70 -30 340 282" data-phase={phase} className={`flask ${className}`} aria-hidden="true" {...rest}>
            <clipPath id={id}><path d={GLASS} /></clipPath>
            <path className="flask-stream" d="M-43 199C-53 207-54 226-52 262L-41 262C-43 228-41 214-31 205Z" fill={liquid} />
            <g className="flask-glass">
                <path d={GLASS} fill={liquid} opacity="0.12" />
                <g clipPath={`url(#${id})`}>
                    <g className="flask-liquid">
                        <g className="flask-level">
                            <path className="flask-wave" d={WAVE} fill={deep} opacity="0.75" transform="translate(18 -5)" />
                            <path className="flask-wave flask-wave-front" d={WAVE} fill={liquid} />
                            <path d="M-160 190Q-40 214 100 210T360 180V400H-160Z" fill={deep} opacity="0.55" />
                            {[[72, 200, 5], [96, 214, 3.4], [121, 194, 6], [138, 210, 3], [84, 178, 3.2]].map(([x, y, r], index) => <circle key={x} className="flask-bubble" style={{ animationDelay: `${index * -0.62}s` }} cx={x} cy={y} r={r} fill="none" stroke="#fff6df" strokeWidth="1.8" opacity="0.6" />)}
                        </g>
                    </g>
                </g>
                {/* ryhy tieňa a odlesk skla */}
                <path d="M146 112 158 130M150 126 163 148M151 142 165 166M150 158 164 182M147 174 159 196M141 189 150 208M133 201 140 217" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
                <path d="M50 128C42 142 40 160 45 176" fill="none" stroke="#fff6df" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
                <path d="M92 28V76" stroke="#fff6df" strokeWidth="3.5" strokeLinecap="round" opacity="0.45" />
                <path d={GLASS} fill="none" stroke="currentColor" strokeWidth="6.5" strokeLinejoin="round" />
                <path d="M74 14 126 12 127 24 73 26Z" fill="currentColor" />
            </g>
            <path className="flask-cork" d="M86-14 114-15 111 13 89 13Z" fill="#9a6b3a" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        </svg>
    );
};

export default Flask;
