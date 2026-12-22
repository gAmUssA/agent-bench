import { completeSuites, readTrials, selectTrials, tasks } from './data.js'

const byId = id => document.getElementById(id)
const title = task => task[0].toUpperCase() + task.slice(1)

function addRow(body, cells, missed) {
  const row = body.insertRow()
  if (missed) row.className = 'miss'
  for (const value of cells) row.insertCell().textContent = value
  return row
}

function render(trials) {
  const suites = completeSuites(trials)
  const max = Math.max(...suites.map(s => s.seconds))
  const csv = ['model,hidden,seconds,solved,ledger,shop,planner,monorepo,tools']
  for (const s of suites) {
    const row = addRow(byId('suites'), [
      s.model, s.hidden + '/24', '', s.solved + '/4', ...s.times, s.tools,
    ], s.solved !== 4)
    const bar = document.createElement('div')
    bar.className = 'bar'
    const fill = document.createElement('i')
    fill.style.width = (100 * s.seconds / max) + '%'
    bar.append(fill, s.seconds)
    row.cells[2].append(bar)
    csv.push([s.model, s.hidden, s.seconds, s.solved, ...s.times, s.tools].join(','))
  }
  byId('totals').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv.join('\n') + '\n')
  byId('totals').hidden = false
  const models = [...new Set(trials.map(t => t.model))].sort()
  for (const model of models) byId('model').add(new Option(model))
  for (const task of tasks) byId('task').add(new Option(title(task), task))

  function filter() {
    const rows = selectTrials(trials, byId('model').value, byId('task').value, byId('miss').checked)
    const body = byId('trials')
    body.replaceChildren()
    for (const t of rows) {
      addRow(body, [
        t.model, title(t.task), t.hidden + '/' + t.hidden_total, t.seconds,
        t.visible + '/' + t.visible_total, t.turns, t.tools, t.failed_calls, t.output.toLocaleString('en-US'),
      ], t.solved === 'False')
    }
    byId('count').textContent = rows.length + (rows.length === 1 ? ' trial' : ' trials')
  }
  byId('filters').addEventListener('change', filter)
  filter()
}

try {
  const response = await fetch('./trials.csv')
  if (!response.ok) throw new Error('Trial download failed with HTTP ' + response.status)
  render(readTrials(await response.text()))
  byId('status').remove()
} catch (error) {
  byId('status').textContent = 'Could not display the trials. Reload the page or use the CSV links above.'
  console.error(error)
}
