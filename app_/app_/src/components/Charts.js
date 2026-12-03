/* Gráficos em SVG puro, sem biblioteca externa */

export function LineChart({ values }) {
  const W = 640, H = 270, L = 40, R = 20, T = 20, B = 40;
  const iw = W - L - R, ih = H - T - B;
  const pts = values.map((v, i) => [L + (iw * i) / (values.length - 1), T + ih * (1 - v / 100)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0]},${T + ih} L${pts[0][0]},${T + ih} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Taxa de ocupação por semana">
      {[0, 25, 50, 75, 100].map((g) => {
        const y = T + ih * (1 - g / 100);
        return (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y} y2={y} stroke="#e8eef3" />
            <text x={L - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#7b8a98">{g}%</text>
          </g>
        );
      })}
      <path d={area} fill="#d9fbf3" />
      <path d={line} fill="none" stroke="#0f766e" strokeWidth="3" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p[0]} cy={p[1]} r="5" fill="#0f766e" stroke="#fff" strokeWidth="2"><title>{`Sem ${i + 1}: ${values[i]}%`}</title></circle>
          <text x={p[0]} y={H - 14} textAnchor="middle" fontSize="12" fill="#4a5b6a">Sem {i + 1}</text>
        </g>
      ))}
    </svg>
  );
}

export function Donut({ segments, total, label = 'empresas' }) {
  let off = 25;
  return (
    <svg viewBox="0 0 42 42" width="210" height="210" role="img" aria-label="Perfil das empresas">
      {segments.map(([name, v, color]) => {
        const el = (
          <circle key={name} cx="21" cy="21" r="15.9155" fill="none" stroke={color} strokeWidth="6" strokeDasharray={`${v} ${100 - v}`} strokeDashoffset={off}>
            <title>{`${name} ${v}%`}</title>
          </circle>
        );
        off -= v;
        return el;
      })}
      <text x="21" y="21.5" textAnchor="middle" fontSize="6" fill="#0f2230">{total}</text>
      <text x="21" y="27" textAnchor="middle" fontSize="2.6" fill="#7b8a98">{label}</text>
    </svg>
  );
}
