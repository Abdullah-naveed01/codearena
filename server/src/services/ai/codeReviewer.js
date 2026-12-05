import { generateJson } from './gemini.js'

/*
  AI Code Review (M9): Gemini reads one submission and writes a short review.
  reviewCode({ problem, language, code, verdict, passed, total }) -> { review, model, seconds }

  What the AI gets: the public statement, the visible examples, the code and its verdict.
  Never the hidden tests or the reference solution: the review is shown to the player, so nothing in
  it may give the hidden tests away.
  The AI is told not to write the solution. The answer is cleaned anyway (cleanReview): code blocks are
  removed and every field is cut to a sensible length.
*/

const MAX_CODE_IN_PROMPT = 20_000 // characters; longer code is cut (the review is about the idea)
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

const LANGUAGE_NAMES = { javascript: 'JavaScript (Node.js)', python: 'Python 3', cpp: 'C++ (GCC)' }

const text = (description) => ({ type: 'STRING', description })
const list = (description) => ({ type: 'ARRAY', items: { type: 'STRING' }, description })

export const REVIEW_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: text('1-2 sentences: the overall verdict on this code, encouraging and honest'),
    good: list('1-3 things the code does well (correct idea, clear names, handles an edge case...)'),
    issues: list('Why it fails: 1-4 concrete bugs or wrong ideas. Empty array if the verdict is Accepted.'),
    timeComplexity: text('Big-O time of THIS code plus a few words why, e.g. "O(n^2): two nested loops over n numbers"'),
    spaceComplexity: text('Big-O extra memory of THIS code plus a few words why'),
    betterApproach: text('A better or more efficient approach in 2-4 plain sentences (the idea only, no code). If the code is already optimal, say so and suggest a cleaner way.'),
    hint: text('One short hint (1 sentence) that nudges toward the better approach without giving it away'),
  },
  required: ['summary', 'good', 'issues', 'timeComplexity', 'spaceComplexity', 'betterApproach', 'hint'],
  propertyOrdering: ['summary', 'good', 'issues', 'timeComplexity', 'spaceComplexity', 'betterApproach', 'hint'],
}

export function buildReviewPrompt({ problem, language, code, verdict, passed, total }) {
  const shownCode = code.length > MAX_CODE_IN_PROMPT ? `${code.slice(0, MAX_CODE_IN_PROMPT)}\n... (cut)` : code
  const examples = (problem.examples ?? [])
    .map((e, i) => `Example ${i + 1}\nInput:\n${e.input}\nOutput:\n${e.output}`)
    .join('\n\n')
  return [
    'You are a friendly programming teacher reviewing a student\'s submission from a timed coding contest.',
    '',
    'Rules:',
    '- Be specific to THIS code: mention its variables, loops and lines when useful. Keep it short.',
    '- NEVER write the full solution or corrected code. No code blocks. At most a tiny expression like "i + 1".',
    '- The hint must nudge, not solve.',
    `- ${verdict === 'accepted' ? 'The code is Accepted, so "issues" must be an empty array.' : 'Explain what is most likely wrong in "issues" (the failing test is secret, so reason from the code).'}`,
    '- Plain text, no Markdown.',
    '',
    `Problem: ${problem.title}`,
    ...(problem.description ?? []),
    `Input format: ${problem.inputFormat}`,
    `Output format: ${problem.outputFormat}`,
    '',
    examples,
    '',
    `Language: ${LANGUAGE_NAMES[language] ?? language}`,
    `Verdict: ${VERDICT_TEXT[verdict] ?? verdict}. Tests passed: ${passed} of ${total}.`,
    '',
    'Code:',
    shownCode,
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

// One Gemini request (generateJson moves on to the fallback models by itself when one is busy)
export async function reviewCode(input) {
  const { data, model, seconds } = await generateJson(buildReviewPrompt(input), REVIEW_SCHEMA)
  return { review: cleanReview(data, input.verdict), model, seconds }
}
