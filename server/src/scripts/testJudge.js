// Checks the judge end to end against the real Judge0 API. Usage (in server/): npm run judge:test
// Uses JUDGE0_URL / JUDGE0_API_KEY from server/.env. Each check is one Run or Submit, about 3-5 API
// requests, so the whole script uses roughly 40 requests of your Judge0 quota.
import { SAMPLE_PROBLEM } from '../problems/sampleProblem.js'
import { judgeSubmission, runExamples, VERDICTS } from '../services/judge/judge.js'

const READ_INPUT = {
  javascript: `const [n, line] = require('fs').readFileSync(0, 'utf8').trim().split('\\n'); const nums = line.split(' ').map(Number)\n`,
  python: `n = int(input()); nums = list(map(int, input().split()))\n`,
}

const cases = [
  // Correct solutions: one per language
  {
    name: 'JavaScript, correct',
    language: 'javascript',
    expect: VERDICTS.ACCEPTED,
    code: `${READ_INPUT.javascript}let best = nums[0], cur = 0
for (const x of nums) { cur = Math.max(x, cur + x); best = Math.max(best, cur) }
console.log(best)`,
  },
  {
    name: 'Python, correct',
    language: 'python',
    expect: VERDICTS.ACCEPTED,
    code: `${READ_INPUT.python}best, cur = nums[0], 0
for x in nums:
    cur = max(x, cur + x)
    best = max(best, cur)
print(best)`,
  },
  {
    name: 'C++, correct',
    language: 'cpp',
    expect: VERDICTS.ACCEPTED,
    code: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n;
    long long best = LLONG_MIN, cur = 0;
    for (int i = 0; i < n; i++) { long long x; cin >> x; cur = max(x, cur + x); best = max(best, cur); }
    cout << best << endl;
}`,
  },
  // Each kind of failure
  { name: 'Python, wrong answer', language: 'python', expect: VERDICTS.WRONG_ANSWER, code: `${READ_INPUT.python}print(sum(nums))` },
  { name: 'Python, infinite loop', language: 'python', expect: VERDICTS.TIME_LIMIT, code: 'while True:\n    pass' },
  { name: 'JavaScript, throws', language: 'javascript', expect: VERDICTS.RUNTIME_ERROR, code: 'throw new Error("boom")' },
  { name: 'C++, does not compile', language: 'cpp', expect: VERDICTS.COMPILE_ERROR, code: 'int main() { return x; }' },
  {
    name: 'C++, slow O(n^2) solution',
    language: 'cpp',
    expect: VERDICTS.TIME_LIMIT,
    code: `#include <bits/stdc++.h>
using namespace std;
int main() {
    int n; cin >> n; vector<long long> a(n); for (auto& x : a) cin >> x;
    long long best = LLONG_MIN;
    for (int i = 0; i < n; i++) for (int j = i; j < n; j++) { long long s = 0; for (int k = i; k <= j; k++) s += a[k]; best = max(best, s); }
    cout << best << endl;
}`,
  },
  // Memory limit
  { name: 'Python, uses 1 GB of memory', language: 'python', expect: VERDICTS.RUNTIME_ERROR, code: 'x = bytearray(1024 * 1024 * 1024)\nprint(len(x))' },
]

let failures = 0
for (const test of cases) {
  const started = Date.now()
  try {
    const result = await judgeSubmission(SAMPLE_PROBLEM, test.language, test.code)
    const ok = result.verdict === test.expect
    if (!ok) failures++
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  ${test.name.padEnd(32)} ${result.verdict} (${result.passed}/${result.total})` +
        `${ok ? '' : `  expected ${test.expect}`}  [${Date.now() - started} ms]` +
        `${result.failedTest?.message ? `  ${result.failedTest.message}` : ''}`
    )
  } catch (err) {
    failures++
    console.log(`FAIL  ${test.name.padEnd(32)} ${err.message}`)
  }
}

// "Run" shows the output for the examples
try {
  const run = await runExamples(SAMPLE_PROBLEM, 'python', `${READ_INPUT.python}print(max(nums))`)
  const ok = run.examples?.length === 2 && run.examples[0].output.trim() === '4'
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  Run shows example output         ${JSON.stringify(run.examples?.map((e) => e.output.trim()))}`)
} catch (err) {
  failures++
  console.log(`FAIL  Run shows example output         ${err.message}`)
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nAll judge checks passed.')
process.exit(failures ? 1 : 0)
