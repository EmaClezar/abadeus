import { hashStr } from '@/lib/utils';

/* QR ilustrativo (não é um QR Code real): derivado do código da reserva */
export default function PseudoQR({ code, size = 150 }) {
  let s = hashStr(code);
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const n = 21;
  const dots = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      if (rnd() > 0.5) dots.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0f2230" />);
    }
  }
  const finder = (x, y) => (
    <g key={`f${x}${y}`}>
      <rect x={x} y={y} width="7" height="7" fill="#0f2230" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="#0f2230" />
    </g>
  );
  return (
    <svg viewBox="-1 -1 23 23" width={size} height={size} role="img" aria-label="QR Code ilustrativo">
      {dots}{finder(0, 0)}{finder(14, 0)}{finder(0, 14)}
    </svg>
  );
}
