import { useState } from 'react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { Link } from './Link'
import { ARCHIVE, CURRENT, EARLIER, HOSTED, LOCAL, MACHINES, RECS, TASKS, type Bar, type TaskId } from './lib/data'
import { hrefFor } from './lib/routes'

const n = (v: number) => v.toLocaleString('en-US')

function Hero() {
  return (
    <section className="hero">
      <div className="blob b1" aria-hidden="true" />
      <div className="blob b2" aria-hidden="true" />
      <div className="wrap hero-inner">
        <h1>Coding agents, graded on real tasks</h1>
        <h2>TLDR · Local coding quality</h2>
        <p className="lead">
          I’d run <strong><Link href={hrefFor('omlx-0-8-9')}>Inkling 2 Mini with DSpark</Link> on oMLX 0.8.9</strong>.
          With either OpenCode or pi it passed all 84 hidden checks across 14 Python coding trials per harness.
          For <Link href={hrefFor('inkling-opencode')}>OpenCode on Kafka Consumer</Link>, set reasoning effort to medium.
          Inkling solved 3/3 attempts there after 0/3 at the default.
        </p>
        <p>
          On <Link href={hrefFor('omlx-0-8-10-dev1')}>oMLX 0.8.10.dev1</Link>, Inkling and Muse Glimmer 1.5 both
          solved all seven OpenCode tasks. Across three rounds on the hardest fixes, each passed 9/9 attempts.
          Inkling had the lower median time on all three.
        </p>
        <div className="btn-row">
          <GlassButton size="lg" asChild>
            <Link href={hrefFor('mistral-5')}>See Mistral 5 demos</Link>
          </GlassButton>
          <GlassButton material="tinted" className="bg-blue-600 text-white" size="lg" onClick={() => document.getElementById('recommendations')?.scrollIntoView({ behavior: 'smooth' })}>
            What to run
          </GlassButton>
          <GlassButton size="lg" asChild>
            <a href="https://github.com/gAmUssA/agent-bench" target="_blank" rel="noreferrer">
              View on GitHub
            </a>
          </GlassButton>
        </div>
        <aside className="notice">
          <strong>Your mileage may vary.</strong> Everything here ran on one Mac Studio (M5 Max, 64 GB) in December 2026. The original suite used three local runs and one hosted run per task. Other chips, software versions or tasks will give different results, and run-to-run spread is large, so treat small gaps as ties. If you think a result is wrong,{' '}
          <a href="https://github.com/gAmUssA/agent-bench/issues/new?template=result-looks-wrong.yml" target="_blank" rel="noreferrer">open an issue</a>.
        </aside>
      </div>
    </section>
  )
}

function Chart() {
  const [task, setTask] = useState<TaskId>('weather')
  const all = [...LOCAL, ...HOSTED].map((b) => b.seconds[task] ?? 0)
  const max = Math.max(...all)
  const row = (b: Bar, tone: 'local' | 'hosted') => {
    const v = b.seconds[task]
    const capped = b.capped?.includes(task)
    return (
      <li key={b.name + (b.note ?? '')}>
        <div className="name">
          {b.name}
          {b.note && <small>{b.note}</small>}
        </div>
        <div className="track">
          {v === null ? (
            <span className="fail">did not build</span>
          ) : (
            <>
              <div className={`bar ${tone}`} style={{ width: `${Math.max((v / max) * 100, 0.5)}%` }} />
              <span className="val">
                {n(v)} s{capped ? '*' : ''}
              </span>
            </>
          )}
        </div>
      </li>
    )
  }
  return (
    <section className="wrap" id="chart"><div className="panel">
      <div className="panel-head">
        <div>
          <h2>Time to a working app</h2>
          <p className="sub">Seconds from start until the app builds, opens and passes the check. Shorter is faster.</p>
        </div>
        <div className="ctl">
        <GlassTabs<TaskId> aria-label="Task" size="lg" value={task} onValueChange={setTask} options={TASKS.map((t) => ({ value: t.id, label: t.label }))} />
        </div>
      </div>
      <p className="group"><i /> Local, median of 3 runs</p>
      <ul className="bars" aria-label="Local setups">{LOCAL.map((b) => row(b, 'local'))}</ul>
      <p className="group alt"><i /> Hosted on Radius, 1 run</p>
      <ul className="bars" aria-label="Hosted models">{HOSTED.map((b) => row(b, 'hosted'))}</ul>
      <p className="note">
        Local bars are the median of the counted runs and hosted bars a single run, so compare within a group before comparing across them. The Benford tasks leave out one run. Hosted times include network and provider queueing.
        Bars start at zero. * stopped at the 2,700 s round limit: the app passed the check, but the agent never finished.
      </p>
      </div>
    </section>
  )
}

