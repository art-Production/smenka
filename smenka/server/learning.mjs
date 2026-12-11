import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import pg from 'pg'
import { businessTasks } from '../shift-learning.js'

const exec = promisify(execFile)
const programs = {
  biu: { code: '09.03.03', file: 'ОПОП гр.БИУ-26.docx' },
  beg: { code: '38.03.02', file: 'ОПОП гр.БЭГ2.0-26.docx' },
}
const taskById = new Map(businessTasks.map(task => [task.id, task]))
const businessSubjects = /бизнес.анализ|статистик|работ.*данн|управлен.*процесс|управленческ.*решен|делов.*коммуникац|качеств.*бизнес/i
const planDirectory = fileURLToPath(new URL('../../уч. планы УВШЭУ для демо/', import.meta.url))
const extractor = fileURLToPath(new URL('./plan-rows.py', import.meta.url))
const gigaScript = fileURLToPath(new URL('./gigachat.py', import.meta.url))

async function suggestWithPython(tasks, batches) {
  const processRun = exec(process.env.SMENKA_PYTHON || 'python', ['-X', 'utf8', gigaScript], {
    timeout: (batches.length * 2 + 1) * 90_000,
  })
  processRun.child.stdin.on('error', () => {})
  processRun.child.stdin.end(JSON.stringify({ tasks, batches }), 'utf8')
  let stdout
  try {
    ({ stdout } = await processRun)
  } catch (error) {
    throw new Error(error.stderr?.trim() || (error.killed
      ? 'Python GigaChat request timed out.'
      : 'Could not run the Python GigaChat client. Check SMENKA_PYTHON.'))
  }
  const result = JSON.parse(stdout)
  if (!Array.isArray(result) || result.length !== batches.length || !result.every(Array.isArray)) {
    throw new Error('Invalid batch response from the Python GigaChat client.')
  }
  return result
}

export function connect() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL for the Smenka PostgreSQL database.')
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 })
}

export async function initialize(db) {
  await db.query(await readFile(new URL('./learning.sql', import.meta.url), 'utf8'))
}

