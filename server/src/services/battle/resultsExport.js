import ExcelJS from 'exceljs'

/*
  M11: a battle's results as a CSV or Excel (.xlsx) file for the host.
  Both formats use the same rows (resultRows), so they always contain the same data.
*/

const VERDICT_LABELS = {
  accepted: 'Accepted',
  wrong_answer: 'Wrong Answer',
  time_limit_exceeded: 'Time Limit Exceeded',
  runtime_error: 'Runtime Error',
  compile_error: 'Compilation Error',
}
const LANGUAGE_LABELS = { javascript: 'JavaScript', python: 'Python', cpp: 'C++' }
const END_REASONS = { time_up: 'Time ran out', host_ended: 'Ended early by the host', all_finished: 'Every player finished' }

export const RESULT_COLUMNS = [
  { key: 'rank', header: 'Rank', width: 7 },
  { key: 'name', header: 'Player', width: 26 },
  { key: 'passed', header: 'Tests passed', width: 13 },
  { key: 'total', header: 'Total tests', width: 12 },
  { key: 'score', header: 'Score (%)', width: 11 },
  { key: 'verdict', header: 'Best verdict', width: 22 },
  { key: 'language', header: 'Language', width: 12 },
  { key: 'timeTaken', header: 'Time taken (mm:ss)', width: 19 },
  { key: 'attempts', header: 'Attempts used', width: 14 },
  { key: 'ratingBefore', header: 'Rating before', width: 14 },
  { key: 'ratingAfter', header: 'Rating after', width: 13 },
  { key: 'ratingChange', header: 'Rating change', width: 14 },
]

// 754000 ms -> "12:34" (hours are added as minutes: "75:10")
function formatTime(ms) {
  if (ms === null || ms === undefined) return ''
  const seconds = Math.floor(ms / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

/*
  One row per player, in rank order.
  leaderboard: toPublicBattle(battle).leaderboard. languages: userId -> language of the best submission.
*/
export function resultRows(leaderboard, languages) {
  return leaderboard.map((p) => ({
    rank: p.rank,
    name: p.name,
    passed: p.passed,
    total: p.total,
    score: p.total ? Math.round((p.passed / p.total) * 1000) / 10 : 0,
    verdict: VERDICT_LABELS[p.bestVerdict] ?? 'No submission',
    language: LANGUAGE_LABELS[languages.get(p.userId)] ?? '',
    timeTaken: formatTime(p.timeTakenMs),
    attempts: p.attempts,
    ratingBefore: p.ratingBefore,
    ratingAfter: p.ratingAfter,
    ratingChange: p.ratingChange,
  }))
}

/*
  One CSV cell. Text that starts with = + - @ (or a tab / carriage return) gets a leading
  apostrophe: otherwise Excel would run a player name such as "=HYPERLINK(...)" as a formula
  ("CSV injection"). Numbers are left alone, so a rating change of -8 stays a number.
*/
function csvCell(value) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`
  return text
}

export function toCsv(rows) {
  const lines = [RESULT_COLUMNS.map((c) => csvCell(c.header)).join(',')]
  for (const row of rows) lines.push(RESULT_COLUMNS.map((c) => csvCell(row[c.key])).join(','))
  // The byte order mark makes Excel read the file as UTF-8 (names with accents stay correct)
  return '﻿' + lines.join('\r\n') + '\r\n'
}

/*
  An Excel workbook with two sheets: "Results" (the table) and "Battle" (room, problem, dates).
  ExcelJS saves text as text, never as a formula, so player names are safe here.
  battle: the Battle document. room: the Room (for its settings). Returns a Buffer.
*/
export async function toXlsx(rows, battle, room) {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'CodeArena'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet('Results', { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.columns = RESULT_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }))
  sheet.getRow(1).font = { bold: true }
  sheet.addRows(rows)

  const info = workbook.addWorksheet('Battle')
  info.columns = [
    { header: 'Battle', key: 'field', width: 18 },
    { header: '', key: 'value', width: 44 },
  ]
  info.getRow(1).font = { bold: true }
  info.addRows([
    { field: 'Room code', value: battle.code },
    { field: 'Problem', value: battle.problem.title },
    { field: 'Topic', value: room.settings.topic },
    { field: 'Difficulty', value: room.settings.difficulty },
    { field: 'Status', value: battle.status === 'ended' ? 'Ended' : 'Still running (current standings)' },
    { field: 'Started', value: battle.startedAt },
    { field: 'Ended', value: battle.endedAt ?? '' },
    { field: 'End reason', value: END_REASONS[battle.endReason] ?? '' },
    { field: 'Players', value: rows.length },
    { field: 'Total tests', value: battle.totalTests },
    { field: 'Submit attempts', value: battle.maxAttempts },
  ])
  info.getColumn('field').font = { bold: true }
  for (const r of [7, 8]) info.getCell(`B${r}`).numFmt = 'yyyy-mm-dd hh:mm'

  return Buffer.from(await workbook.xlsx.writeBuffer())
}