function Tables() {
  const hidden: Record<string, string> = { 'Qwen4-35B-A3B': 'Shop 4/6 in December 12 results' }
  const head = (last: string) => (
    <thead>
      <tr>
        <th>Setup</th>
        {TASKS.map((t) => (
          <th key={t.id}>{t.label}</th>
        ))}
        <th>{last}</th>
      </tr>
    </thead>
  )
  const cells = (b: Bar) => TASKS.map((t) => <td key={t.id}>{b.seconds[t.id] === null ? 'failed' : n(b.seconds[t.id]!) + (b.capped?.includes(t.id) ? '*' : '')}</td>)
  return (
    <section className="wrap"><div className="panel">
      <h2>Local models on a 64 GB Mac · December 12</h2>
      <p className="sub">
        <Link href={hrefFor('omlx-0-8-7')}>December 21 update with oMLX 0.8.7</Link>. The table below shows earlier results, in median seconds per app over the counted runs. Every run and the screenshots are on <Link href={hrefFor('local-engines-suite')}>the local page</Link>.
      </p>
      <div className="table-scroll">
        <table>
          {head('Hidden tests')}
          <tbody>
            {LOCAL.map((b) => (
              <tr key={b.name + b.note}>
                <td>{b.name}, {b.note}</td>
                {cells(b)}
                <td>{hidden[b.name] ?? 'all passed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt">Hosted models on Radius</h2>
      <p className="sub">
        Seconds to a passing app, one run each, and the list-price cost of the four builds. Times include network and provider queueing. Detail and screenshots are on{' '}
        <Link href={hrefFor('hosted-models-radius')}>the hosted page</Link>.
      </p>
      <div className="table-scroll">
        <table>
          {head('Cost, 4 builds')}
          <tbody>
            {HOSTED.map((b) => (
              <tr key={b.name}>
                <td>{b.name}{b.note ? ` (${b.note})` : ''}</td>
                {cells(b)}
                <td>{b.cost ?? 'free'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">* stopped at the 2,700 s round limit; the app passed the check but the agent never finished.</p>
      </div>
    </section>
  )
}

function Machine() {
  const rows: [string, string][] = [
    ['Computer', 'Mac Studio (Mac17,14)'],
    ['Chip', 'Apple M5 Max · 18 CPU cores (6 Super + 12 Performance) · 40 GPU cores'],
    ['Memory', '64 GB unified'],
    ['OS', 'macOS 27.0.1'],
    ['Harness', 'pi 1.11.0 and OpenCode 2.6.7 on oMLX 0.8.9. The earlier pi versus OpenCode comparison used OpenCode 2.6.6.'],
    ['Memory pressure', 'On oMLX 0.8.9, the Mac recorded zero swap-outs during the Inkling DSpark comparison and 17,304 MiB during Qwen4 with DFlash2. These counts include background apps.'],
  ]
  return (
    <section className="wrap"><div className="panel">
      <h2>Test machine</h2>
      <dl className="spec">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      </div>
    </section>
  )
}

function Card({ slug, title, sub, badge }: { slug: string; title: string; sub: string; badge?: string }) {
  return (
    <li>
      <Link href={hrefFor(slug)} className="card-link">
        {badge && <span className="badge">{badge}</span>}
        <strong>{title}</strong>
        <span>{sub}</span>
      </Link>
    </li>
  )
}

function ArchiveBanner() {
  return (
    <svg className="banner" viewBox="0 0 880 210" role="img" aria-label="Five Apple Silicon machines recorded between August and November 2026: M1 Max 64 GB, M2 Pro 32 GB, M3 Pro 36 GB, M5 Max 36 GB, M5 Max 64 GB">
      <defs>
        <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="14" className="svg-hatch" strokeWidth="1.2" />
        </pattern>
      </defs>
      <rect width="880" height="210" className="svg-bg" />
      <rect width="880" height="210" fill="url(#hatch)" opacity="0.55" />
      <text x="30" y="38" className="svg-t3">ARCHIVE · RECORDED AUGUST TO NOVEMBER 2026</text>
      <line x1="30" y1="128" x2="850" y2="128" className="svg-line" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
      {MACHINES.map((m, i) => (
        <g key={i} transform={`translate(${30 + i * 166} 0)`}>
          <rect x="0" y="76" width="148" height="104" rx="12" className="svg-chip" strokeWidth="1.2" />
          <text x="16" y="104" className="svg-t3">{m.chip.toUpperCase()}</text>
          <text x="16" y="138" className="svg-t1" style={{ fontSize: 24 }}>{m.mem}</text>
          <text x="16" y="162" className="svg-t2">{m.when}</text>
        </g>
      ))}
    </svg>
  )
}

export function Home() {
  return (
    <>
      <Hero />
      <section className="wrap cards-block">
        <h2 className="group-h" id="results">Current results</h2>
        <ul className="cards current">{CURRENT.map((c) => <Card key={c.slug} {...c} badge="Current" />)}</ul>
      </section>
      <section className="wrap" id="recommendations"><div className="panel">
        <h2>What to run</h2>
        <ul className="recs">{RECS.map((r) => <li key={r}>{r}</li>)}</ul>
        <p className="note">
          In the earlier <Link href={hrefFor('pi-vs-opencode')}>harness comparison</Link>, Inkling scored 84/84 with both pi and OpenCode.
          In a separate run, <Link href={hrefFor('mistral-5')}>Mistral 5 Nano</Link> matched that score, but Inkling
          finished the four tasks 1m 57s sooner at the median.
        </p>
      </div>
      </section>
      <Chart />
      <Tables />
      <Machine />
      <section className="wrap cards-block">
        <h2 className="group-h">Earlier comparisons</h2>
        <p className="group-note">Still accurate for what they measured, but the current pages cover the same ground with more runs.</p>
        <ul className="cards">{EARLIER.map((c) => <Card key={c.slug} {...c} />)}</ul>
      </section>
      <section className="wrap">
        <div className="archive" id="archive">
          <ArchiveBanner />
          <div className="body">
            <h2>Archive</h2>
            <p className="group-note">One-shot and early agent runs from August to November 2026, on the Macs I had then. They are kept for the record and are not updated.</p>
            <ul className="cards">{ARCHIVE.map((c) => <Card key={c.slug} {...c} />)}</ul>
          </div>
        </div>
      </section>
    </>
  )
}
