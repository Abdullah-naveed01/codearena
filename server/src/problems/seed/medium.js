import { arrayInput, lines, randInt, randomArray, seededRandom } from './helpers.js'

/*
  The 10 medium seed problems (same shape as easy.js). Each has a few large hidden tests
  (n up to 10^5), so an O(n^2) solution runs out of time.
*/

export const MEDIUM_PROBLEMS = [
  // ---------------------------------------------------------------- Arrays
  {
    slug: 'seed-equilibrium-index',
    title: 'Equilibrium Index',
    difficulty: 'medium',
    topic: 'Arrays',
    description: [
      'An index i of an array is an equilibrium index if the sum of the elements before it equals the sum of the elements after it (an empty side counts as 0).',
      'Print the smallest equilibrium index (1-based), or -1 if there is none. Adding up both sides again for every index is too slow for the large tests.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (−10^4 ≤ ai ≤ 10^4).',
    outputFormat: 'Print the smallest equilibrium index, or -1.',
    examples: [
      { input: '7\n-7 1 5 2 -4 3 0', output: '4', explanation: 'Before index 4: −7 + 1 + 5 = −1. After it: −4 + 3 + 0 = −1.' },
      { input: '3\n1 2 3', output: '-1', explanation: 'Index 1: 0 vs 5, index 2: 1 vs 3, index 3: 3 vs 0. None match.' },
    ],
    testInputs: (() => {
      const r = seededRandom(201)
      // A random array whose position `index` (1-based) is an equilibrium index
      const withEquilibrium = (n, index) => {
        const a = randomArray(r, n, -10000, 10000)
        const left = a.slice(0, index - 1).reduce((s, x) => s + x, 0)
        let diff = left - a.slice(index).reduce((s, x) => s + x, 0) // add this much to the right side
        for (let i = index; i < n && diff !== 0; i++) {
          const change = Math.max(-10000 - a[i], Math.min(10000 - a[i], diff))
          a[i] += change
          diff -= change
        }
        return a
      }
      return [
        arrayInput([5]),
        arrayInput([0, 0]),
        arrayInput([1, -1]),
        arrayInput([2, 0, 2]),
        arrayInput([1, 2, 3, 3]),
        arrayInput([-1, -1, -1, 0, 1, 1]),
        arrayInput([10, -10, 10, -10, 10]),
        arrayInput(withEquilibrium(50, 30)),
        arrayInput(withEquilibrium(100000, 99000)),
        arrayInput(withEquilibrium(100000, 60000)),
        arrayInput(Array.from({ length: 100000 }, (_, i) => (i < 50000 ? 1 : 2))),
        arrayInput(randomArray(r, 100000, 1, 10000)),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.read().split()
n = int(data[0])
a = list(map(int, data[1:1 + n]))
total = sum(a)
left = 0
answer = -1
for i, x in enumerate(a):
    if left == total - left - x:
        answer = i + 1
        break
    left += x
print(answer)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const nums = data.slice(1, 1 + n)

function equilibriumIndex(nums) {
  // Write your solution here: 1-based index, or -1
  return -1
}

console.log(equilibriumIndex(nums))
`,
      python: String.raw`def equilibrium_index(nums):
    # Write your solution here: 1-based index, or -1
    return -1


n = int(input())
nums = list(map(int, input().split()))
print(equilibrium_index(nums))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int equilibriumIndex(const vector<long long> &nums) {
    // Write your solution here: 1-based index, or -1
    return -1;
}

int main() {
    int n;
    cin >> n;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << equilibriumIndex(nums) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Strings
  {
    slug: 'seed-longest-unique-substring',
    title: 'Longest Substring Without Repeats',
    difficulty: 'medium',
    topic: 'Strings',
    description: [
      'You are given a string s. Find the length of the longest substring (a block of consecutive characters) in which no character appears twice.',
      'A sliding window that remembers where each character was last seen solves it in one pass.',
    ],
    inputFormat: 'One line: a string s of 1 to 10^5 characters, each a lowercase letter or a digit.',
    outputFormat: 'Print the length of the longest substring without repeating characters.',
    examples: [
      { input: 'abcabcbb', output: '3', explanation: '"abc" is the longest; any longer block repeats a letter.' },
      { input: 'bbbbb', output: '1', explanation: 'Every block of 2 or more contains "bb".' },
    ],
    testInputs: (() => {
      const r = seededRandom(202)
      const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
      const random = (n, letters) => Array.from({ length: n }, () => ALPHABET[randInt(r, 0, letters - 1)]).join('')
      return [
        'a',
        'ab',
        'aa',
        'pwwkew',
        'dvdf',
        'abba',
        'tmmzuxt',
        ALPHABET,
        ALPHABET + ALPHABET,
        random(1000, 36),
        random(100000, 36),
        random(100000, 8),
        'a'.repeat(50000) + ALPHABET.slice(1) + 'a'.repeat(49965),
      ]
    })(),
    referenceSolution: String.raw`s = input().strip()
last = {}
start = 0
best = 0
for i, c in enumerate(s):
    if c in last and last[c] >= start:
        start = last[c] + 1
    last[c] = i
    best = max(best, i - start + 1)
print(best)
`,
    starterCode: {
      javascript: String.raw`const s = require('fs').readFileSync(0, 'utf8').trim()

function longestUnique(s) {
  // Write your solution here
  return 0
}

console.log(longestUnique(s))
`,
      python: String.raw`def longest_unique(s):
    # Write your solution here
    return 0


s = input().strip()
print(longest_unique(s))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int longestUnique(const string &s) {
    // Write your solution here
    return 0;
}

int main() {
    string s;
    cin >> s;
    cout << longestUnique(s) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Math
  {
    slug: 'seed-count-primes',
    title: 'Count the Primes',
    difficulty: 'medium',
    topic: 'Math',
    description: [
      'Count how many prime numbers are less than or equal to n. A prime is a number greater than 1 whose only divisors are 1 and itself.',
      'Testing every number one by one is too slow for n = 5 000 000: use the Sieve of Eratosthenes.',
    ],
    inputFormat: 'One line with n (0 ≤ n ≤ 5 · 10^6).',
    outputFormat: 'Print the number of primes p with p ≤ n.',
    examples: [
      { input: '10', output: '4', explanation: 'The primes up to 10 are 2, 3, 5 and 7.' },
      { input: '1', output: '0', explanation: '1 is not a prime.' },
    ],
    testInputs: ['0', '2', '3', '4', '100', '1000', '65536', '999983', '1000000', '3000000', '4999999', '5000000'],
    referenceSolution: String.raw`n = int(input())
if n < 2:
    print(0)
else:
    sieve = bytearray([1]) * (n + 1)
    sieve[0] = sieve[1] = 0
    i = 2
    while i * i <= n:
        if sieve[i]:
            sieve[i * i::i] = bytearray(len(range(i * i, n + 1, i)))
        i += 1
    print(sum(sieve))
`,
    starterCode: {
      javascript: String.raw`const n = Number(require('fs').readFileSync(0, 'utf8').trim())

function countPrimes(n) {
  // Write your solution here
  return 0
}

console.log(countPrimes(n))
`,
      python: String.raw`def count_primes(n):
    # Write your solution here
    return 0


n = int(input())
print(count_primes(n))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int countPrimes(int n) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    cout << countPrimes(n) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Sorting
  {
    slug: 'seed-merge-intervals',
    title: 'Merge Intervals',
    difficulty: 'medium',
    topic: 'Sorting',
    description: [
      'You are given n intervals [l, r] on a number line. Intervals that overlap or touch (share an end point) are merged into one.',
      'After merging everything you can, print how many intervals are left and their total length (the sum of r − l). Sort the intervals by their start first.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). Each of the next n lines contains l and r (0 ≤ l ≤ r ≤ 10^9).',
    outputFormat: 'Print two numbers: the number of merged intervals and their total length.',
    examples: [
      { input: '4\n1 3\n2 6\n8 10\n15 18', output: '3 10', explanation: '[1,3] and [2,6] merge into [1,6]. Lengths: 5 + 2 + 3 = 10.' },
      { input: '2\n1 4\n4 5', output: '1 4', explanation: 'The intervals touch at 4, so they merge into [1,5].' },
    ],
    testInputs: (() => {
      const r = seededRandom(204)
      const intervals = (n, max, maxLength) =>
        [n, ...Array.from({ length: n }, () => {
          const l = randInt(r, 0, max)
          return `${l} ${Math.min(max, l + randInt(r, 0, maxLength))}`
        })].join('\n')
      return [
        '1\n5 5',
        '1\n0 1000000000',
        '2\n1 2\n3 4',
        '2\n3 4\n1 2',
        '3\n1 10\n2 3\n4 5',
        '3\n5 5\n5 5\n5 6',
        '4\n1 2\n2 3\n3 4\n4 5',
        '5\n10 20\n0 5\n6 9\n21 30\n5 6',
        intervals(100, 1000, 20),
        intervals(50000, 1000000, 30),
        intervals(50000, 1000000, 3),
        intervals(50000, 100000000, 500),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n = int(data[0])
pairs = sorted(zip(map(int, data[1:2 * n + 1:2]), map(int, data[2:2 * n + 2:2])))
count = 0
total = 0
cur_l, cur_r = pairs[0]
for l, r in pairs[1:]:
    if l <= cur_r:
        cur_r = max(cur_r, r)
    else:
        count += 1
        total += cur_r - cur_l
        cur_l, cur_r = l, r
count += 1
total += cur_r - cur_l
print(count, total)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const intervals = []
for (let i = 0; i < n; i++) intervals.push([data[1 + 2 * i], data[2 + 2 * i]])

function mergeIntervals(intervals) {
  // Write your solution here: return [count, totalLength]
  return [0, 0]
}

console.log(mergeIntervals(intervals).join(' '))
`,
      python: String.raw`import sys


def merge_intervals(intervals):
    # Write your solution here: return (count, total_length)
    return 0, 0


data = sys.stdin.read().split()
n = int(data[0])
intervals = [(int(data[1 + 2 * i]), int(data[2 + 2 * i])) for i in range(n)]
count, total = merge_intervals(intervals)
print(count, total)
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

// Return {count, totalLength}
pair<long long, long long> mergeIntervals(vector<pair<long long, long long>> intervals) {
    // Write your solution here
    return {0, 0};
}

int main() {
    int n;
    cin >> n;
    vector<pair<long long, long long>> intervals(n);
    for (auto &[l, r] : intervals) cin >> l >> r;
    auto [count, total] = mergeIntervals(intervals);
    cout << count << ' ' << total << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Binary Search
  {
    slug: 'seed-eating-speed',
    title: 'Minimum Eating Speed',
    difficulty: 'medium',
    topic: 'Binary Search',
    description: [
      'There are n piles of bananas; pile i has pi bananas. Each hour you choose one pile and eat k bananas from it (or the whole pile if it has fewer than k). You must finish every pile within h hours.',
      'Find the smallest whole number k that is fast enough. Trying every k one by one is too slow: binary search on k.',
    ],
    inputFormat: 'The first line contains n and h (1 ≤ n ≤ 10^5, n ≤ h ≤ 10^9). The second line contains n integers (1 ≤ pi ≤ 10^9).',
    outputFormat: 'Print the minimum eating speed k.',
    examples: [
      { input: '4 8\n3 6 7 11', output: '4', explanation: 'At k = 4 the piles take 1 + 2 + 2 + 3 = 8 hours. At k = 3 they take 10 hours.' },
      { input: '5 5\n30 11 23 4 20', output: '30', explanation: 'With one hour per pile, k must be at least the biggest pile.' },
    ],
    testInputs: (() => {
      const r = seededRandom(205)
      const test = (n, maxPile, extraHours) => lines(`${n} ${n + extraHours}`, randomArray(r, n, 1, maxPile).join(' '))
      return [
        '1 1\n1',
        '1 1\n1000000000',
        '1 1000000000\n1000000000',
        '3 6\n3 6 7',
        '2 3\n5 5',
        '5 6\n30 11 23 4 20',
        '4 100\n9 9 9 9',
        test(10, 100, 5),
        test(1000, 1000000000, 2000),
        test(100000, 1000000, 0),
        test(100000, 1000000, 50000),
        test(80000, 1000000, 1000),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n, h = int(data[0]), int(data[1])
piles = list(map(int, data[2:2 + n]))
lo, hi = 1, max(piles)
while lo < hi:
    k = (lo + hi) // 2
    if sum((p + k - 1) // k for p in piles) <= h:
        hi = k
    else:
        lo = k + 1
print(lo)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const [n, h] = data
const piles = data.slice(2, 2 + n)

function minEatingSpeed(piles, h) {
  // Write your solution here
  return 0
}

console.log(minEatingSpeed(piles, h))
`,
      python: String.raw`def min_eating_speed(piles, h):
    # Write your solution here
    return 0


n, h = map(int, input().split())
piles = list(map(int, input().split()))
print(min_eating_speed(piles, h))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long minEatingSpeed(const vector<long long> &piles, long long h) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    long long h;
    cin >> n >> h;
    vector<long long> piles(n);
    for (auto &p : piles) cin >> p;
    cout << minEatingSpeed(piles, h) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Hashing
  {
    slug: 'seed-subarray-sum-equals-k',
    title: 'Subarrays With Sum K',
    difficulty: 'medium',
    topic: 'Hashing',
    description: [
      'You are given an array of n integers and a number k. Count the subarrays (blocks of one or more consecutive elements) whose sum is exactly k.',
      'Checking every block is too slow. Keep a hash map of how often each prefix sum has appeared.',
    ],
    inputFormat: 'The first line contains n and k (1 ≤ n ≤ 10^5, −10^9 ≤ k ≤ 10^9). The second line contains n integers (−1000 ≤ ai ≤ 1000).',
    outputFormat: 'Print the number of subarrays with sum k (it can be larger than 2^31).',
    examples: [
      { input: '3 2\n1 1 1', output: '2', explanation: 'The blocks [1, 1] at positions 1-2 and 2-3.' },
      { input: '3 3\n1 2 3', output: '2', explanation: '[1, 2] and [3].' },
    ],
    testInputs: (() => {
      const r = seededRandom(206)
      const test = (n, k, min, max) => lines(`${n} ${k}`, randomArray(r, n, min, max).join(' '))
      return [
        '1 5\n5',
        '1 0\n5',
        '1 0\n0',
        '4 0\n0 0 0 0',
        '5 -1\n-1 -1 1 -1 1',
        '6 7\n3 4 7 2 -3 1',
        '3 1000000000\n1000 1000 1000',
        test(1000, 10, -10, 10),
        test(100000, 0, 0, 0),
        test(100000, 0, -1, 1),
        test(100000, 1000, -1000, 1000),
        test(100000, 15, 0, 3),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n, k = int(data[0]), int(data[1])
seen = {0: 1}
prefix = 0
count = 0
for x in map(int, data[2:2 + n]):
    prefix += x
    count += seen.get(prefix - k, 0)
    seen[prefix] = seen.get(prefix, 0) + 1
print(count)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const [n, k] = data
const nums = data.slice(2, 2 + n)

function countSubarrays(nums, k) {
  // Write your solution here
  return 0
}

console.log(countSubarrays(nums, k))
`,
      python: String.raw`def count_subarrays(nums, k):
    # Write your solution here
    return 0


n, k = map(int, input().split())
nums = list(map(int, input().split()))
print(count_subarrays(nums, k))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long countSubarrays(const vector<long long> &nums, long long k) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    long long k;
    cin >> n >> k;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << countSubarrays(nums, k) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Two Pointers
  {
    slug: 'seed-container-most-water',
    title: 'Container With Most Water',
    difficulty: 'medium',
    topic: 'Two Pointers',
    description: [
      'There are n vertical lines; line i is at position i and has height hi. Two lines i < j with the ground form a container that holds (j − i) · min(hi, hj) units of water.',
      'Find the largest amount of water a container can hold. Start with the two outermost lines and move the shorter one inwards.',
    ],
    inputFormat: 'The first line contains n (2 ≤ n ≤ 10^5). The second line contains n integers (0 ≤ hi ≤ 10^4).',
    outputFormat: 'Print the largest amount of water.',
    examples: [
      { input: '9\n1 8 6 2 5 4 8 3 7', output: '49', explanation: 'Lines 2 and 9 (heights 8 and 7): 7 · min(8, 7) = 49.' },
      { input: '2\n1 1', output: '1', explanation: 'The only container is 1 wide and 1 high.' },
    ],
    testInputs: (() => {
      const r = seededRandom(207)
      return [
        arrayInput([0, 0]),
        arrayInput([5, 3]),
        arrayInput([4, 3, 2, 1, 4]),
        arrayInput([1, 2, 1]),
        arrayInput([1, 2, 4, 3]),
        arrayInput([0, 10000, 10000, 0]),
        arrayInput([2, 3, 10, 5, 7, 8, 9]),
        arrayInput(randomArray(r, 1000, 0, 10000)),
        arrayInput(randomArray(r, 100000, 0, 10000)),
        arrayInput(Array.from({ length: 100000 }, (_, i) => Math.min(i, 99999 - i) % 10001)),
        arrayInput(randomArray(r, 100000, 0, 50)),
        arrayInput([...randomArray(r, 99998, 0, 100), 9000, 9000]),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n = int(data[0])
h = list(map(int, data[1:1 + n]))
i, j = 0, n - 1
best = 0
while i < j:
    best = max(best, (j - i) * min(h[i], h[j]))
    if h[i] < h[j]:
        i += 1
    else:
        j -= 1
print(best)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const heights = data.slice(1, 1 + n)

function maxWater(heights) {
  // Write your solution here
  return 0
}

console.log(maxWater(heights))
`,
      python: String.raw`def max_water(heights):
    # Write your solution here
    return 0


n = int(input())
heights = list(map(int, input().split()))
print(max_water(heights))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long maxWater(const vector<long long> &heights) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<long long> heights(n);
    for (auto &h : heights) cin >> h;
    cout << maxWater(heights) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Stack/Queue
  {
    slug: 'seed-postfix-evaluation',
    title: 'Evaluate a Postfix Expression',
    difficulty: 'medium',
    topic: 'Stack/Queue',
    description: [
      'In postfix notation (Reverse Polish Notation) an operator comes after its two operands: "2 1 + 3 *" means (2 + 1) · 3. No brackets are needed.',
      'Evaluate the expression. The operators are + − * and /, where / divides two integers and rounds towards zero (7 / −2 = −3). Use a stack.',
    ],
    inputFormat:
      'One line with 1 to 10^4 tokens separated by spaces. A token is an integer (−100 to 100) or one of + - * /. The expression is valid, never divides by zero, and every intermediate value is between −10^9 and 10^9.',
    outputFormat: 'Print the value of the expression.',
    examples: [
      { input: '2 1 + 3 *', output: '9', explanation: '(2 + 1) · 3 = 9.' },
      { input: '4 13 5 / +', output: '6', explanation: '13 / 5 = 2 (rounded towards zero), then 4 + 2 = 6.' },
    ],
    testInputs: (() => {
      const r = seededRandom(208)
      const LIMIT = 1000000000
      const apply = (a, b, op) => (op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : b === 0 ? NaN : Math.trunc(a / b))
      const fits = (v) => Number.isFinite(v) && Math.abs(v) <= LIMIT
      // A random valid expression with about `count` numbers. Evaluated while it is built, so it never
      // divides by zero or leaves the allowed range (one of + and - always fits).
      const expression = (count) => {
        const tokens = []
        const stack = []
        const push = () => {
          const v = randInt(r, -100, 100)
          tokens.push(String(v))
          stack.push(v)
        }
        const operate = () => {
          const b = stack.pop()
          const a = stack.pop()
          const ops = ['+', '-', '*', '/'].sort(() => r() - 0.5)
          const op = ops.find((o) => fits(apply(a, b, o)))
          tokens.push(op)
          stack.push(apply(a, b, op))
        }
        let left = count
        while (left > 0 || stack.length > 1) {
          if (left > 0 && (stack.length < 2 || randInt(r, 0, 2) > 0)) {
            push()
            left--
          } else operate()
        }
        return tokens.join(' ')
      }
      return [
        '5',
        '-7',
        '3 4 -',
        '7 -2 /',
        '-7 2 /',
        '0 5 /',
        '2 3 4 * +',
        '10 6 9 3 + -11 * / * 17 + 5 +',
        '100 100 * 100 * 100 * 10 *',
        expression(30),
        expression(800),
        expression(5000),
      ]
    })(),
    referenceSolution: String.raw`stack = []
for token in input().split():
    if token in ('+', '-', '*', '/'):
        b = stack.pop()
        a = stack.pop()
        if token == '+':
            stack.append(a + b)
        elif token == '-':
            stack.append(a - b)
        elif token == '*':
            stack.append(a * b)
        else:
            q = abs(a) // abs(b)
            stack.append(q if (a >= 0) == (b >= 0) else -q)
    else:
        stack.append(int(token))
print(stack[0])
`,
    starterCode: {
      javascript: String.raw`const tokens = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/)

function evaluate(tokens) {
  // Write your solution here
  return 0
}

console.log(evaluate(tokens))
`,
      python: String.raw`def evaluate(tokens):
    # Write your solution here
    return 0


tokens = input().split()
print(evaluate(tokens))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long evaluate(const vector<string> &tokens) {
    // Write your solution here
    return 0;
}

int main() {
    vector<string> tokens;
    string token;
    while (cin >> token) tokens.push_back(token);
    cout << evaluate(tokens) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Recursion
  {
    slug: 'seed-string-permutations',
    title: 'All Permutations of a Word',
    difficulty: 'medium',
    topic: 'Recursion',
    description: [
      'Print every different arrangement (permutation) of the letters of a word, in alphabetical order. If a letter repeats, identical arrangements are printed only once.',
      'Build the arrangements recursively: choose each different letter for the first position, then arrange the rest.',
    ],
    inputFormat: 'One line: a word of 1 to 5 lowercase letters.',
    outputFormat: 'Print the number of different arrangements on the first line, then each arrangement on its own line in alphabetical order.',
    examples: [
      { input: 'abc', output: '6\nabc\nacb\nbac\nbca\ncab\ncba', explanation: '3 different letters give 3 · 2 · 1 = 6 arrangements.' },
      { input: 'aab', output: '3\naab\naba\nbaa', explanation: 'Swapping the two a\'s gives the same word, so there are only 3.' },
    ],
    testInputs: ['a', 'ab', 'ba', 'zz', 'aaa', 'cba', 'abcd', 'dcba', 'aabb', 'abcde', 'zzzzz', 'aabbc', 'xyzzy', 'qwert'],
    referenceSolution: String.raw`from itertools import permutations

word = input().strip()
result = sorted(set(''.join(p) for p in permutations(word)))
print(len(result))
print('\n'.join(result))
`,
    starterCode: {
      javascript: String.raw`const word = require('fs').readFileSync(0, 'utf8').trim()

function permutations(word) {
  // Write your solution here: return the sorted list of different arrangements
  return []
}

const result = permutations(word)
console.log(result.length)
if (result.length) console.log(result.join('\n'))
`,
      python: String.raw`def permutations(word):
    # Write your solution here: return the sorted list of different arrangements
    return []


word = input().strip()
result = permutations(word)
print(len(result))
if result:
    print('\n'.join(result))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

vector<string> permutations(const string &word) {
    // Write your solution here: return the sorted list of different arrangements
    return {};
}

int main() {
    string word;
    cin >> word;
    vector<string> result = permutations(word);
    cout << result.size() << '\n';
    for (const string &p : result) cout << p << '\n';
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Dynamic Programming
  {
    slug: 'seed-coin-change',
    title: 'Coin Change',
    difficulty: 'medium',
    topic: 'Dynamic Programming',
    description: [
      'You have coins of n different values, as many of each as you want. Find the fewest coins that add up to exactly the given amount, or print -1 if it cannot be done.',
      'Always taking the biggest coin does not work here (with coins 1, 3, 4 the amount 6 needs 3 + 3, not 4 + 1 + 1). Use dynamic programming over the amounts 0..amount.',
    ],
    inputFormat:
      'The first line contains n and amount (1 ≤ n ≤ 100, 0 ≤ amount ≤ 10^4). The second line contains the n coin values (1 ≤ ci ≤ 10^4).',
    outputFormat: 'Print the fewest number of coins, or -1.',
    examples: [
      { input: '3 11\n1 2 5', output: '3', explanation: '11 = 5 + 5 + 1.' },
      { input: '1 3\n2', output: '-1', explanation: 'Only even amounts can be paid with coins of 2.' },
    ],
    testInputs: (() => {
      const r = seededRandom(210)
      const test = (n, amount, max) => lines(`${n} ${amount}`, randomArray(r, n, 1, max).join(' '))
      return [
        '1 0\n1',
        '1 1\n1',
        '3 6\n1 3 4',
        '2 7\n2 4',
        '3 10000\n1 2 5',
        '2 9999\n2 10000',
        '4 63\n1 5 10 21',
        '3 8\n3 5 7',
        test(10, 1000, 100),
        test(100, 10000, 10000),
        test(50, 9973, 500),
        lines('5 10000', '37 61 89 97 113'),
      ]
    })(),
    referenceSolution: String.raw`n, amount = map(int, input().split())
coins = list(map(int, input().split()))
INF = amount + 1
best = [0] + [INF] * amount
for c in coins:
    for v in range(c, amount + 1):
        if best[v - c] + 1 < best[v]:
            best[v] = best[v - c] + 1
print(best[amount] if best[amount] < INF else -1)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const [n, amount] = data
const coins = data.slice(2, 2 + n)

function coinChange(coins, amount) {
  // Write your solution here: fewest coins, or -1
  return -1
}

console.log(coinChange(coins, amount))
`,
      python: String.raw`def coin_change(coins, amount):
    # Write your solution here: fewest coins, or -1
    return -1


n, amount = map(int, input().split())
coins = list(map(int, input().split()))
print(coin_change(coins, amount))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int coinChange(const vector<int> &coins, int amount) {
    // Write your solution here: fewest coins, or -1
    return -1;
}

int main() {
    int n, amount;
    cin >> n >> amount;
    vector<int> coins(n);
    for (int &c : coins) cin >> c;
    cout << coinChange(coins, amount) << endl;
    return 0;
}
`,
    },
  },
]
