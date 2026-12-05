import { generateJson } from './gemini.js'

/*
  AI Code Review (M9): Gemini reads one submission and writes a short review.
  reviewCode({ problem, language, code, verdict, passed, total, evidence }) -> { review, model, seconds }

  What the AI gets:
  - PUBLIC: the full statement (constraints are in the input format), the examples, the code, its verdict
    and the player's outputs on the examples.
  - PRIVATE (evidence, see reviewEvidence.js): the reference solution and, for a Wrong Answer, the
    smallest failing hidden test (input, expected output, player output). The AI uses them to find the
    REAL difference in behaviour, and is told never to quote them.
  The review is shown to the player, so the answer is checked anyway (cleanReview + scrubPrivate):
  code blocks are removed, every field is cut to a sensible length, and any hidden input / output or
  line of the reference that still appears is replaced by "[hidden]".

  Accuracy: the schema starts with "selfCheck", private scratch work where the AI must trace a tiny
  example by hand before it may claim a bug. It is never stored or shown.
*/

const MAX_CODE_IN_PROMPT = 20_000 // characters; longer code is cut (the review is about the idea)
const MAX_IN_PROMPT = 600 // characters of each test input / output
const MAX_ITEMS = 5
const MAX_ITEM_LENGTH = 300
const MAX_TEXT_LENGTH = 800

const VERDICT_TEXT = {
  accepted: 'Accepted (passed every test, including the hidden ones)',
  wrong_answer: 'Wrong Answer (printed a wrong output on at least one test)',
  time_limit_exceeded: 'Time Limit Exceeded (too slow on at least one test, the limit is 2 s per test)',
  runtime_error: 'Runtime Error (crashed on at least one test)',
  compile_error: 'Compile Error (the code does not compile)',
}
const SHORT_VERDICT = {
  accepted: 'correct',
  wrong_answer: 'WRONG',
  time_limit_exceeded: 'too slow',
  runtime_error: 'crashed',
}

const LANGUAGE_NAMES = { javascript: 'JavaScript (Node.js)', python: 'Python 3', cpp: 'C++ (GCC)' }

const text = (description) => ({ type: 'STRING', description })
const list = (description) => ({ type: 'ARRAY', items: { type: 'STRING' }, description })

export const REVIEW_SCHEMA = {
  type: 'OBJECT',
  properties: {
    selfCheck: text(
      'PRIVATE scratch work, never shown to the student. Compare the student\'s logic with the reference: what does the code ' +
        'actually compute, and how does that differ from what the problem asks? Then, for each bug you want to report, make up a ' +
        'tiny input (NOT the hidden test), trace the student\'s code on it step by step, and give its output and the correct answer. ' +
        'Only bugs confirmed here may go in "issues".'
    ),
    summary: text('1-2 sentences: the overall verdict on this code, encouraging and honest'),
    good: list('1-3 things the code does well (correct idea, clear names, handles an edge case...)'),
    issues: list(
      'Why it fails: 1-4 concrete bugs confirmed in selfCheck, each saying what the code does vs what the problem asks; ' +
        'a tiny made-up example is welcome. Empty array if the verdict is Accepted.'
    ),
    timeComplexity: text('Big-O time of THIS code plus a few words why, e.g. "O(n^2): two nested loops over n numbers"'),
    spaceComplexity: text('Big-O extra memory of THIS code plus a few words why'),
    betterApproach: text('A better or more efficient approach in 2-4 plain sentences (the idea only, no code). If the code is already optimal, say so and suggest a cleaner way.'),
    hint: text('One short hint (1 sentence) that nudges toward the better approach without giving it away'),
  },
  required: ['selfCheck', 'summary', 'good', 'issues', 'timeComplexity', 'spaceComplexity', 'betterApproach', 'hint'],
  propertyOrdering: ['selfCheck', 'summary', 'good', 'issues', 'timeComplexity', 'spaceComplexity', 'betterApproach', 'hint'],
}

const cut = (value, max = MAX_IN_PROMPT) => {
  const s = String(value ?? '')
  return s.length > max ? `${s.slice(0, max)}\n... (cut)` : s
}
const block = (value) => (String(value ?? '').trim() === '' ? '(nothing)' : cut(value))

