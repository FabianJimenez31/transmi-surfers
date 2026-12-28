/** Logotipo propio: un articulado que surfea la ola de asfalto. */
export function Logo({ small }: { small?: boolean }) {
  return <svg className={`logo ${small ? 'small' : ''}`} viewBox="0 0 560 262" role="img" aria-label="Transmi Surfers">
    <defs><clipPath id="lg-a"><rect x="24" y="112" width="306" height="84" rx="16" /></clipPath><clipPath id="lg-b"><rect x="352" y="112" width="184" height="84" rx="16" /></clipPath></defs>
    <g transform="rotate(-3 280 130)">
      <g fontFamily="Bungee" fontSize="88" textAnchor="middle" strokeLinejoin="round"><text x="280" y="92" stroke="#0d1530" strokeWidth="26" fill="#0d1530">TRANSMI</text><text x="280" y="92" stroke="#fff6e3" strokeWidth="10" fill="#fff6e3">TRANSMI</text><text x="280" y="92" fill="#ffc21a">TRANSMI</text></g>
      <rect x="12" y="102" width="536" height="106" rx="26" fill="#0d1530" />
      <g clipPath="url(#lg-a)"><rect x="24" y="112" width="306" height="84" fill="#d81f33" /><rect x="24" y="180" width="306" height="16" fill="#ffc21a" /></g>
      <g clipPath="url(#lg-b)"><rect x="352" y="112" width="184" height="84" fill="#d81f33" /><rect x="352" y="180" width="184" height="16" fill="#ffc21a" /><path d="M508 112h34v50h-22z" fill="#9fd8ea" /></g>
      {[0, 1, 2, 3].map((i) => <rect key={i} x={331 + i * 5.4} y="116" width="3.4" height="76" fill={i % 2 ? '#3a4568' : '#56628a'} />)}
      <text x="277" y="176" fontFamily="Bungee" fontSize="65" textAnchor="middle" fill="#fff6e3" stroke="#8c0f20" strokeWidth="9" paintOrder="stroke" textLength="470" lengthAdjust="spacingAndGlyphs">SURFERS</text>
      {[76, 268, 404, 492].map((x) => <g key={x}><circle cx={x} cy="205" r="20" fill="#0d1530" /><circle cx={x} cy="205" r="9.5" fill="#c9d2e6" /></g>)}
    </g>
    <path d="M6 240c44 0 48-20 92-20s48 20 92 20 48-20 92-20 48 20 92 20 48-20 92-20 48 20 88 20" fill="none" stroke="#0d1530" strokeWidth="20" strokeLinecap="round" /><path d="M6 240c44 0 48-20 92-20s48 20 92 20 48-20 92-20 48 20 92 20 48-20 92-20 48 20 88 20" fill="none" stroke="#18a5a0" strokeWidth="9" strokeLinecap="round" />
  </svg>;
}
