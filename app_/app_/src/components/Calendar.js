import { slotInfo, hasRules } from '@/lib/availability';
import { DOW, HOURS_WEEK, HOURS_DAY, TODAY, addDays, mondayOf, parseISO, pad, fmtBR } from '@/lib/utils';

/* Botão de um horário: livre (clicável) ou ocupado */
function Slot({ space, bookings, userEmail, date, hour, selected, onPick, compactLabel }) {
  const info = slotInfo(space, bookings, date, hour, userEmail);
  if (info.state === 'free') {
    const isSel = selected && selected.date === date && selected.start === `${pad(hour)}:00`;
    return (
      <button className={`slot free ${isSel ? 'selected' : ''}`} onClick={() => onPick(date, hour)}>
        {compactLabel || 'Disponível'}
      </button>
    );
  }
  return <button className={`slot busy ${info.state === 'past' ? 'past' : ''}`} disabled>{info.label}</button>;
}

export function WeekView({ anchor, ...rest }) {
  const mon = mondayOf(anchor);
  const days = [0, 1, 2, 3, 4].map((i) => addDays(mon, i));
  return (
    <div className="cal">
      <table>
        <thead>
          <tr>
            <th>Horário</th>
            {days.map((d) => <th key={d}>{DOW[parseISO(d).getDay()]} · {pad(parseISO(d).getDate())}</th>)}
          </tr>
        </thead>
        <tbody>
          {HOURS_WEEK.map((h) => (
            <tr key={h}>
              <td>{pad(h)}:00</td>
              {days.map((d) => <td key={d}><Slot {...rest} date={d} hour={h} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DayView({ anchor, ...rest }) {
  const d = parseISO(anchor);
  const weekend = !hasRules(rest.space, d.getDay());
  return (
    <>
      <p className="hint-line" style={{ marginTop: 22, color: 'var(--ink-2)', fontWeight: 600 }}>{DOW[d.getDay()]}, {fmtBR(anchor)}</p>
      {weekend ? (
        <div className="empty panel" style={{ marginTop: 12 }}>Este espaço não funciona neste dia da semana.</div>
      ) : (
        <div className="day-list">
          {HOURS_DAY.map((h) => (
            <div className="day-row" key={h}>
              <span style={{ color: 'var(--ink-3)' }}>{pad(h)}:00</span>
              <Slot {...rest} date={anchor} hour={h} compactLabel="Disponível · 1h" />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function MonthView({ anchor, space, bookings, userEmail, onPickDay }) {
  const a = parseISO(anchor);
  const y = a.getFullYear(), m = a.getMonth();
  const offset = new Date(y, m, 1).getDay();
  const total = new Date(y, m + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(<div className="day out" key={`o${i}`} />);
  for (let d = 1; d <= total; d++) {
    const iso = `${y}-${pad(m + 1)}-${pad(d)}`;
    const wd = parseISO(iso).getDay();
    if (!hasRules(space, wd)) {
      cells.push(<div className="day out" key={iso}><span>{d}</span><small>Fechado</small></div>);
      continue;
    }
    const frees = HOURS_WEEK.filter((h) => slotInfo(space, bookings, iso, h, userEmail).state === 'free').length;
    cells.push(
      <button className={`day ${iso === TODAY ? 'today' : ''}`} key={iso} onClick={() => onPickDay(iso)}>
        <strong>{d}</strong>
        <div className="bar"><b style={{ width: `${(frees / HOURS_WEEK.length) * 100}%` }} /></div>
        <small>{iso < TODAY ? 'Encerrado' : `${frees} livre${frees === 1 ? '' : 's'}`}</small>
      </button>,
    );
  }
  return (
    <div className="month-grid">
      {DOW.map((d) => <div className="dow" key={d}>{d}</div>)}
      {cells}
    </div>
  );
}