export async function importPlans(db, directory = planDirectory) {
  const plans = await Promise.all(Object.entries(programs).map(async ([program, { code, file }]) => {
    const path = resolve(directory, file)
    const { stdout } = await exec(process.env.SMENKA_PYTHON || 'python', [extractor, path, code], {
      env: { ...process.env, PYTHONIOENCODING: 'utf8' },
    })
    const rows = JSON.parse(stdout)
    const id = program + '-' + createHash('sha256').update(await readFile(path)).update(stdout).digest('hex')
    return { program, file, rows, id }
  }))
  const client = await db.connect()
  try {
    await client.query('BEGIN')
    await client.query("SELECT pg_advisory_xact_lock(hashtext('smenka-plan-import'))")
    for (const { program, file, rows, id } of plans) {
      await client.query('UPDATE smenka_plan_versions SET active=false WHERE program=$1 AND id<>$2 AND active', [program, id])
      await client.query(
        'INSERT INTO smenka_plan_versions(id, program, filename) VALUES ($1,$2,$3) ON CONFLICT(id) DO UPDATE SET active=true',
        [id, program, file],
      )
      await client.query(
        `INSERT INTO smenka_plan_rows(plan_id, row_number, discipline, source_text)
         SELECT $1, (item->>'row')::integer, item->>'discipline', item->>'text'
           FROM jsonb_array_elements($2::jsonb) AS rows(item)
         ON CONFLICT DO NOTHING`, [id, JSON.stringify(rows)],
      )
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
  return plans.map(({ program, file, rows }) => ({ program, file, rows: rows.length }))
}

export function validSuggestions(suggestions, rows) {
  const rowByNumber = new Map(rows.map(row => [row.row_number, row]))
  const result = []
  for (const suggestion of suggestions) {
    const task = taskById.get(suggestion?.taskId)
    const row = rowByNumber.get(suggestion?.rowNumber)
    const quote = typeof suggestion?.quote === 'string' ? suggestion.quote.trim() : ''
    const explanation = typeof suggestion?.explanation === 'string' ? suggestion.explanation.trim() : ''
    if (!task || !row || quote.length < 20 || !row.source_text.includes(quote) || !explanation || explanation.length > 2000) continue
    result.push({ task, row, quote, explanation })
  }
  return result
}

export async function generate(db, suggest = suggestWithPython) {
  const { rows } = await db.query(
    `SELECT p.program, r.* FROM smenka_plan_rows r
     JOIN smenka_plan_versions p ON p.id=r.plan_id
     WHERE p.active ORDER BY p.program,r.row_number`,
  )
  if (new Set(rows.map(row => row.program)).size !== 2) throw new Error('Import both plans before generating links.')
  const batches = []
  for (const program of Object.keys(programs)) {
    let batch = []
    let length = 0
    for (const row of rows.filter(row => row.program === program)) {
      const size = row.source_text.length + row.discipline.length + 80
      if (batch.length && length + size > 15_000) {
        batches.push(batch)
        batch = []
        length = 0
      }
      batch.push(row)
      length += size
    }
    if (batch.length) batches.push(batch)
  }
  const candidatesByBatch = batches.map(batch => batch.filter(row => businessSubjects.test(row.discipline)))
    .filter(batch => batch.length)
  if (new Set(candidatesByBatch.flat().map(row => row.program)).size !== 2) {
    throw new Error('No matching discipline rows in one or both plans.')
  }
  const suggestionsByBatch = await suggest(
    businessTasks.map(({ id, title, skill }) => ({ id, title, skill })),
    candidatesByBatch.map(batch => batch.map(({ row_number, discipline, source_text }) => ({ row_number, discipline, source_text }))),
  )
  let inserted = 0
  let discarded = 0
  for (const [index, candidates] of candidatesByBatch.entries()) {
    const suggestions = suggestionsByBatch[index]
    const accepted = validSuggestions(suggestions, candidates)
    discarded += suggestions.length - accepted.length
    for (const { task, row, quote, explanation } of accepted) {
      const result = await db.query(
        `INSERT INTO smenka_learning_links(task_id,skill_id,plan_id,row_number,quote,explanation)
         SELECT $1,$2,p.id,$4,$5,$6 FROM smenka_plan_versions p WHERE p.id=$3 AND p.active
         ON CONFLICT DO NOTHING`, [task.id, task.skillId, row.plan_id, row.row_number, quote, explanation],
      )
      inserted += result.rowCount
    }
  }
  return { batches: candidatesByBatch.length, inserted, discarded }
}

export async function learningLinks(db, status) {
  const { rows } = await db.query(
    `SELECT l.id, l.task_id AS "taskId", l.skill_id AS "skillId", l.quote, l.explanation, l.status,
            p.program, p.filename, r.discipline, r.row_number AS "rowNumber"
       FROM smenka_learning_links l
       JOIN smenka_plan_versions p ON p.id=l.plan_id AND p.active
       JOIN smenka_plan_rows r ON r.plan_id=l.plan_id AND r.row_number=l.row_number
      WHERE l.status=$1 ORDER BY l.task_id,p.program,r.row_number`, [status],
  )
  return rows
}

export async function review(db, id, status) {
  if (!/^[1-9]\d{0,17}$/.test(id ?? '') || !['approved', 'rejected'].includes(status)) throw new Error('Provide a link ID and approved or rejected.')
  const { rowCount } = await db.query(
    `UPDATE smenka_learning_links l SET status=$2, reviewed_at=now()
      FROM smenka_plan_versions p WHERE l.id=$1 AND p.id=l.plan_id AND p.active`, [id, status],
  )
  if (!rowCount) throw new Error('Link not found in an active plan.')
}

const plain = value => String(value).replace(/[\\`*_{}\[\]<>#]/g, '\\$&').replace(/\r?\n/g, ' ')
const noteName = value => value.replace(/[\\/:*?"<>|\[\]#^\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100).trimEnd()

export async function exportObsidian(db, directory) {
  const links = await learningLinks(db, 'approved')
  if (!links.length) throw new Error('No approved links for the active plans.')
  const parent = resolve(directory)
  await mkdir(parent, { recursive: true })
  const vault = await mkdtemp(join(parent, 'Сменка-Бизнес-аналитик-'))
  const tasks = businessTasks.filter(task => links.some(link => link.taskId === task.id))
  const plans = [...new Set(links.map(link => link.program))]
  const programNotes = Object.fromEntries(plans.map(program => [program, `ОПОП ${programs[program].code}`]))
  const taskNotes = new Map(tasks.map(task => [task.id, noteName(task.title)]))
  const skillNotes = new Map(tasks.map(task => [task.skillId, noteName(task.skill[0].toUpperCase() + task.skill.slice(1))]))
  const disciplineNames = links.map(link => noteName(`${link.discipline} — ${programs[link.program].code}`))
  const disciplineNotes = new Map(links.map((link, index) => {
    const name = disciplineNames[index]
    return [link.id, disciplineNames.indexOf(name) === disciplineNames.lastIndexOf(name) ? name : `${name} (связь ${link.id})`]
  }))
  const notes = new Map([['Смена бизнес-аналитика', '# Смена бизнес-аналитика\n\n' + tasks.map(task => `- [[${taskNotes.get(task.id)}]]`).join('\n')]])
  for (const task of tasks) {
    const related = links.filter(link => link.taskId === task.id)
    notes.set(taskNotes.get(task.id), `# ${task.title}\n\nНавык — [[${skillNotes.get(task.skillId)}|${task.skill}]].`)
    notes.set(skillNotes.get(task.skillId), `# ${task.skill}\n\n` + related.map(link => `- [[${disciplineNotes.get(link.id)}]]`).join('\n'))
  }
  for (const link of links) {
    notes.set(disciplineNotes.get(link.id), `# ${plain(link.discipline)}\n\nИсточник — [[${programNotes[link.program]}]], строка ${link.rowNumber} в таблицах документа.\n\n> ${plain(link.quote)}\n\n${plain(link.explanation)}`)
  }
  for (const program of plans) {
    notes.set(programNotes[program], `# ОПОП ${programs[program].code}\n\nФайл — ${plain(basename(programs[program].file))}.\n`)
  }
  await Promise.all([...notes].map(([name, body]) => writeFile(join(vault, name + '.md'), body + '\n', { flag: 'wx' })))
  return { vault, links: links.length }
}
