import { tasks, median, readTrials, summarize } from './data.js'

const names = { ink: 'Inkling', qwen: 'Qwen4', pi: 'pi', opencode: 'OpenCode' }
const byId = id => document.getElementById(id)
const title = text => text[0].toUpperCase() + text.slice(1)
const format = number => number.toLocaleString('en-US')

function appendRow(body, model, harness, values) {
  const row = body.insertRow()
  const label = row.insertCell()
  label.textContent = names[model] + ' · ' + names[harness]
  label.className = harness === 'pi' ? 'label pi' : 'label oc'
  for (const value of values) row.insertCell().textContent = value
  return row
}

function render(trials) {
  const charts = []
  for (const model of ['ink', 'qwen']) {
    const group = trials.filter(t => t.model === model)
    const section = document.createElement('section')
    const heading = document.createElement('h3')
    heading.textContent = names[model]
    section.append(heading)
    document.querySelector('.grid').append(section)
    for (const harness of ['pi', 'opencode']) {
      const { rows, sum, times, seconds, faster } = summarize(group, harness)
      appendRow(byId('summary'), model, harness, [
        rows.filter(t => t.passed === 'True').length + '/14', sum('hidden') + '/' + sum('hidden_total'),
        Math.floor(seconds / 60) + 'm ' + String(seconds % 60).padStart(2, '0') + 's', times.join(', '), faster + '/14',
      ])
      appendRow(byId('tokens'), model, harness, [
        median(rows.map(t => t.first_prompt)), ...['turns', 'tools', 'output', 'reasoning', 'aux_output'].map(sum),
      ].map(format))
    }
    for (const task of tasks) {
      const pair = document.createElement('div')
      pair.className = 'pair'
      const label = document.createElement('strong')
      label.textContent = title(task)
      pair.append(label)
      section.append(pair)
      for (const harness of ['pi', 'opencode']) {
        const seconds = median(group.filter(t => t.task === task && t.harness === harness).map(t => t.seconds))
        const bar = document.createElement('div')
        bar.className = harness === 'pi' ? 'bar pi' : 'bar oc'
        bar.innerHTML = '<span></span><div><i></i></div><b></b>'
        bar.querySelector('span').textContent = names[harness]
        bar.querySelector('b').textContent = seconds + 's'
        pair.append(bar)
        charts.push({ line: bar.querySelector('i'), seconds })
      }
    }
  }
  const max = Math.max(...charts.map(c => c.seconds))
  for (const chart of charts) chart.line.style.width = (100 * chart.seconds / max) + '%'

  const sorted = trials.toSorted((a, b) => a.model.localeCompare(b.model) ||
    tasks.indexOf(a.task) - tasks.indexOf(b.task) || a.rep - b.rep || b.harness.localeCompare(a.harness))
  function filter() {
    const body = byId('body')
    body.replaceChildren()
    for (const t of sorted) {
      if (['model', 'harness', 'task'].some(key => byId(key).value && byId(key).value.toLowerCase() !== t[key])) continue
      if (byId('misses').checked && t.passed === 'True') continue
      const row = appendRow(body, t.model, t.harness, [
        title(t.task), t.rep, t.seconds, t.hidden + '/' + t.hidden_total, t.tools, format(t.output), format(t.reasoning),
      ])
      if (t.passed === 'False') row.cells[4].className = 'miss'
    }
    byId('count').textContent = body.rows.length + (body.rows.length === 1 ? ' attempt' : ' attempts')
  }
  byId('filters').addEventListener('change', filter)
  filter()
}

try {
  const response = await fetch('./trials.csv')
  if (!response.ok) throw new Error('Trial download failed')
  render(readTrials(await response.text()))
  byId('status').remove()
} catch (error) {
  byId('status').textContent = 'Could not display the trials. Reload the page or use the CSV downloads below.'
  console.error(error)
}
