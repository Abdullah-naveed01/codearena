/*
  Plagiarism detection (M12): pure functions, no database.

  How two programs are compared:
  1. Normalize: split the code into tokens, dropping whitespace and comments. Every name that is not a
     keyword (variables, functions, even print/cin) becomes "v", and every string literal becomes "s".
     So renaming variables, re-indenting or adding comments does not change anything.
  2. Fingerprint: every run of K tokens in a row (a "k-gram") is one fingerprint. Reordering a few lines
     only changes the fingerprints at the edges, so most of them survive.
  3. Ignore the starter code: every player starts from the same template, so fingerprints that appear
     in the starter code are removed first (the same idea as MOSS's "base file").
  4. Similarity (Dice coefficient): shared fingerprints / average number of fingerprints, 0..1.
     0.8 means 80% of the two programs' own code fragments are the same.
  Programs with too little own code (MIN_FINGERPRINTS) are not compared: short programs look alike anyway.
*/

export const K = 5 // tokens per fingerprint
export const SIMILARITY_THRESHOLD = 0.8
export const MIN_FINGERPRINTS = 15

const KEYWORDS = {
  javascript: new Set(
    `break case catch class const continue debugger default delete do else export extends false finally for function
     if import in instanceof let new null return super switch this throw true try typeof undefined var void while
     with yield async await of static`.split(/\s+/)
  ),
  python: new Set(
    `False None True and as assert async await break class continue def del elif else except finally for from
     global if import in is lambda nonlocal not or pass raise return try while with yield`.split(/\s+/)
  ),
  cpp: new Set(
    `auto bool break case catch char class const continue default delete do double else enum false float for if
     int long namespace new nullptr private protected public return short signed sizeof static struct switch
     template this throw true try typedef unsigned using void while`.split(/\s+/)
  ),
}

/*
  One regular expression per language. Each match is one piece of the code; the named group tells what it is.
  Order matters: comments and strings come before operators, so "//" or "#" inside a string stays in the string.
*/
const STRING = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`
const COMMON_TAIL = String.raw`|(?<str>${STRING})|(?<name>[A-Za-z_$][\w$]*)|(?<num>\d[\w.]*)|(?<op>[^\s\w])|(?<space>\s+)`
const PATTERNS = {
  javascript: new RegExp(String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<template>\x60(?:\\.|[^\x60\\])*\x60)${COMMON_TAIL}`, 'g'),
  // Python: "#" starts a comment; triple-quoted strings (docstrings) before normal strings
  python: new RegExp(String.raw`(?<comment>#[^\n]*)|(?<template>"""[\s\S]*?"""|'''[\s\S]*?''')${COMMON_TAIL}`, 'g'),
  // C++: preprocessor lines (#include, #define) are boilerplate, treated like comments
  cpp: new RegExp(String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)${COMMON_TAIL}`, 'g'),
}

// "let x = 1" and "const x = 1" do the same thing: count them as the same token
const SAME_AS = { javascript: { let: 'var', const: 'var' } }

// The normalized token list of a program
export function tokenize(code, language) {
  const pattern = PATTERNS[language]
  const keywords = KEYWORDS[language]
  if (!pattern) throw new Error(`Unknown language: ${language}`)

  const tokens = []
  for (const match of code.matchAll(pattern)) {
    const { name, num, op, str, template } = match.groups
    if (name) tokens.push(keywords.has(name) ? (SAME_AS[language]?.[name] ?? name) : 'v')
    else if (str || template) tokens.push('s')
    else if (num) tokens.push(num)
    else if (op) tokens.push(op)
    // comments and whitespace are dropped
  }
  return tokens
}

// Every run of K tokens, counted: Map(fingerprint -> how many times it appears)
export function fingerprints(tokens, k = K) {
  const counts = new Map()
  for (let i = 0; i + k <= tokens.length; i++) {
    const gram = tokens.slice(i, i + k).join(' ')
    counts.set(gram, (counts.get(gram) ?? 0) + 1)
  }
  return counts
}

// Removes the fingerprints that also appear in the starter code (returns a new Map)
export function withoutStarter(prints, starterPrints) {
  const own = new Map()
  for (const [gram, count] of prints) if (!starterPrints.has(gram)) own.set(gram, count)
  return own
}

const size = (prints) => [...prints.values()].reduce((sum, n) => sum + n, 0)

// Dice coefficient on counted fingerprints: 2 * shared / (sizeA + sizeB), from 0 (nothing shared) to 1 (identical)
export function similarity(a, b) {
  const total = size(a) + size(b)
  if (total === 0) return 0
  let shared = 0
  for (const [gram, count] of a) shared += Math.min(count, b.get(gram) ?? 0)
  return (2 * shared) / total
}

/*
  Compares the submissions of different players in one battle.
  submissions: [{ id, userId, language, code }]
  starterCode: { javascript, python, cpp } (the problem's templates)
  Returns one entry per pair of players whose most similar pair of submissions (same language) reaches
  the threshold: [{ userA, userB, submissionA, submissionB, language, similarity (0-100) }], most similar first.
  userA < userB, so a pair is always reported the same way.
*/
export function findSimilarPairs(submissions, starterCode = {}, { threshold = SIMILARITY_THRESHOLD } = {}) {
  // Fingerprint every distinct program once; the same code submitted twice by one player counts once
  const starterPrints = {}
  const programs = []
  const seen = new Set()
  for (const s of submissions) {
    if (!PATTERNS[s.language]) continue
    starterPrints[s.language] ??= fingerprints(tokenize(starterCode[s.language] ?? '', s.language))
    const tokens = tokenize(s.code, s.language)
    const key = `${s.userId}|${s.language}|${tokens.join(' ')}`
    if (seen.has(key)) continue
    seen.add(key)
    const prints = withoutStarter(fingerprints(tokens), starterPrints[s.language])
    if (size(prints) < MIN_FINGERPRINTS) continue // too little own code to judge
    programs.push({ ...s, userId: String(s.userId), prints })
  }

  // The best (most similar) pair of submissions for every pair of players
  const best = new Map()
  for (let i = 0; i < programs.length; i++) {
    for (let j = i + 1; j < programs.length; j++) {
      let [a, b] = [programs[i], programs[j]]
      if (a.userId === b.userId || a.language !== b.language) continue
      if (a.userId > b.userId) [a, b] = [b, a]
      const score = similarity(a.prints, b.prints)
      const pairKey = `${a.userId}|${b.userId}`
      if (score >= threshold && score > (best.get(pairKey)?.score ?? -1)) {
        best.set(pairKey, { a, b, score })
      }
    }
  }

  return [...best.values()]
    .map(({ a, b, score }) => ({
      userA: a.userId,
      userB: b.userId,
      submissionA: a.id,
      submissionB: b.id,
      language: a.language,
      similarity: Math.round(score * 100),
    }))
    .sort((x, y) => y.similarity - x.similarity)
}
