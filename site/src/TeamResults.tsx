import { useState } from 'react'
import {
  counterpart, measure, metrics, outcomes, setupIds, setups, summarize, taskIds, tasks, trials,
  type Metric, type Task, type Trial,
} from './lib/teams'
import './team-results.css'

const notes: Record<Metric, string> = {
  seconds: 'The clock includes helper time. The median includes failures and five-minute timeouts.',
  first: 'From launch to the first tool call by any participant.',
  edit: 'Time until the lead changed the target source. The median excludes runs without an edit.',
  reasoning: 'Reported reasoning tokens across the whole team. Providers count tokens differently.',
  tools: 'Tool calls by all participants, including errors.',
  cache: 'Share of input tokens the server reused. Providers count tokens differently.',
  swap: 'System-wide memory written to swap during the attempt. Other apps can contribute.',
}

const labels: Record<string, string> = { lead: 'Lead', explorer: 'Explorer', reviewer: 'Reviewer' }
const shortTask = { incident: 'Incident', booking: 'Booking', kafka: 'Kafka' }
const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })

function value(n: number | null, metric: Metric = 'seconds') {
  if (n === null) return 'None'
  if (metric === 'cache') return number(n) + '%'
  if (metric === 'swap') return number(n) + ' MiB'
  if (metric === 'reasoning' || metric === 'tools') return number(n)
  return number(n) + ' s'
}

