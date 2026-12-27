import { useState, type ReactNode } from 'react'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import local from './data/local-suite.json'
import hosted from './data/hosted-radius.json'
import { TASKS, type TaskId } from './lib/data'

const n = (v: number, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const frac = (s: string): [number, number] => {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(s)
  return m ? [Number(m[1]), Number(m[2])] : [0, 0]
}

type Row = { name: string; note?: string; values: number[]; tone: 'local' | 'hosted'; flag?: string; extra?: string }

// One horizontal bar per setup at the median, a whisker from lowest to highest run and one dot per run.
function RangeBars({ rows, unit, ariaLabel }: { rows: Row[]; unit: string; ariaLabel: string }) {
  const peak = Math.max(0, ...rows.flatMap((r) => r.values))
  const max = peak > 0 ? peak : 1
  const pos = (v: number) => `${(v / max) * 68}%`
  return (
    <ul className="rbars" aria-label={ariaLabel}>
      {rows.map((r) => {
        const med = r.values.length ? median(r.values) : null
        return (
          <li key={r.name + (r.note ?? '')}>
            <div className="name">
              {r.name}
              {r.note && <small>{r.note}</small>}
            </div>
            <div className="rtrack">
              {med === null ? (
                <span className="fail">{r.flag ?? 'no result'}</span>
              ) : (
                <>
                  <div className={`bar ${r.tone}`} style={{ width: pos(med) }} />
                  {r.values.length > 1 && <div className="whisker" style={{ left: pos(Math.min(...r.values)), width: `${((Math.max(...r.values) - Math.min(...r.values)) / max) * 68}%` }} />}
                  {r.values.map((v, i) => (
                    <i key={i} className="dot" style={{ left: pos(v) }} title={`${n(v, unit === '$' ? 2 : 0)} ${unit}`} />
                  ))}
                  <span className="val" style={{ left: `calc(${pos(Math.max(...r.values, med))} + 10px)` }}>
                    {n(med, unit === '$' ? 2 : 0)} {unit}
                    {r.values.length > 1 ? ` (${n(Math.min(...r.values), unit === '$' ? 2 : 0)} to ${n(Math.max(...r.values), unit === '$' ? 2 : 0)})` : ''}
                    {r.flag ? ` ${r.flag}` : ''}
                    {r.extra ? ` · ${r.extra}` : ''}
                  </span>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function Panel({ title, sub, controls, children, note }: { title: string; sub?: string; controls?: ReactNode; children: ReactNode; note?: string }) {
  return (
    <section className="chart-panel">
      <div className="panel-head">
        <div>
          <h3>{title}</h3>
          {sub && <p className="sub">{sub}</p>}
        </div>
        {controls}
      </div>
      {children}
      {note && <p className="note">{note}</p>}
    </section>
  )
}

function Matrix({ cols, rows }: { cols: string[]; rows: { name: string; cells: { hidden: string; seconds: string }[] }[] }) {
  return (
    <div className="table-scroll">
      <table className="matrix">
        <thead>
          <tr>
            <th>Setup</th>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name}</td>
              {r.cells.map((c, i) => {
                const [a, b] = frac(c.hidden)
                const tone = b === 0 ? 'none' : a === b ? 'full' : a === 0 ? 'zero' : 'part'
                return (
                  <td key={i}>
                    <span className={`chip ${tone}`}>{c.hidden || 'no run'}</span>
                    <small>{c.seconds}</small>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const AGENT = ['ledger', 'shop', 'planner', 'monorepo']

export function LocalCharts() {
  const [task, setTask] = useState<TaskId>('weather')
  const [metric, setMetric] = useState<'seconds' | 'tokens' | 'rounds'>('seconds')
  const unit = { seconds: 's', tokens: 'tokens', rounds: 'rounds' }[metric]
  const rows: Row[] = local.setups.map((s) => {
    const runs = (s.contests as Record<string, { counted: boolean; seconds: number; tokens: number; rounds: number }[]>)[task].filter((r) => r.counted)
    return { name: s.label, note: s.engine, tone: 'local', values: runs.map((r) => r[metric]) }
  })
  const dec = local.setups.filter((s) => s.decode)
  const agentRows = local.setups.map((s) => ({
    name: `${s.label}, ${s.engine}`,
    cells: AGENT.map((t) => {
      const runs = (s.agent as Record<string, { hidden: string; seconds: number }[]>)[t] ?? []
      const [a, b] = runs.length ? [Math.min(...runs.map((r) => frac(r.hidden)[0])), frac(runs[0].hidden)[1]] : [0, 0]
      return { hidden: runs.length ? `${a}/${b}` : '', seconds: runs.length ? `${n(median(runs.map((r) => r.seconds)))} s` : '' }
    }),
  }))
  return (
    <div className="charts">
      <Panel
        title="Contest runs"
        sub="Bar at the median of the counted runs, line from the lowest to the highest, one dot per run. Shorter is better."
        controls={
          <div className="ctl">
            <GlassTabs<TaskId> aria-label="Task" size="lg" value={task} onValueChange={setTask} options={TASKS.map((t) => ({ value: t.id, label: t.label }))} />
            <GlassTabs<'seconds' | 'tokens' | 'rounds'> aria-label="Measure" size="lg" value={metric} onValueChange={setMetric} options={[{ value: 'seconds', label: 'Time' }, { value: 'tokens', label: 'Output tokens' }, { value: 'rounds', label: 'Rounds' }]} />
          </div>
        }
        note="The Benford pages leave out repetition 1, which ran on a gate that gave false failures. Every run is in the tables below."
      >
        <RangeBars rows={rows} unit={unit} ariaLabel={`${task}, ${metric}, per setup`} />
      </Panel>
      <Panel title="Agent tasks, hidden tests" sub="Lowest hidden-test score over three runs, with the median time under it." note="Ledger has 5 hidden tests, shop 6, planner 7 and monorepo 6.">
        <Matrix cols={['Ledger', 'Shop', 'Planner', 'Monorepo']} rows={agentRows} />
      </Panel>
      <Panel title="Decode speed" sub="Tokens per second on a fixed prompt, median of five generations, with the lowest to the highest.">
        <RangeBars
          unit="tok/s"
          ariaLabel="Decode speed per setup"
          rows={dec.map((s) => ({ name: s.label, note: s.engine, tone: 'local' as const, values: [s.decode![1], s.decode![0], s.decode![2]] }))}
        />
      </Panel>
    </div>
  )
}

type HM = { key: string; label: string; price: string; contests: Record<string, { passed: boolean; seconds: number; tokens: number; turns: number; cost: number; capped: boolean }>; agent: Record<string, { hidden: string; seconds: number }> }

export function HostedCharts() {
  const [task, setTask] = useState<TaskId>('weather')
  const [metric, setMetric] = useState<'seconds' | 'cost' | 'turns'>('seconds')
  const models = hosted.models as unknown as HM[]
  const rows: Row[] = models.map((m) => {
    const c = m.contests[task]
    const bad = !c || !c.passed
    return {
      name: m.label.replace(' (recursive/flint)', ''),
      note: m.key === 'flint' ? 'free' : undefined,
      tone: 'hosted',
      values: bad ? [] : [metric === 'cost' ? c.cost : c[metric]],
      flag: !c ? undefined : bad ? 'did not build' : c.capped ? '* round limit' : undefined,
    }
  })
  const unit = { seconds: 's', cost: '$', turns: 'turns' }[metric]
  // cost against total time for the four contests; Flint is free but did not finish, so it stays out.
  const pts = models
    .filter((m) => m.key !== 'flint')
    .map((m) => ({ name: m.label, cost: Object.values(m.contests).reduce((a, c) => a + c.cost, 0), secs: Object.values(m.contests).reduce((a, c) => a + c.seconds, 0) }))
  const W = 640, H = 300, L = 54, B = 40, T = 14, Rr = 24
  const xs = Math.max(...pts.map((p) => p.cost)) * 1.12, ys = Math.max(...pts.map((p) => p.secs)) * 1.12
  const X = (v: number) => L + (v / xs) * (W - L - Rr)
  const Y = (v: number) => H - B - (v / ys) * (H - B - T)
  const agentRows = models.map((m) => ({
    name: m.label.replace(' (recursive/flint)', ''),
    cells: AGENT.map((t) => ({ hidden: m.agent[t]?.hidden ?? '', seconds: m.agent[t] ? `${n(m.agent[t].seconds)} s` : '' })),
  }))
  return (
    <div className="charts">
      <Panel
        title="Contest runs"
        sub="One run per model. Shorter and cheaper are better."
        controls={
          <div className="ctl">
            <GlassTabs<TaskId> aria-label="Task" size="lg" value={task} onValueChange={setTask} options={TASKS.map((t) => ({ value: t.id, label: t.label }))} />
            <GlassTabs<'seconds' | 'cost' | 'turns'> aria-label="Measure" size="lg" value={metric} onValueChange={setMetric} options={[{ value: 'seconds', label: 'Time' }, { value: 'cost', label: 'List-price cost' }, { value: 'turns', label: 'Turns' }]} />
          </div>
        }
        note="Hosted times include network and provider queueing. * Flint was stopped at the 2,700 s round limit; its app passed the check but the agent never finished."
      >
        <RangeBars rows={rows} unit={unit} ariaLabel={`${task}, ${metric}, per model`} />
      </Panel>
      <Panel title="Cost against time" sub="Total list-price cost and total time of the four contests, one point per paid model. The corner at the bottom left is cheap and fast." note="Flint is free but did not finish the weather build or the three web tasks, so it has no point here.">
        <svg className="scatter" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cost against total time for each paid model">
          {[0, 1, 2, 3].map((i) => {
            const v = (ys / 1.12) * (i / 3)
            return (
              <g key={i}>
                <line x1={L} x2={W - Rr} y1={Y(v)} y2={Y(v)} className="gridline" />
                <text x={L - 8} y={Y(v) + 4} textAnchor="end" className="axis">{n(v)}</text>
              </g>
            )
          })}
          {[0, 0.5, 1, 1.5].filter((v) => v <= xs).map((v) => (
            <g key={v}>
              <line x1={X(v)} x2={X(v)} y1={T} y2={H - B} className="gridline" />
              <text x={X(v)} y={H - B + 18} textAnchor="middle" className="axis">${v.toFixed(2)}</text>
            </g>
          ))}
          <text x={14} y={T + 6} className="axis">seconds</text>
          <text x={W - Rr} y={H - 6} textAnchor="end" className="axis">cost of the four builds</text>
          {pts.map((p, i) => {
            // Points that sit close together get their labels stacked so the text stays readable.
            const crowd = pts.slice(0, i).filter((q) => Math.abs(X(q.cost) - X(p.cost)) < 120 && Math.abs(Y(q.secs) - Y(p.secs)) < 16).length
            return (
              <g key={p.name}>
                <circle cx={X(p.cost)} cy={Y(p.secs)} r="7" className="pt" />
                <text x={X(p.cost) + 12} y={Y(p.secs) + 4 + crowd * 16} className="ptlabel">{p.name}</text>
              </g>
            )
          })}
        </svg>
      </Panel>
      <Panel title="Agent tasks, hidden tests" sub="One run per model, with the time under each score." note="Mistral Large 4's ledger cell is the first run, which hit a gateway timeout; the rerun passed 5 of 5 in 154 s. See the method notes.">
        <Matrix cols={['Ledger', 'Shop', 'Planner', 'Monorepo']} rows={agentRows} />
      </Panel>
    </div>
  )
}