function sampleLines(evidence) {
  if (evidence?.compileError) return ['The code does not compile. Compiler output:', evidence.compileError]
  if (!evidence?.samples) return ['(The student\'s outputs on the examples are not available.)']
  return evidence.samples.flatMap((s, i) => [
    `Example ${i + 1} (${SHORT_VERDICT[s.verdict] ?? s.verdict}): expected output:`,
    block(s.expected),
    'Student\'s output:',
    block(s.output),
    ...(s.stderr?.trim() ? ['Error output:', cut(s.stderr)] : []),
  ])
}

function privateLines(evidence, verdict) {
  const lines = []
  if (evidence?.reference) {
    lines.push(`Reference solution (${evidence.reference.language}, known to be correct):`, cut(evidence.reference.code, MAX_CODE_IN_PROMPT), '')
  }
  if (evidence?.failingTest) {
    const t = evidence.failingTest
    lines.push(
      `Smallest hidden test the student's code fails (${SHORT_VERDICT[t.verdict] ?? t.verdict}):`,
      'Input:', block(t.input),
      'Expected output:', block(t.expected),
      'Student\'s output:', block(t.output),
      ''
    )
  } else if (evidence?.largeOnly) {
    lines.push('Every small hidden test passed: the code only fails on large hidden tests (think about overflow, precision or limits).', '')
  } else if (verdict === 'wrong_answer') {
    lines.push('(The failing hidden test is not available: reason from the code and the reference.)', '')
  }
  return lines
}

export function buildReviewPrompt({ problem, language, code, verdict, passed, total, evidence = null }) {
  const shownCode = code.length > MAX_CODE_IN_PROMPT ? `${code.slice(0, MAX_CODE_IN_PROMPT)}\n... (cut)` : code
  const examples = (problem.examples ?? [])
    .map((e, i) => [`Example ${i + 1}`, 'Input:', cut(e.input), 'Output:', cut(e.output), ...(e.explanation ? [`Explanation: ${e.explanation}`] : [])].join('\n'))
    .join('\n\n')
  const privateContext = privateLines(evidence, verdict)

  return [
    'You are a careful programming teacher reviewing a student\'s submission from a timed coding contest.',
    'Your review must be ACCURATE: a wrong diagnosis is worse than no diagnosis.',
    '',
    'Rules:',
    '- First read the problem statement closely (every word: "at least", "at most", "distinct", strict vs non-strict) and work out what the student\'s code ACTUALLY computes.',
    '- Compare the student\'s logic with the reference solution in the private context and find the real difference in behaviour.',
    '- Self-check: before you claim any bug, confirm it in "selfCheck" with a tiny made-up input traced through the student\'s code by hand, and compare with the correct answer. A bug you cannot confirm must NOT be reported as fact; if you cannot find the cause, say plainly in "issues" that you are not sure and what you would check first.',
    `- ${
      verdict === 'accepted'
        ? 'The code is Accepted, so "issues" must be an empty array.'
        : verdict === 'wrong_answer'
          ? 'The verdict is Wrong Answer: "issues" must name at least one specific reason the output differs (what the code does vs what the problem asks), unless you honestly could not find one.'
          : 'Explain in "issues" what most likely causes this verdict.'
    }`,
    '- Be specific to THIS code: mention its variables, loops and lines when useful. Keep it short.',
    '- NEVER write the full solution or corrected code. No code blocks. At most a tiny expression like "i + 1".',
    '- The hint must nudge, not solve.',
    '- Plain text, no Markdown.',
    '',
    'PRIVACY (the student reads everything except "selfCheck"):',
    '- Never quote, copy or paraphrase the reference solution line by line, and never mention that a reference solution exists.',
    '- Never print the hidden test\'s input, its expected output or the student\'s output on it. You may describe the KIND of case that fails (e.g. "when the best part is longer than k" or "when all numbers are negative").',
    '- Made-up examples in "issues" must be your own tiny inputs, not the hidden test.',
    '',
    '=== PUBLIC: the problem ===',
    `Problem: ${problem.title}${problem.difficulty ? ` (${problem.difficulty})` : ''}`,
    ...(problem.description ?? []),
    `Input format and constraints: ${problem.inputFormat}`,
    `Output format: ${problem.outputFormat}`,
    '',
    examples,
    '',
    '=== PUBLIC: the submission ===',
    `Language: ${LANGUAGE_NAMES[language] ?? language}`,
    `Verdict: ${VERDICT_TEXT[verdict] ?? verdict}. Tests passed: ${passed} of ${total}.`,
    '',
    'Code:',
    shownCode,
    '',
    ...sampleLines(evidence),
    '',
    ...(privateContext.length
      ? ['=== PRIVATE CONTEXT: for your analysis only, never reveal or quote ===', ...privateContext]
      : []),
  ].join('\n')
}

