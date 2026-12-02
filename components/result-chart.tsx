'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export function ResultChart({ rows }: { rows: { names: string[]; votes: number }[] }) {
  if (!rows.length) return null;
  // ponytail: chart only top 10; full accessible ranking stays below it.
  const data = rows.slice(0, 10).map(row => ({ kandidat: row.names.join(' & '), Suara: row.votes }));
  return <div aria-hidden="true" className="mt-4 min-w-0" style={{ height: Math.max(100, data.length * 30 + 30) }}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} layout="vertical" accessibilityLayer={false}>
        <XAxis type="number" allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 12 }} />
        <YAxis type="category" dataKey="kandidat" width="auto" hide />
        <Tooltip contentStyle={{ background: '#101222', borderColor: '#475569', color: '#f8fafc' }} labelStyle={{ color: '#f8fafc' }} />
        <Bar dataKey="Suara" fill="#a78bfa" radius={[0, 4, 4, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>;
}
