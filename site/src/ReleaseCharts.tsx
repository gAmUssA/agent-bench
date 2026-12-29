import { useState } from 'react'
import speeds from '../public/reports/omlx-0-8-10-dev1/speed.csv?raw'
import attempts from '../public/reports/omlx-0-8-10-dev1/trials.csv?raw'
import './release-charts.css'

const models: Record<string, string> = {
  qwen: 'Qwen4',
  ink: 'Inkling 2 Mini',
  muse: 'Muse Glimmer 1.5',
  q36: 'Qwen3.6',
  gemma: 'Gemma 4',
  nano: 'NemoChonk Nano',
}
const tasks: Record<string, string> = {
  ledger: 'Ledger',
  shop: 'Shop',
  planner: 'Planner',
  monorepo: 'Monorepo',
  incident: 'Production Incident',
  booking: 'Double Booking',
  kafka: 'Kafka Consumer',
}
const outcomes: Record<string, string> = {
  pass: 'Passed',
  tests: 'Failed tests',
  'no-edit': 'No source edit',
  protected: 'Protected files changed',
  timeout: 'Time limit',
  'background-wait': 'Background wait',
  limit: 'Output limit',
  steps: 'Step limit',
  agent: 'Input cancelled',
  'grading-timeout': 'Grading timeout',
}

// Both checked-in datasets contain only identifiers and numbers, with no quoted fields.
function rows(csv: string) {
  const [header, ...lines] = csv.trim().split(/\r?\n/)
  const keys = header.split(',')
  return lines.map((line) => {
    const values = line.split(',')
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]))
  })
}

const rates = rows(speeds)
const trials = rows(attempts)
const names = Object.keys(models)
const workloads: Record<string, string> = { four: '4 requests', single: '1 request' }

export function paired(workload: string) {
  return names
    .flatMap((model) => {
      const selected = rates.filter((r) => r.model === model && r.workload === workload)
      if (!selected.length) return []
      const median = (version: string) =>
        selected
          .filter((r) => r.version === version)
          .map((r) => Number(r.tokens_per_second))
          .sort((a, b) => a - b)[1]
      const before = median('stable')
      const after = median('dev')
      return [{ model, before, after, change: 100 * (after / before - 1) }]
    })
    .sort((a, b) => b.after - a.after)
}

function Throughput() {
  const [workload, setWorkload] = useState('four')
  const stats = paired(workload)
  const max = Math.max(...stats.flatMap((item) => [item.before, item.after]))
  return (
    <section className="release-panel">
      <div className="release-heading">
        <h2>How fast was generation?</h2>
        <div role="group" aria-label="Simultaneous requests" className="release-switch">
          {Object.entries(workloads).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={id === workload} onClick={() => setWorkload(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="sub">
        Median output tokens per second across three runs, including prompt time.
        {workload === 'four' && ' Each bar totals four concurrent requests.'}
      </p>
      <div className="release-key">
        <span>0.8.9</span>
        <span>0.8.10.dev1</span>
      </div>
      <div aria-live="polite">
        {stats.map(({ model, before, after, change }) => (
          <div className="release-pair" key={model}>
            <strong>{models[model]}</strong>
            <div>
              {[before, after].map((value, i) => (
                <div className="release-rate" key={i}>
                  <span className="sr-only">{i === 0 ? '0.8.9' : '0.8.10.dev1'}</span>
                  <i style={{ width: (value / max) * 100 + '%' }} />
                  <span>{value.toFixed(1)}</span>
                </div>
              ))}
            </div>
            <b>
              {change > 0 ? '+' : ''}
              {change.toFixed(1)}%
            </b>
          </div>
        ))}
      </div>
    </section>
  )
}

export function scores(task: string) {
  return names
    .map((model) => {
      const matching = trials.filter(
        (r) => r.version === 'dev' && r.model === model && (task === 'all' || r.task === task),
      )
      const passed = matching.filter((r) => r.status === 'pass').length
      const late = matching.filter((r) => r.timeout_grade === 'pass').length
      const seconds = matching.reduce((sum, r) => sum + Number(r.seconds), 0)
      return { model, matching, passed, late, seconds }
    })
    .sort((a, b) => b.passed - a.passed || a.seconds - b.seconds)
}

function Coding() {
  const [task, setTask] = useState('all')
  const all = task === 'all'
  return (
    <section className="release-panel">
      <div className="release-heading">
        <h2>Which models solved the tasks?</h2>
        <select aria-label="Coding task" value={task} onChange={(event) => setTask(event.target.value)}>
          <option value="all">All seven tasks</option>
          {Object.entries(tasks).map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p className="sub">
        First round on 0.8.10.dev1. Times include failed attempts. Select a task to see its outcome and tool calls.
        {all && ' Solid blocks count toward the score. Stripes mark code that passed when checked after a timeout.'}
      </p>
      <div aria-live="polite">
        {scores(task).map(({ model, matching, passed, late, seconds }) => (
          <div className="release-score" key={model}>
            <strong>{models[model]}</strong>
            {all ? (
              <div className="release-blocks" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <i key={i} className={i < passed ? 'solved' : i < passed + late ? 'late' : ''} />
                ))}
              </div>
            ) : (
              <span>
                {matching[0].tools} tool calls{late > 0 && ' · code passed later'}
              </span>
            )}
            <b>
              {all ? passed + '/7' : outcomes[matching[0].status]}
              {all && late > 0 && <span className="sr-only"> and {late} passed after timeout</span>}
            </b>
            <span>{seconds.toFixed(1)} s</span>
          </div>
        ))}
      </div>
    </section>
  )
}

export function ReleaseCharts() {
  return (
    <div className="release-charts">
      <Coding />
      <Throughput />
    </div>
  )
}
