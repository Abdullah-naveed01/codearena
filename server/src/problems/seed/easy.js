import { arrayInput, lines, randInt, randomArray, randomWord, seededRandom } from './helpers.js'

/*
  The 13 easy seed problems. Each one is in the same shape the AI generator returns
  (checkGeneratedProblem in services/ai/problemGenerator.js), plus a slug, difficulty and topic.
  Expected outputs are NOT written here: the seed script runs referenceSolution (Python) on Judge0
  to work them out, and checks that it agrees with the two examples.
  Code is written with String.raw so "\n" stays as typed.
*/

export const EASY_PROBLEMS = [
  // ---------------------------------------------------------------- Arrays
  {
    slug: 'seed-rotate-array',
    title: 'Rotate Array',
    difficulty: 'easy',
    topic: 'Arrays',
    description: [
      'You are given an array of n integers and a number k. Rotate the array to the right by k steps: every step, the last element moves to the front.',
      'k can be much larger than n.',
    ],
    inputFormat: 'The first line contains n and k (1 ≤ n ≤ 500, 0 ≤ k ≤ 10^9). The second line contains n integers (−1000 ≤ ai ≤ 1000).',
    outputFormat: 'Print the rotated array on one line, separated by spaces.',
    examples: [
      { input: '5 2\n1 2 3 4 5', output: '4 5 1 2 3', explanation: 'After one step: 5 1 2 3 4. After two steps: 4 5 1 2 3.' },
      { input: '3 4\n7 -1 0', output: '0 7 -1', explanation: 'Rotating 3 steps gives the same array back, so 4 steps is the same as 1 step.' },
    ],
    testInputs: (() => {
      const r = seededRandom(101)
      return [
        '1 0\n5',
        '1 1000000000\n-3',
        '4 0\n1 2 3 4',
        '4 4\n1 2 3 4',
        '4 1\n1 2 3 4',
        '6 5\n10 20 30 40 50 60',
        '5 1000000000\n1 2 3 4 5',
        '2 3\n-1000 1000',
        '7 13\n0 0 1 0 0 2 0',
        lines('100 37', randomArray(r, 100, -1000, 1000).join(' ')),
        lines('500 999999999', randomArray(r, 500, -1000, 1000).join(' ')),
        lines('500 250', randomArray(r, 500, 0, 9).join(' ')),
      ]
    })(),
    referenceSolution: String.raw`n, k = map(int, input().split())
a = input().split()
k %= n
print(' '.join(a[n - k:] + a[:n - k]))
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const [n, k] = data
const nums = data.slice(2, 2 + n)

function rotate(nums, k) {
  // Write your solution here
  return nums
}

console.log(rotate(nums, k).join(' '))
`,
      python: String.raw`def rotate(nums, k):
    # Write your solution here
    return nums


n, k = map(int, input().split())
nums = list(map(int, input().split()))
print(' '.join(map(str, rotate(nums, k))))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

vector<int> rotateRight(vector<int> nums, long long k) {
    // Write your solution here
    return nums;
}

int main() {
    int n;
    long long k;
    cin >> n >> k;
    vector<int> nums(n);
    for (int &x : nums) cin >> x;
    vector<int> result = rotateRight(nums, k);
    for (int i = 0; i < n; i++) cout << result[i] << (i + 1 < n ? ' ' : '\n');
    return 0;
}
`,
    },
  },

  {
    slug: 'seed-second-largest',
    title: 'Second Largest Distinct Number',
    difficulty: 'easy',
    topic: 'Arrays',
    description: [
      'You are given an array of n integers. Find the second largest distinct value: the largest value that is strictly smaller than the maximum.',
      'If every element is equal, there is no such value: print NONE.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (−10^9 ≤ ai ≤ 10^9).',
    outputFormat: 'Print the second largest distinct value, or NONE.',
    examples: [
      { input: '6\n3 5 1 5 4 2', output: '4', explanation: 'The maximum is 5 (it appears twice); the largest smaller value is 4.' },
      { input: '3\n7 7 7', output: 'NONE', explanation: 'All values are equal, so there is no second largest distinct value.' },
    ],
    testInputs: (() => {
      const r = seededRandom(102)
      return [
        arrayInput([42]),
        arrayInput([1, 2]),
        arrayInput([2, 1]),
        arrayInput([-5, -5, -9]),
        arrayInput([0, 0, 0, 0]),
        arrayInput([1000000000, -1000000000]),
        arrayInput([9, 9, 8, 8, 7]),
        arrayInput([-1, -2, -3, -1]),
        arrayInput([5, 1, 5, 1, 5]),
        arrayInput(randomArray(r, 1000, -50, 50)),
        arrayInput(randomArray(r, 100000, -1000000, 1000000)),
        arrayInput([...Array(99999).fill(7), 8]),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.read().split()
n = int(data[0])
values = sorted(set(map(int, data[1:1 + n])))
print(values[-2] if len(values) >= 2 else 'NONE')
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const nums = data.slice(1, 1 + n)

function secondLargest(nums) {
  // Write your solution here (return 'NONE' if there is none)
  return 'NONE'
}

console.log(secondLargest(nums))
`,
      python: String.raw`def second_largest(nums):
    # Write your solution here (return 'NONE' if there is none)
    return 'NONE'


n = int(input())
nums = list(map(int, input().split()))
print(second_largest(nums))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

// Return the answer as text: a number, or "NONE"
string secondLargest(const vector<long long> &nums) {
    // Write your solution here
    return "NONE";
}

int main() {
    int n;
    cin >> n;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << secondLargest(nums) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Strings
  {
    slug: 'seed-reverse-words',
    title: 'Reverse the Words',
    difficulty: 'easy',
    topic: 'Strings',
    description: [
      'You are given a sentence. Print its words in reverse order.',
      'Words are separated by one or more spaces. In the answer, separate the words with exactly one space.',
    ],
    inputFormat:
      'One line of at most 1000 characters: English letters and spaces. It contains at least one word and does not start or end with a space.',
    outputFormat: 'Print the words in reverse order, separated by single spaces.',
    examples: [
      { input: 'the sky is blue', output: 'blue is sky the', explanation: 'The four words are printed last to first.' },
      { input: 'a good   example', output: 'example good a', explanation: 'The extra spaces between words disappear.' },
    ],
    testInputs: (() => {
      const r = seededRandom(103)
      const sentence = (words, maxGap) =>
        Array.from({ length: words }, () => randomWord(r, randInt(r, 1, 8))).reduce((s, w) => s + ' '.repeat(randInt(r, 1, maxGap)) + w)
      return [
        'hello',
        'Hello World',
        'one  two',
        'a b c d e f g',
        'CodeArena  is   fun',
        'x    y',
        'Racecar racecar',
        'A',
        sentence(20, 1),
        sentence(40, 4),
        sentence(100, 2),
        sentence(150, 1),
      ]
    })(),
    referenceSolution: String.raw`print(' '.join(input().split()[::-1]))
`,
    starterCode: {
      javascript: String.raw`const line = require('fs').readFileSync(0, 'utf8').split('\n')[0].trimEnd()

function reverseWords(line) {
  // Write your solution here
  return line
}

console.log(reverseWords(line))
`,
      python: String.raw`def reverse_words(line):
    # Write your solution here
    return line


line = input()
print(reverse_words(line))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

string reverseWords(const string &line) {
    // Write your solution here
    return line;
}

int main() {
    string line;
    getline(cin, line);
    cout << reverseWords(line) << endl;
    return 0;
}
`,
    },
  },

  {
    slug: 'seed-longest-common-prefix',
    title: 'Longest Common Prefix',
    difficulty: 'easy',
    topic: 'Strings',
    description: [
      'You are given n words. Find the longest string that is a prefix of every word (every word starts with it).',
      'If the words have no common prefix, print NONE.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 200). Each of the next n lines contains one word of 1 to 100 lowercase letters.',
    outputFormat: 'Print the longest common prefix, or NONE if it is empty.',
    examples: [
      { input: '3\nflower\nflow\nflight', output: 'fl', explanation: 'All three words start with "fl", but not with "flo".' },
      { input: '3\ndog\nracecar\ncar', output: 'NONE', explanation: 'The words do not even share their first letter.' },
    ],
    testInputs: (() => {
      const r = seededRandom(104)
      const withPrefix = (prefix, count) => [count, ...Array.from({ length: count }, () => prefix + randomWord(r, randInt(r, prefix ? 0 : 1, 10), 3))].join('\n')
      return [
        '1\nalone',
        '2\nabc\nabc',
        '2\nabc\nabcd',
        '2\na\nb',
        '3\ninterview\ninternet\ninterval',
        '4\nprefix\npre\nprepare\npresent',
        '3\nzzz\nzz\nz',
        '2\nab\nba',
        withPrefix('code', 50),
        withPrefix('', 30),
        withPrefix(randomWord(r, 60), 200),
        withPrefix('arena', 120),
      ]
    })(),
    referenceSolution: String.raw`import os
import sys

words = sys.stdin.read().split()[1:]
prefix = os.path.commonprefix(words)
print(prefix if prefix else 'NONE')
`,
    starterCode: {
      javascript: String.raw`const lines = require('fs').readFileSync(0, 'utf8').trim().split('\n').map((l) => l.trim())
const n = Number(lines[0])
const words = lines.slice(1, 1 + n)

function longestCommonPrefix(words) {
  // Write your solution here (return 'NONE' if it is empty)
  return 'NONE'
}

console.log(longestCommonPrefix(words))
`,
      python: String.raw`def longest_common_prefix(words):
    # Write your solution here (return 'NONE' if it is empty)
    return 'NONE'


n = int(input())
words = [input().strip() for _ in range(n)]
print(longest_common_prefix(words))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

string longestCommonPrefix(const vector<string> &words) {
    // Write your solution here (return "NONE" if it is empty)
    return "NONE";
}

int main() {
    int n;
    cin >> n;
    vector<string> words(n);
    for (auto &w : words) cin >> w;
    cout << longestCommonPrefix(words) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Math
  {
    slug: 'seed-gcd-lcm',
    title: 'GCD and LCM',
    difficulty: 'easy',
    topic: 'Math',
    description: [
      'For each pair of positive integers a and b, print their greatest common divisor (GCD) and least common multiple (LCM).',
      'The LCM can be larger than 2^31, so use 64-bit integers where needed.',
    ],
    inputFormat: 'The first line contains T (1 ≤ T ≤ 100), the number of pairs. Each of the next T lines contains a and b (1 ≤ a, b ≤ 10^6).',
    outputFormat: 'For each pair, print its GCD and LCM on one line, separated by a space.',
    examples: [
      { input: '2\n12 18\n7 5', output: '6 36\n1 35', explanation: 'gcd(12, 18) = 6 and lcm = 12 · 18 / 6 = 36. 7 and 5 share no divisor, so the LCM is 35.' },
      { input: '1\n4 4', output: '4 4', explanation: 'A number is its own GCD and LCM.' },
    ],
    testInputs: (() => {
      const r = seededRandom(105)
      const pairs = (count, max) => [count, ...Array.from({ length: count }, () => `${randInt(r, 1, max)} ${randInt(r, 1, max)}`)].join('\n')
      return [
        '1\n1 1',
        '1\n1 1000000',
        '1\n1000000 1000000',
        '1\n999983 999979',
        '2\n6 4\n4 6',
        '3\n2 3\n10 100\n17 51',
        '1\n123456 7890',
        '1\n524288 786432',
        pairs(10, 100),
        pairs(50, 1000000),
        pairs(100, 1000000),
        pairs(100, 30),
      ]
    })(),
    referenceSolution: String.raw`import math

t = int(input())
for _ in range(t):
    a, b = map(int, input().split())
    g = math.gcd(a, b)
    print(g, a // g * b)
`,
    starterCode: {
      javascript: String.raw`const lines = require('fs').readFileSync(0, 'utf8').trim().split('\n')
const t = Number(lines[0])

function gcdAndLcm(a, b) {
  // Write your solution here: return [gcd, lcm]
  return [0, 0]
}

const out = []
for (let i = 1; i <= t; i++) {
  const [a, b] = lines[i].trim().split(/\s+/).map(Number)
  out.push(gcdAndLcm(a, b).join(' '))
}
console.log(out.join('\n'))
`,
      python: String.raw`def gcd_and_lcm(a, b):
    # Write your solution here: return (gcd, lcm)
    return 0, 0


t = int(input())
for _ in range(t):
    a, b = map(int, input().split())
    g, l = gcd_and_lcm(a, b)
    print(g, l)
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

// Return {gcd, lcm}
pair<long long, long long> gcdAndLcm(long long a, long long b) {
    // Write your solution here
    return {0, 0};
}

int main() {
    int t;
    cin >> t;
    while (t--) {
        long long a, b;
        cin >> a >> b;
        auto [g, l] = gcdAndLcm(a, b);
        cout << g << ' ' << l << '\n';
    }
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Sorting
  {
    slug: 'seed-min-abs-difference',
    title: 'Closest Pair of Numbers',
    difficulty: 'easy',
    topic: 'Sorting',
    description: [
      'You are given n integers. Find the smallest absolute difference |ai − aj| between two different positions i and j.',
      'Hint: after sorting, the closest pair is always next to each other.',
    ],
    inputFormat: 'The first line contains n (2 ≤ n ≤ 10^5). The second line contains n integers (−10^9 ≤ ai ≤ 10^9).',
    outputFormat: 'Print the smallest absolute difference.',
    examples: [
      { input: '5\n4 9 1 32 13', output: '3', explanation: 'Sorted: 1 4 9 13 32. The closest neighbours are 1 and 4 (difference 3).' },
      { input: '4\n10 -2 10 7', output: '0', explanation: 'The value 10 appears twice, so the difference is 0.' },
    ],
    testInputs: (() => {
      const r = seededRandom(106)
      // Distinct values far apart, so the answer is not simply 0
      const spread = (n, step) => {
        const values = Array.from({ length: n }, (_, i) => -1000000000 + i * step + randInt(r, 0, step - 1))
        for (let i = values.length - 1; i > 0; i--) {
          const j = randInt(r, 0, i)
          ;[values[i], values[j]] = [values[j], values[i]]
        }
        return values
      }
      return [
        arrayInput([1, 2]),
        arrayInput([-1000000000, 1000000000]),
        arrayInput([5, 5]),
        arrayInput([1, 10, 100, 1000]),
        arrayInput([-7, -3, 2, 9, 20]),
        arrayInput([100, 50, 75, 60]),
        arrayInput([0, -1, 1]),
        arrayInput(randomArray(r, 20, -100, 100)),
        arrayInput(spread(1000, 1000000)),
        arrayInput(spread(50000, 40000)),
        arrayInput(spread(70000, 25000)),
        arrayInput(randomArray(r, 100000, -1000000000, 1000000000).slice(0, 60000)),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.read().split()
n = int(data[0])
a = sorted(map(int, data[1:1 + n]))
print(min(a[i + 1] - a[i] for i in range(n - 1)))
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const nums = data.slice(1, 1 + n)

function minDifference(nums) {
  // Write your solution here
  return 0
}

console.log(minDifference(nums))
`,
      python: String.raw`def min_difference(nums):
    # Write your solution here
    return 0


n = int(input())
nums = list(map(int, input().split()))
print(min_difference(nums))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long minDifference(vector<long long> nums) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << minDifference(nums) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Binary Search
  {
    slug: 'seed-first-occurrence',
    title: 'First Occurrence',
    difficulty: 'easy',
    topic: 'Binary Search',
    description: [
      'You are given a sorted array of n integers (in non-decreasing order) and q queries. For each query value x, print the position (1-based) of the first element equal to x, or -1 if x is not in the array.',
      'The array is large: use binary search instead of scanning it for every query.',
    ],
    inputFormat:
      'The first line contains n and q (1 ≤ n ≤ 10^5, 1 ≤ q ≤ 500). The second line contains the n sorted integers (−10^9 ≤ ai ≤ 10^9). Each of the next q lines contains one query x.',
    outputFormat: 'For each query, print the answer on its own line.',
    examples: [
      { input: '6 3\n1 2 2 2 5 9\n2\n5\n3', output: '2\n5\n-1', explanation: 'The first 2 is at position 2, 5 is at position 5, and 3 is not in the array.' },
      { input: '1 2\n7\n7\n8', output: '1\n-1', explanation: 'The only element is 7.' },
    ],
    testInputs: (() => {
      const r = seededRandom(107)
      const test = (n, maxStep, q) => {
        const a = [randInt(r, -1000, 1000)]
        while (a.length < n) a.push(a[a.length - 1] + randInt(r, 0, maxStep))
        const queries = Array.from({ length: q }, () => (randInt(r, 0, 1) ? a[randInt(r, 0, n - 1)] : randInt(r, a[0] - 5, a[n - 1] + 5)))
        return lines(`${n} ${q}`, a.join(' '), ...queries)
      }
      return [
        '1 1\n5\n5',
        '1 1\n5\n4',
        '5 3\n3 3 3 3 3\n3\n2\n4',
        '5 5\n-10 -5 0 5 10\n-10\n10\n0\n1\n-11',
        '3 2\n-1000000000 0 1000000000\n1000000000\n-1000000000',
        '8 4\n1 1 2 2 3 3 4 4\n1\n2\n3\n4',
        test(20, 2, 10),
        test(1000, 3, 100),
        test(100000, 1, 500),
        test(100000, 2, 500),
        test(50000, 3, 300),
      ]
    })(),
    referenceSolution: String.raw`import sys
from bisect import bisect_left

data = sys.stdin.read().split()
n, q = int(data[0]), int(data[1])
a = list(map(int, data[2:2 + n]))
out = []
for x in map(int, data[2 + n:2 + n + q]):
    i = bisect_left(a, x)
    out.append(str(i + 1) if i < n and a[i] == x else '-1')
print('\n'.join(out))
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const [n, q] = data
const nums = data.slice(2, 2 + n)
const queries = data.slice(2 + n, 2 + n + q)

function firstOccurrence(nums, x) {
  // Write your solution here: 1-based position, or -1
  return -1
}

console.log(queries.map((x) => firstOccurrence(nums, x)).join('\n'))
`,
      python: String.raw`import sys


def first_occurrence(nums, x):
    # Write your solution here: 1-based position, or -1
    return -1


data = sys.stdin.read().split()
n, q = int(data[0]), int(data[1])
nums = list(map(int, data[2:2 + n]))
queries = list(map(int, data[2 + n:2 + n + q]))
print('\n'.join(str(first_occurrence(nums, x)) for x in queries))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int firstOccurrence(const vector<long long> &nums, long long x) {
    // Write your solution here: 1-based position, or -1
    return -1;
}

int main() {
    int n, q;
    cin >> n >> q;
    vector<long long> nums(n);
    for (auto &v : nums) cin >> v;
    while (q--) {
        long long x;
        cin >> x;
        cout << firstOccurrence(nums, x) << '\n';
    }
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Hashing
  {
    slug: 'seed-first-unique-character',
    title: 'First Unique Character',
    difficulty: 'easy',
    topic: 'Hashing',
    description: [
      'You are given a string of lowercase letters. Find the first character that appears exactly once in the whole string, and print its position (1-based).',
      'If every character repeats, print -1.',
    ],
    inputFormat: 'One line: a string s of 1 to 10^5 lowercase letters.',
    outputFormat: 'Print the position of the first unique character, or -1.',
    examples: [
      { input: 'leetcode', output: '1', explanation: '"l" appears only once and is the first character.' },
      { input: 'aabb', output: '-1', explanation: 'Both letters appear twice.' },
    ],
    testInputs: (() => {
      const r = seededRandom(108)
      return [
        'z',
        'zz',
        'abcabd',
        'loveleetcode',
        'aabbccddeeffg',
        'abba',
        'xyzzyx',
        'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxy',
        randomWord(r, 1000, 26),
        randomWord(r, 100000, 26),
        'ab'.repeat(49999) + 'c',
        randomWord(r, 50000, 3) + 'q' + randomWord(r, 49999, 3),
      ]
    })(),
    referenceSolution: String.raw`from collections import Counter

s = input().strip()
count = Counter(s)
print(next((i + 1 for i, c in enumerate(s) if count[c] == 1), -1))
`,
    starterCode: {
      javascript: String.raw`const s = require('fs').readFileSync(0, 'utf8').trim()

function firstUnique(s) {
  // Write your solution here: 1-based position, or -1
  return -1
}

console.log(firstUnique(s))
`,
      python: String.raw`def first_unique(s):
    # Write your solution here: 1-based position, or -1
    return -1


s = input().strip()
print(first_unique(s))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int firstUnique(const string &s) {
    // Write your solution here: 1-based position, or -1
    return -1;
}

int main() {
    string s;
    cin >> s;
    cout << firstUnique(s) << endl;
    return 0;
}
`,
    },
  },

  {
    slug: 'seed-valid-anagram',
    title: 'Valid Anagram',
    difficulty: 'easy',
    topic: 'Hashing',
    description: [
      'Two words are anagrams if one can be made by rearranging the letters of the other, using every letter exactly once.',
      'Given two words s and t, print YES if they are anagrams and NO otherwise.',
    ],
    inputFormat: 'Two lines: s and t, each 1 to 10^5 lowercase letters.',
    outputFormat: 'Print YES or NO.',
    examples: [
      { input: 'anagram\nnagaram', output: 'YES', explanation: 'Both words use the letters a, a, a, g, m, n, r.' },
      { input: 'rat\ncar', output: 'NO', explanation: '"rat" has a t, but "car" has a c instead.' },
    ],
    testInputs: (() => {
      const r = seededRandom(109)
      const shuffle = (word) => {
        const chars = word.split('')
        for (let i = chars.length - 1; i > 0; i--) {
          const j = randInt(r, 0, i)
          ;[chars[i], chars[j]] = [chars[j], chars[i]]
        }
        return chars.join('')
      }
      const big = randomWord(r, 100000, 26)
      const medium = randomWord(r, 5000, 5)
      return [
        'a\na',
        'a\nb',
        'ab\nba',
        'abc\nabcd',
        'aab\nabb',
        'listen\nsilent',
        'triangle\nintegral',
        'apple\npapel',
        'aaaa\naaa',
        lines(medium, shuffle(medium)),
        lines(big, shuffle(big)),
        lines(big, shuffle(big.slice(1) + (big[0] === 'a' ? 'b' : 'a'))),
      ]
    })(),
    referenceSolution: String.raw`from collections import Counter

s = input().strip()
t = input().strip()
print('YES' if Counter(s) == Counter(t) else 'NO')
`,
    starterCode: {
      javascript: String.raw`const [s, t] = require('fs').readFileSync(0, 'utf8').trim().split('\n').map((l) => l.trim())

function isAnagram(s, t) {
  // Write your solution here
  return false
}

console.log(isAnagram(s, t) ? 'YES' : 'NO')
`,
      python: String.raw`def is_anagram(s, t):
    # Write your solution here
    return False


s = input().strip()
t = input().strip()
print('YES' if is_anagram(s, t) else 'NO')
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

bool isAnagram(const string &s, const string &t) {
    // Write your solution here
    return false;
}

int main() {
    string s, t;
    cin >> s >> t;
    cout << (isAnagram(s, t) ? "YES" : "NO") << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Two Pointers
  {
    slug: 'seed-valid-palindrome',
    title: 'Valid Palindrome',
    difficulty: 'easy',
    topic: 'Two Pointers',
    description: [
      'A sentence is a palindrome if it reads the same forwards and backwards after you remove every character that is not a letter or a digit and ignore upper/lower case.',
      'Print YES if the given sentence is a palindrome and NO otherwise. Try two pointers, one at each end, moving towards the middle.',
    ],
    inputFormat:
      'One line of 1 to 10^5 printable ASCII characters (letters, digits, spaces and punctuation). It does not start with a space.',
    outputFormat: 'Print YES or NO.',
    examples: [
      { input: 'A man, a plan, a canal: Panama', output: 'YES', explanation: 'Only letters left, lower case: "amanaplanacanalpanama", which is a palindrome.' },
      { input: 'race a car', output: 'NO', explanation: '"raceacar" read backwards is "racaecar".' },
    ],
    testInputs: (() => {
      const r = seededRandom(110)
      const ALNUM = 'abcdefghijklmnopqrstuvwxyz0123456789'
      const NOISE = ' ,.!?:;-\''
      // A palindrome of `half` letters/digits each side, with random case and punctuation mixed in
      const palindrome = (half) => {
        const left = Array.from({ length: half }, () => ALNUM[randInt(r, 0, ALNUM.length - 1)])
        const core = [...left, ...left.slice().reverse()]
        return core
          .map((c) => (randInt(r, 0, 1) ? c.toUpperCase() : c) + (randInt(r, 0, 3) === 0 ? NOISE[randInt(r, 0, NOISE.length - 1)] : ''))
          .join('')
      }
      const broken = (text) => {
        const chars = text.split('')
        const i = chars.findIndex((c, k) => k > chars.length / 3 && /[a-z]/i.test(c))
        chars[i] = chars[i].toLowerCase() === 'q' ? 'w' : 'q'
        return chars.join('')
      }
      const big = palindrome(38000)
      return [
        'a',
        'ab',
        'Aa',
        '.,!?',
        '0P',
        'No lemon, no melon',
        'Was it a car or a cat I saw?',
        '12321',
        '12 3 4 21',
        palindrome(200),
        big,
        broken(big),
      ]
    })(),
    referenceSolution: String.raw`s = [c.lower() for c in input() if c.isalnum()]
print('YES' if s == s[::-1] else 'NO')
`,
    starterCode: {
      javascript: String.raw`const line = require('fs').readFileSync(0, 'utf8').split('\n')[0].replace(/\r$/, '')

function isPalindrome(line) {
  // Write your solution here
  return false
}

console.log(isPalindrome(line) ? 'YES' : 'NO')
`,
      python: String.raw`def is_palindrome(line):
    # Write your solution here
    return False


line = input()
print('YES' if is_palindrome(line) else 'NO')
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

bool isPalindrome(const string &line) {
    // Write your solution here
    return false;
}

int main() {
    string line;
    getline(cin, line);
    cout << (isPalindrome(line) ? "YES" : "NO") << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Stack/Queue
  {
    slug: 'seed-balanced-brackets',
    title: 'Balanced Brackets',
    difficulty: 'easy',
    topic: 'Stack/Queue',
    description: [
      'A string of brackets ( ) [ ] { } is balanced if every opening bracket is closed by the same type of bracket, in the right order.',
      'Print YES if the given string is balanced and NO otherwise.',
    ],
    inputFormat: 'One line: a string of 1 to 10^5 characters, each one of ( ) [ ] { }.',
    outputFormat: 'Print YES or NO.',
    examples: [
      { input: '([]{})', output: 'YES', explanation: 'Every bracket is closed in the right order.' },
      { input: '([)]', output: 'NO', explanation: 'The "(" is closed by "]" before its own ")".' },
    ],
    testInputs: (() => {
      const r = seededRandom(111)
      const PAIRS = ['()', '[]', '{}']
      // A random balanced string of `pairs` bracket pairs
      const balanced = (pairs) => {
        let out = ''
        const stack = []
        let left = pairs
        while (left > 0 || stack.length) {
          if (left > 0 && (stack.length === 0 || randInt(r, 0, 1))) {
            const p = PAIRS[randInt(r, 0, 2)]
            out += p[0]
            stack.push(p[1])
            left--
          } else out += stack.pop()
        }
        return out
      }
      const big = balanced(50000)
      return [
        '(',
        ')',
        '()',
        ')(',
        '{[()()]}',
        '((((',
        '([]',
        '[(])',
        '{}{}{}[]()',
        balanced(500),
        big,
        big.slice(0, -1) + (big.endsWith(')') ? ']' : ')'),
      ]
    })(),
    referenceSolution: String.raw`s = input().strip()
match = {')': '(', ']': '[', '}': '{'}
stack = []
ok = True
for c in s:
    if c in '([{':
        stack.append(c)
    elif not stack or stack.pop() != match[c]:
        ok = False
        break
print('YES' if ok and not stack else 'NO')
`,
    starterCode: {
      javascript: String.raw`const s = require('fs').readFileSync(0, 'utf8').trim()

function isBalanced(s) {
  // Write your solution here
  return false
}

console.log(isBalanced(s) ? 'YES' : 'NO')
`,
      python: String.raw`def is_balanced(s):
    # Write your solution here
    return False


s = input().strip()
print('YES' if is_balanced(s) else 'NO')
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

bool isBalanced(const string &s) {
    // Write your solution here
    return false;
}

int main() {
    string s;
    cin >> s;
    cout << (isBalanced(s) ? "YES" : "NO") << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Recursion
  {
    slug: 'seed-tower-of-hanoi',
    title: 'Tower of Hanoi',
    difficulty: 'easy',
    topic: 'Recursion',
    description: [
      'There are 3 pegs, numbered 1 to 3. Peg a holds n disks, largest at the bottom. Move all of them to peg b. You may move one top disk at a time, and a disk may never be put on a smaller one.',
      'Print the shortest sequence of moves (it is unique). Recursion: move n − 1 disks out of the way, move the largest disk, then move the n − 1 disks on top of it.',
    ],
    inputFormat: 'One line with n, a and b (1 ≤ n ≤ 8, 1 ≤ a, b ≤ 3, a ≠ b).',
    outputFormat: 'Print the number of moves on the first line. Then print each move as "x y": move the top disk from peg x to peg y.',
    examples: [
      { input: '2 1 3', output: '3\n1 2\n1 3\n2 3', explanation: 'Small disk to peg 2, large disk to peg 3, small disk on top of it.' },
      { input: '1 2 1', output: '1\n2 1', explanation: 'One disk needs one move.' },
    ],
    testInputs: ['1 1 2', '1 3 2', '2 3 1', '3 1 3', '3 2 3', '4 1 2', '5 3 1', '6 1 3', '7 2 1', '8 1 3', '8 3 2'],
    referenceSolution: String.raw`import sys

sys.setrecursionlimit(10000)
n, a, b = map(int, input().split())
moves = []


def hanoi(k, src, dst):
    if k == 0:
        return
    spare = 6 - src - dst
    hanoi(k - 1, src, spare)
    moves.append(f'{src} {dst}')
    hanoi(k - 1, spare, dst)


hanoi(n, a, b)
print(len(moves))
print('\n'.join(moves))
`,
    starterCode: {
      javascript: String.raw`const [n, a, b] = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const moves = [] // push strings like '1 3'

function hanoi(k, from, to) {
  // Write your solution here
}

hanoi(n, a, b)
console.log(moves.length)
if (moves.length) console.log(moves.join('\n'))
`,
      python: String.raw`moves = []  # append strings like '1 3'


def hanoi(k, src, dst):
    # Write your solution here
    pass


n, a, b = map(int, input().split())
hanoi(n, a, b)
print(len(moves))
if moves:
    print('\n'.join(moves))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

vector<pair<int, int>> moves;

void hanoi(int k, int from, int to) {
    // Write your solution here
}

int main() {
    int n, a, b;
    cin >> n >> a >> b;
    hanoi(n, a, b);
    cout << moves.size() << '\n';
    for (auto [x, y] : moves) cout << x << ' ' << y << '\n';
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Greedy
  {
    slug: 'seed-minimum-coins',
    title: 'Fewest Coins',
    difficulty: 'easy',
    topic: 'Greedy',
    description: [
      'A country has coins worth 1, 2, 5, 10, 20, 50, 100, 200, 500 and 2000. You have as many of each as you want.',
      'Pay exactly N using as few coins as possible, and print how many coins you need. For these coin values, always taking the largest coin that still fits gives the best answer.',
    ],
    inputFormat: 'One line with N (1 ≤ N ≤ 10^9).',
    outputFormat: 'Print the minimum number of coins.',
    examples: [
      { input: '93', output: '5', explanation: '93 = 50 + 20 + 20 + 2 + 1.' },
      { input: '2600', output: '3', explanation: '2600 = 2000 + 500 + 100.' },
    ],
    testInputs: ['1', '2', '3', '4', '9', '99', '388', '1999', '2000', '123456', '987654321', '1000000000'],
    referenceSolution: String.raw`n = int(input())
count = 0
for coin in [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1]:
    count += n // coin
    n %= coin
print(count)
`,
    starterCode: {
      javascript: String.raw`const n = Number(require('fs').readFileSync(0, 'utf8').trim())

function fewestCoins(n) {
  // Write your solution here
  return 0
}

console.log(fewestCoins(n))
`,
      python: String.raw`def fewest_coins(n):
    # Write your solution here
    return 0


n = int(input())
print(fewest_coins(n))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long fewestCoins(long long n) {
    // Write your solution here
    return 0;
}

int main() {
    long long n;
    cin >> n;
    cout << fewestCoins(n) << endl;
    return 0;
}
`,
    },
  },
]