// Code blocks out (the AI was told not to write the solution), lengths capped
function cleanText(value, max = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string') return ''
  const noCode = value.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/\s+\n/g, '\n').trim()
  return noCode.length > max ? `${noCode.slice(0, max - 1)}…` : noCode
}

function cleanList(value) {
  if (!Array.isArray(value)) return []
  return value.map((item) => cleanText(item, MAX_ITEM_LENGTH)).filter(Boolean).slice(0, MAX_ITEMS)
}

export function cleanReview(data, verdict) {
  return {
    summary: cleanText(data.summary, 400),
    good: cleanList(data.good),
    issues: verdict === 'accepted' ? [] : cleanList(data.issues),
    timeComplexity: cleanText(data.timeComplexity, 200),
    spaceComplexity: cleanText(data.spaceComplexity, 200),
    betterApproach: cleanText(data.betterApproach),
    hint: cleanText(data.hint, MAX_ITEM_LENGTH),
  }
}

/*
  Leak guard: the private context must not reach the player even if the AI ignores the rules.
  Secrets: the hidden test's input, expected output and the player's output on it (only when long
  enough to be recognisable: a short answer like "15" cannot be told apart from normal text), and
  every non-trivial line of the reference solution. Whitespace differences are ignored.
*/
const MIN_SECRET_LENGTH = 8
const MIN_REFERENCE_LINE = 25
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function secretPatterns(evidence) {
  const secrets = []
  const t = evidence?.failingTest
  if (t) secrets.push(t.input, t.expected, t.output)
  for (const line of (evidence?.reference?.code ?? '').split('\n')) {
    if (line.trim().length >= MIN_REFERENCE_LINE) secrets.push(line)
  }
  return secrets
    .map((s) => String(s ?? '').trim().split(/\s+/).filter(Boolean))
    .filter((tokens) => tokens.join(' ').length >= MIN_SECRET_LENGTH)
    .map((tokens) => new RegExp(tokens.map(escapeRegex).join('\\s+'), 'g'))
}

export function scrubPrivate(review, evidence) {
  const patterns = secretPatterns(evidence)
  let scrubbed = 0
  const scrub = (value) => patterns.reduce((s, re) => s.replace(re, () => ((scrubbed += 1), '[hidden]')), value)
  const result = {
    ...review,
    summary: scrub(review.summary),
    good: review.good.map(scrub),
    issues: review.issues.map(scrub),
    timeComplexity: scrub(review.timeComplexity),
    spaceComplexity: scrub(review.spaceComplexity),
    betterApproach: scrub(review.betterApproach),
    hint: scrub(review.hint),
  }
  return { review: result, scrubbed }
}

/*
  One review = one Gemini request. Reviews ask for the main model with more thinking (tracing code by
  hand needs it) and wait once for it when it is only briefly busy; generateJson still moves on to the
  fallback (lite) models when the main one is out of quota. quick = written by a fallback model.
*/
export async function reviewCode(input) {
  const { data, model, seconds, fallback } = await generateJson(buildReviewPrompt(input), REVIEW_SCHEMA, {
    thinking: 'high',
    waitForMainMs: 8000,
  })
  const { review, scrubbed } = scrubPrivate(cleanReview(data, input.verdict), input.evidence)
  if (scrubbed) console.warn(`[review] removed ${scrubbed} piece(s) of private context from the AI's answer`)
  return { review, model, seconds, quick: fallback || /lite/i.test(model), selfCheck: typeof data.selfCheck === 'string' ? data.selfCheck : '' }
}