function RunDetail({ run, select }: { run: Trial; select: (run: Trial) => void }) {
  const position = (seconds: number) => (100 * seconds) / run.seconds + '%'
  const helpers = run.actors.filter((actor) => actor.role !== 'lead')
  const advice = helpers.filter((actor) => actor.brief > 0)
  const [name, mode] = setups[run.setup]
  const other = counterpart(run)

  return (
    <section className="team-detail" aria-live="polite" aria-label="Selected attempt">
      <div className="team-heading">
        <h3>{tasks[run.task]} · Round {run.round}</h3>
        <strong className={run.status === 'pass' ? 'team-ok' : 'team-miss'}>{outcomes[run.status]}</strong>
      </div>
      <p className="sub">
        {name} · {mode} · {value(run.seconds)} elapsed
        {helpers.length > 0 && <> · {advice.length} of 2 helpers sent notes</>}
      </p>
      <div className="team-axis"><span>0 s</span><span>{value(run.seconds / 2)}</span><span>{value(run.seconds)}</span></div>
      {run.actors.map((actor) => (
        <div className="team-lane" key={actor.role}>
          <div>{labels[actor.role]}<small>{value(actor.end - actor.start)}</small></div>
          <div className="team-track">
            <span className={'team-bar team-' + actor.role}
              style={{ left: position(actor.start), width: position(actor.end - actor.start) }} />
            {actor.first !== null && <i style={{ left: position(actor.first) }} />}
            {actor.role === 'lead' && run.edit !== null && <b style={{ left: position(run.edit) }} />}
          </div>
        </div>
      ))}
      <div className="team-key">
        <span>● First tool per session</span>
        <span>◆ {run.edit === null ? 'No source edit' : 'First source edit at ' + value(run.edit)}</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Session</th><th>First tool</th><th>Tools</th><th>Errors</th><th>Reasoning tokens</th><th>Cache read</th></tr></thead>
          <tbody>
            {run.actors.map((actor) => (
              <tr key={actor.role}>
                <td>{labels[actor.role]}{actor.role !== 'lead' && !actor.brief && (
                  <small className="team-miss">{actor.state === 'done' ? 'No brief' : outcomes[actor.state]}</small>
                )}</td>
                <td>{value(actor.first)}</td><td>{actor.tools}</td><td>{actor.errors}</td>
                <td>{number(actor.reasoning)}</td><td>{number(actor.cache)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="team-foot">
        {run.status !== run.grade && <>Code at the deadline · {outcomes[run.grade]}. </>}
        Total tool calls {measure(run, 'tools')} · Cached input {value(measure(run, 'cache'), 'cache')} · Swap-outs {value(run.swap, 'swap')}
      </p>
      {run.failures.length > 0 && <p className="team-foot team-errors">
        Failed checks · {run.failures.map((test) => test.replace(/^test_/, '').replaceAll('_', ' ')).join(', ')}
      </p>}
      {run.task === 'kafka' && ((run.round === 1 && ['C', 'D'].includes(run.setup)) ||
        (run.round === 2 && ['A', 'B'].includes(run.setup))) && (
        <p className="team-foot team-errors">My everyday server also had Inkling in memory for part of this run. See the Kafka retest below.</p>
      )}
      {other ? (
        <button type="button" className="team-counterpart" onClick={() => select(other)}>
          Compare {setups[other.setup][0]} {other.setup === 'A' || other.setup === 'C' ? 'solo' : 'with helpers'} · {outcomes[other.status]} in {value(other.seconds)}
        </button>
      ) : run.setup === 'E' && <p className="team-foot">Luna ran only with helpers. There is no solo comparison.</p>}
    </section>
  )
}

export function TeamResults() {
  const [task, setTask] = useState<Task | 'all'>('all')
  const [metric, setMetric] = useState<Metric>('seconds')
  const [selected, setSelected] = useState(trials.find((r) => r.setup === 'B') ?? trials[0])
  const groups = setupIds.map((setup) => summarize(setup, task, metric))
  const scale = metric === 'cache' ? 100 : Math.max(1, ...groups.map((g) => g.value ?? 0))
  const visibleTasks = task === 'all' ? taskIds : [task]

  function filter(next: typeof task) {
    setTask(next)
    if (next !== 'all') {
      const subset = trials.filter((r) => r.task === next)
      setSelected(subset.find((r) => r.setup === selected.setup && r.round === selected.round) ?? subset[0])
    }
  }

  return (
    <section className="team-board" aria-label="Solo and team results">
      <div className="team-heading">
        <h2>Solo vs. two helpers</h2>
        <div className="team-controls">
          <label>Task
            <select value={task} onChange={(e) => filter(e.target.value as typeof task)}>
              <option value="all">All tasks</option>
              {taskIds.map((id) => <option key={id} value={id}>{tasks[id]}</option>)}
            </select>
          </label>
          <label>Median
            <select value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>
              {Object.entries(metrics).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p className="sub">{notes[metric]}</p>
      <div className="team-grid team-head" aria-hidden="true">
        <span>Lead</span><span>Passed</span><span>{metrics[metric]}</span>
        <div className="team-cells">{visibleTasks.map((id) => <span key={id}>{shortTask[id]}</span>)}</div>
      </div>
      {groups.map(({ setup, runs, passed, value: amount, samples }) => (
        <div className="team-grid team-row" key={setup}>
          <div><strong>{setups[setup][0]}</strong><small>{setups[setup][1]}</small></div>
          <strong>{passed}/{runs.length}</strong>
          <div className="team-amount">
            <span>{value(amount, metric)}</span>
            {samples < runs.length && <small>{samples} measured</small>}
            <div><i style={{ width: ((amount ?? 0) / scale) * 100 + '%' }} /></div>
          </div>
          <div className="team-cells">
            {visibleTasks.map((id) => (
              <div key={id} role="group" aria-label={tasks[id]}>
                <small aria-hidden="true">{shortTask[id]}</small>
                {runs.filter((r) => r.task === id).map((r) => {
                  const pass = r.status === 'pass'
                  const title = [setups[setup].join(' · '), tasks[id], 'Round ' + r.round, outcomes[r.status], value(r.seconds)].join(', ')
                  return (
                    <button type="button" key={r.slot} className={pass ? 'team-ok' : 'team-miss'}
                      aria-label={title} title={title} aria-pressed={r.slot === selected?.slot} onClick={() => setSelected(r)}>
                      {pass ? '✓' : r.status === 'timeout' ? 'T' : '×'}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="team-help">Select a result to see its timeline. Each task shows rounds 1, 2 and 3 from left to right.</p>
      <div className="team-key"><span className="team-ok">✓ Passed</span><span className="team-miss">× Missed</span><span className="team-miss">T Timed out</span></div>
      {selected && <RunDetail run={selected} select={setSelected} />}
    </section>
  )
}
