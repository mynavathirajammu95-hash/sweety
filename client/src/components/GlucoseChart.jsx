import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { SLOTS } from '../constants';

const COLORS = {
  morning_fasting: '#2a6fdb',
  after_breakfast: '#e07a1f',
  after_lunch: '#1a9e6a',
  after_dinner: '#9b4dca',
};

/** Turns a list of readings into one row per day: { day: '01', morning_fasting: 102, ... } */
export function toChartRows(readings) {
  const byDate = new Map();
  for (const r of readings) {
    if (!byDate.has(r.reading_date)) byDate.set(r.reading_date, { day: r.reading_date.slice(8) });
    byDate.get(r.reading_date)[r.slot] = r.value;
  }
  return [...byDate.values()];
}

export default function GlucoseChart({ readings }) {
  if (!readings.length) {
    return <p className="empty">No readings this month yet, so there is nothing to chart.</p>;
  }

  return (
    <div style={{ width: '100%', height: 300 }}>
      <ResponsiveContainer>
        <LineChart data={toChartRows(readings)} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="day" label={{ value: 'Day of month', position: 'insideBottom', offset: -2 }} height={40} />
          <YAxis domain={[40, 'auto']} unit="" width={45} />
          <Tooltip formatter={(v) => `${v} mg/dl`} labelFormatter={(d) => `Day ${d}`} />
          <Legend />
          {SLOTS.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={COLORS[s.key]}
              strokeWidth={2}
              dot={{ r: 2 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
