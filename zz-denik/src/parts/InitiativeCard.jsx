/* Karta iniciatívy: rubom hore, po potiahnutí sa preklopí. */
import React from 'react';
import { cx } from '../ui/kit.jsx';

const Back = () => (
    <svg viewBox="0 0 100 140" className="h-full w-full" aria-hidden="true">
        <path d="M3 4 97 2 98 137 2 138Z" fill="#7d2417" />
        <path d="M9 10 91 8.5 92 131 8 132Z" fill="none" stroke="#e7b25c" strokeWidth="2" />
        <g fill="none" stroke="#e7b25c" strokeWidth="1.7" opacity="0.8">
            {[26, 46, 66, 86, 106].map(y => <path key={y} d={`M12 ${y} 30 ${y - 13} 50 ${y + 1} 70 ${y - 13} 88 ${y}`} />)}
        </g>
        <path d="M50 46 66 70 50.5 95 34 70.5Z" fill="#17110b" stroke="#e7b25c" strokeWidth="2.4" />
        <path d="M50 57 57.5 70 50.2 83 43 70Z" fill="#e7b25c" />
    </svg>
);
const Face = ({ value }) => (
    <svg viewBox="0 0 100 140" className="h-full w-full" aria-hidden="true">
        <path d="M2 3 98 2 97 138 3 137Z" fill="#efe3c8" />
        <path d="M8 9 92 8 91.4 132 8.6 131.4ZM11 12 11.4 128.6 88.6 129.4 89 11.2Z" fill="#231c14" fillRule="evenodd" />
        <g stroke="#231c14" strokeWidth="4.4" strokeLinecap="square" opacity="0.16"><path d="M26 34 74 108" /><path d="M74 34 26 108" /></g>
        <text x="50" y={value > 9 ? 90 : 93} textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="700" fontSize={value > 9 ? 62 : 74} fill={value <= 3 ? '#8f2416' : '#231c14'}>{value}</text>
        <text x="20" y="31" textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="700" fontSize="19" fill="#231c14">{value}</text>
        <text x="80" y="122" textAnchor="middle" fontFamily="Grenze Gotisch, serif" fontWeight="700" fontSize="19" fill="#231c14">{value}</text>
    </svg>
);

const InitiativeCard = ({ value, width = 108, open = true, delay = 0, dim, className }) => (
    <span className={cx('card-3d block transition-opacity duration-200', dim && 'opacity-40', className)} style={{ width, height: width * 1.4 }}>
        <span className={cx('card-inner', open && 'card-open')} style={{ transitionDelay: `${delay}ms` }}>
            <span className="card-side"><Back /></span>
            <span className="card-side card-face">{value ? <Face value={value} /> : null}</span>
        </span>
    </span>
);

export default InitiativeCard;
