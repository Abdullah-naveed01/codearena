import { arrayInput, lines, randInt, randomArray, randomWord, seededRandom } from './helpers.js'

/*
  The 7 hard seed problems (same shape as easy.js). The large hidden tests (n up to 10^5)
  need the efficient solution: O(n log n) or O(n). An O(n^2) solution runs out of time.
*/

export const HARD_PROBLEMS = [
  // ---------------------------------------------------------------- Dynamic Programming
  {
    slug: 'seed-longest-increasing-subsequence',
    title: 'Longest Increasing Subsequence',
    difficulty: 'hard',
    topic: 'Dynamic Programming',
    description: [
      'You are given an array of n integers. A subsequence keeps some of the elements in their original order (they do not have to be next to each other).',
      'Find the length of the longest strictly increasing subsequence. The usual O(n^2) DP is too slow for n = 10^5: keep, for every length, the smallest possible last element, and update it with binary search.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (−10^9 ≤ ai ≤ 10^9).',
    outputFormat: 'Print the length of the longest strictly increasing subsequence.',
    examples: [
      { input: '8\n10 9 2 5 3 7 101 18', output: '4', explanation: 'For example 2, 3, 7, 101.' },
      { input: '4\n7 7 7 7', output: '1', explanation: 'Equal values do not count as increasing.' },
    ],
    testInputs: (() => {
      const r = seededRandom(301)
      const n = 100000
      return [
        arrayInput([5]),
        arrayInput([1, 2]),
        arrayInput([2, 1]),
        arrayInput([0, 1, 0, 3, 2, 3]),
        arrayInput([-1000000000, 1000000000, 0]),
        arrayInput([3, 10, 2, 1, 20, 4, 6, 7]),
        arrayInput(randomArray(r, 1000, -1000, 1000)),
        arrayInput(randomArray(r, n, -100000, 100000)),
        arrayInput(Array.from({ length: n }, (_, i) => i + 1)),
        arrayInput(Array.from({ length: n }, (_, i) => n - i)),
        arrayInput(Array.from({ length: n }, (_, i) => (i % 1000) * 100 + randInt(r, 0, 99))),
        arrayInput(Array.from({ length: n }, (_, i) => i + randInt(r, -50, 50))),
      ]
    })(),
    referenceSolution: String.raw`import sys
from bisect import bisect_left

data = sys.stdin.buffer.read().split()
n = int(data[0])
tails = []  # tails[k] = smallest last element of an increasing subsequence of length k + 1
for x in map(int, data[1:1 + n]):
    i = bisect_left(tails, x)
    if i == len(tails):
        tails.append(x)
    else:
        tails[i] = x
print(len(tails))
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const nums = data.slice(1, 1 + n)

function longestIncreasing(nums) {
  // Write your solution here
  return 0
}

console.log(longestIncreasing(nums))
`,
      python: String.raw`import sys


def longest_increasing(nums):
    # Write your solution here
    return 0


data = sys.stdin.read().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))
print(longest_increasing(nums))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int longestIncreasing(const vector<long long> &nums) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << longestIncreasing(nums) << endl;
    return 0;
}
`,
    },
  },

  {
    slug: 'seed-edit-distance',
    title: 'Edit Distance',
    difficulty: 'hard',
    topic: 'Dynamic Programming',
    description: [
      'You can change a word with three operations: insert a letter, delete a letter, or replace a letter with another one. Each operation costs 1.',
      'Find the minimum cost to turn word s into word t. Use a DP table where cell (i, j) is the cost of turning the first i letters of s into the first j letters of t.',
    ],
    inputFormat: 'Two lines: s and t, each 1 to 1000 lowercase letters.',
    outputFormat: 'Print the minimum number of operations.',
    examples: [
      { input: 'horse\nros', output: '3', explanation: 'horse → rorse (replace h) → rose (delete r) → ros (delete e).' },
      { input: 'intention\nexecution', output: '5', explanation: 'For example: delete t, then replace i, n, n and add a c (5 operations).' },
    ],
    testInputs: (() => {
      const r = seededRandom(302)
      // t = s with a few random edits, so the answer is small but not obvious
      const edited = (s, edits) => {
        let t = s
        for (let e = 0; e < edits; e++) {
          const i = randInt(r, 0, t.length - 1)
          const kind = randInt(r, 0, 2)
          if (kind === 0) t = t.slice(0, i) + randomWord(r, 1) + t.slice(i)
          else if (kind === 1 && t.length > 1) t = t.slice(0, i) + t.slice(i + 1)
          else t = t.slice(0, i) + randomWord(r, 1) + t.slice(i + 1)
        }
        return t
      }
      const long = randomWord(r, 1000, 4)
      return [
        'a\na',
        'a\nb',
        'ab\nba',
        'abc\nabcdef',
        'kitten\nsitting',
        'sunday\nsaturday',
        'aaaa\nb',
        randomWord(r, 50, 3) + '\n' + randomWord(r, 60, 3),
        randomWord(r, 1000, 26) + '\n' + randomWord(r, 1000, 26),
        long + '\n' + edited(long, 40),
        randomWord(r, 1000, 2) + '\n' + randomWord(r, 700, 2),
        'a'.repeat(1000) + '\n' + 'a'.repeat(999) + 'b',
      ]
    })(),
    referenceSolution: String.raw`s = input().strip()
t = input().strip()
m = len(t)
prev = list(range(m + 1))
for i in range(1, len(s) + 1):
    cur = [i] + [0] * m
    c = s[i - 1]
    for j in range(1, m + 1):
        if c == t[j - 1]:
            cur[j] = prev[j - 1]
        else:
            cur[j] = 1 + min(prev[j - 1], prev[j], cur[j - 1])
    prev = cur
print(prev[m])
`,
    starterCode: {
      javascript: String.raw`const [s, t] = require('fs').readFileSync(0, 'utf8').trim().split('\n').map((l) => l.trim())

function editDistance(s, t) {
  // Write your solution here
  return 0
}

console.log(editDistance(s, t))
`,
      python: String.raw`def edit_distance(s, t):
    # Write your solution here
    return 0


s = input().strip()
t = input().strip()
print(edit_distance(s, t))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int editDistance(const string &s, const string &t) {
    // Write your solution here
    return 0;
}

int main() {
    string s, t;
    cin >> s >> t;
    cout << editDistance(s, t) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Stack/Queue
  {
    slug: 'seed-largest-rectangle-histogram',
    title: 'Largest Rectangle in a Histogram',
    difficulty: 'hard',
    topic: 'Stack/Queue',
    description: [
      'A histogram has n bars of width 1 standing next to each other; bar i has height hi. Find the area of the largest rectangle that fits completely inside the histogram.',
      'For each bar, the widest rectangle of its height reaches the nearest lower bar on each side. A stack of increasing heights finds all of them in one pass.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (0 ≤ hi ≤ 10^9).',
    outputFormat: 'Print the largest area (it can be larger than 2^31).',
    examples: [
      { input: '6\n2 1 5 6 2 3', output: '10', explanation: 'The bars of height 5 and 6 hold a rectangle 2 wide and 5 high.' },
      { input: '2\n2 4', output: '4', explanation: 'Either 2 · 2 or 1 · 4: both are 4.' },
    ],
    testInputs: (() => {
      const r = seededRandom(303)
      const n = 100000
      return [
        arrayInput([0]),
        arrayInput([7]),
        arrayInput([1000000000, 1000000000]),
        arrayInput([1, 1, 1, 1]),
        arrayInput([2, 1, 2]),
        arrayInput([6, 2, 5, 4, 5, 1, 6]),
        arrayInput([0, 3, 0, 3, 3]),
        arrayInput(randomArray(r, 1000, 0, 1000)),
        arrayInput(Array.from({ length: n }, (_, i) => i + 1)),
        arrayInput(Array.from({ length: n }, () => 100000)),
        arrayInput(randomArray(r, n, 0, 100000)),
        arrayInput(Array.from({ length: n }, (_, i) => Math.min(i, n - 1 - i) + randInt(r, 0, 9))),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n = int(data[0])
h = list(map(int, data[1:1 + n])) + [0]  # a 0 at the end empties the stack
stack = []  # indexes of bars with increasing heights
best = 0
for i, height in enumerate(h):
    while stack and h[stack[-1]] >= height:
        top = stack.pop()
        left = stack[-1] + 1 if stack else 0
        best = max(best, h[top] * (i - left))
    stack.append(i)
print(best)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const heights = data.slice(1, 1 + n)

function largestRectangle(heights) {
  // Write your solution here
  return 0
}

console.log(largestRectangle(heights))
`,
      python: String.raw`import sys


def largest_rectangle(heights):
    # Write your solution here
    return 0


data = sys.stdin.read().split()
n = int(data[0])
heights = list(map(int, data[1:1 + n]))
print(largest_rectangle(heights))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long largestRectangle(const vector<long long> &heights) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<long long> heights(n);
    for (auto &h : heights) cin >> h;
    cout << largestRectangle(heights) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Greedy
  {
    slug: 'seed-jump-game',
    title: 'Fewest Jumps to the End',
    difficulty: 'hard',
    topic: 'Greedy',
    description: [
      'You stand on the first of n squares. Square i holds a number ai: from there you can jump forward by any distance from 1 to ai. It is always possible to reach the last square.',
      'Find the fewest jumps needed to reach the last square. A DP over every jump is too slow when the numbers are big; a greedy pass that tracks how far the current number of jumps can reach is O(n).',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (0 ≤ ai ≤ 10^5).',
    outputFormat: 'Print the fewest number of jumps (0 if n = 1).',
    examples: [
      { input: '5\n2 3 1 1 4', output: '2', explanation: 'Jump from square 1 to square 2, then 3 squares to the end.' },
      { input: '5\n2 3 0 1 4', output: '2', explanation: 'Square 3 holds 0, but the path 1 → 2 → 5 avoids it.' },
    ],
    testInputs: (() => {
      const r = seededRandom(304)
      // Random values, then fixed wherever the end would not be reachable
      const reachable = (n, min, max) => {
        const a = randomArray(r, n, min, max)
        let farthest = 0
        for (let i = 0; i < n - 1; i++) {
          if (farthest === i && i + a[i] <= i) a[i] = randInt(r, 1, Math.max(1, max))
          farthest = Math.max(farthest, i + a[i])
        }
        return a
      }
      const n = 100000
      return [
        arrayInput([0]),
        arrayInput([1, 0]),
        arrayInput([100000, 0, 0]),
        arrayInput([1, 1, 1, 1, 1]),
        arrayInput([1, 2, 3]),
        arrayInput([1, 2, 1, 1, 1]),
        arrayInput([5, 9, 3, 2, 1, 0, 2, 3, 3, 1, 0, 0]),
        arrayInput(reachable(1000, 0, 10)),
        arrayInput(reachable(n, 0, 3)),
        arrayInput(reachable(n, 1000, 100000)),
        arrayInput(reachable(n, 0, 50)),
        arrayInput(Array.from({ length: n }, () => 1)),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n = int(data[0])
a = list(map(int, data[1:1 + n]))
jumps = 0
reach = 0     # farthest square reachable with the current number of jumps
farthest = 0  # farthest square reachable with one more jump
for i in range(n - 1):
    farthest = max(farthest, i + a[i])
    if i == reach:
        jumps += 1
        reach = farthest
print(jumps)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const nums = data.slice(1, 1 + n)

function fewestJumps(nums) {
  // Write your solution here
  return 0
}

console.log(fewestJumps(nums))
`,
      python: String.raw`import sys


def fewest_jumps(nums):
    # Write your solution here
    return 0


data = sys.stdin.read().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))
print(fewest_jumps(nums))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

int fewestJumps(const vector<int> &nums) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<int> nums(n);
    for (int &x : nums) cin >> x;
    cout << fewestJumps(nums) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Binary Search
  {
    slug: 'seed-split-array-largest-sum',
    title: 'Split the Array',
    difficulty: 'hard',
    topic: 'Binary Search',
    description: [
      'Split an array of n non-negative integers into exactly k non-empty blocks of consecutive elements. The cost of a split is the largest block sum.',
      'Find the smallest possible cost. Binary search on the answer: for a limit L, count greedily how many blocks you need so no block sum exceeds L.',
    ],
    inputFormat:
      'The first line contains n and k (1 ≤ k ≤ n ≤ 10^5). The second line contains n integers (0 ≤ ai ≤ 10^4).',
    outputFormat: 'Print the smallest possible largest block sum.',
    examples: [
      { input: '5 2\n7 2 5 10 8', output: '18', explanation: 'Split as [7, 2, 5] and [10, 8]: the sums are 14 and 18.' },
      { input: '5 2\n1 2 3 4 5', output: '9', explanation: 'Split as [1, 2, 3] and [4, 5]: the sums are 6 and 9.' },
    ],
    testInputs: (() => {
      const r = seededRandom(305)
      const test = (n, k, max) => lines(`${n} ${k}`, randomArray(r, n, 0, max).join(' '))
      return [
        '1 1\n0',
        '1 1\n10000',
        '3 3\n1 2 3',
        '3 1\n1 2 3',
        '4 2\n0 0 0 0',
        '6 3\n1 4 4 1 4 4',
        '7 4\n10 0 0 10 0 10 1',
        test(100, 7, 100),
        test(100000, 1, 10000),
        test(100000, 37, 10000),
        test(100000, 2000, 10000),
        test(100000, 99999, 10000),
      ]
    })(),
    referenceSolution: String.raw`import sys
from bisect import bisect_right
from itertools import accumulate

data = sys.stdin.buffer.read().split()
n, k = int(data[0]), int(data[1])
a = list(map(int, data[2:2 + n]))
prefix = [0] + list(accumulate(a))


def blocks_needed(limit):
    # Greedy: each block takes as many elements as fit (found with binary search on prefix sums)
    pos = 0
    count = 0
    while pos < n:
        pos = bisect_right(prefix, prefix[pos] + limit) - 1
        count += 1
        if count > k:
            break
    return count


lo, hi = max(a), prefix[n]
while lo < hi:
    mid = (lo + hi) // 2
    if blocks_needed(mid) <= k:
        hi = mid
    else:
        lo = mid + 1
print(lo)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const [n, k] = data
const nums = data.slice(2, 2 + n)

function splitArray(nums, k) {
  // Write your solution here
  return 0
}

console.log(splitArray(nums, k))
`,
      python: String.raw`import sys


def split_array(nums, k):
    # Write your solution here
    return 0


data = sys.stdin.read().split()
n, k = int(data[0]), int(data[1])
nums = list(map(int, data[2:2 + n]))
print(split_array(nums, k))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long splitArray(const vector<long long> &nums, int k) {
    // Write your solution here
    return 0;
}

int main() {
    int n, k;
    cin >> n >> k;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << splitArray(nums, k) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Sorting
  {
    slug: 'seed-count-inversions',
    title: 'Count Inversions',
    difficulty: 'hard',
    topic: 'Sorting',
    description: [
      'An inversion is a pair of positions i < j with ai > aj: two elements in the wrong order. Count the inversions in the array.',
      'Checking every pair is too slow for n = 10^5. Count them while merge sorting: when an element of the right half is placed before the remaining elements of the left half, each of those forms an inversion with it.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (−10^9 ≤ ai ≤ 10^9).',
    outputFormat: 'Print the number of inversions (it can be larger than 2^31).',
    examples: [
      { input: '5\n2 4 1 3 5', output: '3', explanation: 'The pairs (2, 1), (4, 1) and (4, 3).' },
      { input: '4\n4 3 2 1', output: '6', explanation: 'Every one of the 6 pairs is in the wrong order.' },
    ],
    testInputs: (() => {
      const r = seededRandom(306)
      const n = 100000
      return [
        arrayInput([1]),
        arrayInput([1, 2]),
        arrayInput([2, 1]),
        arrayInput([3, 3, 3]),
        arrayInput([1, 3, 2, 3, 1]),
        arrayInput([-1000000000, 1000000000, 0, -5]),
        arrayInput([5, 1, 4, 2, 3, 0]),
        arrayInput(randomArray(r, 1000, -1000, 1000)),
        arrayInput(randomArray(r, n, 0, 1000000)),
        arrayInput(Array.from({ length: n }, (_, i) => n - i)),
        arrayInput(Array.from({ length: n }, (_, i) => i)),
        arrayInput(randomArray(r, n, 0, 9)),
      ]
    })(),
    referenceSolution: String.raw`import sys

sys.setrecursionlimit(10000)
data = sys.stdin.buffer.read().split()
n = int(data[0])
a = list(map(int, data[1:1 + n]))


def sort_and_count(values):
    if len(values) <= 1:
        return values, 0
    mid = len(values) // 2
    left, x = sort_and_count(values[:mid])
    right, y = sort_and_count(values[mid:])
    merged = []
    count = x + y
    i = j = 0
    nl, nr = len(left), len(right)
    while i < nl and j < nr:
        if left[i] <= right[j]:
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1
            count += nl - i
    merged.extend(left[i:])
    merged.extend(right[j:])
    return merged, count


print(sort_and_count(a)[1])
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const nums = data.slice(1, 1 + n)

function countInversions(nums) {
  // Write your solution here
  return 0
}

console.log(countInversions(nums))
`,
      python: String.raw`import sys


def count_inversions(nums):
    # Write your solution here
    return 0


data = sys.stdin.read().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))
print(count_inversions(nums))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long countInversions(vector<long long> nums) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<long long> nums(n);
    for (auto &x : nums) cin >> x;
    cout << countInversions(nums) << endl;
    return 0;
}
`,
    },
  },

  // ---------------------------------------------------------------- Two Pointers
  {
    slug: 'seed-trapping-rain-water',
    title: 'Trapping Rain Water',
    difficulty: 'hard',
    topic: 'Two Pointers',
    description: [
      'n walls of width 1 stand next to each other; wall i has height hi. After it rains, water collects between the walls.',
      'Above each position the water rises to min(highest wall on its left, highest wall on its right). Compute the total amount of trapped water in O(n), for example with two pointers moving inwards from both ends.',
    ],
    inputFormat: 'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers (0 ≤ hi ≤ 10^5).',
    outputFormat: 'Print the total amount of trapped water (it can be larger than 2^31).',
    examples: [
      { input: '12\n0 1 0 2 1 0 1 3 2 1 2 1', output: '6', explanation: '1 + 1 + 2 + 1 + 1 units collect in the dips between the walls.' },
      { input: '6\n4 2 0 3 2 5', output: '9', explanation: 'The water rises to height 4 between the first and last wall: 2 + 4 + 1 + 2 = 9.' },
    ],
    testInputs: (() => {
      const r = seededRandom(307)
      const n = 100000
      return [
        arrayInput([5]),
        arrayInput([3, 3]),
        arrayInput([3, 0, 3]),
        arrayInput([1, 2, 3, 4, 5]),
        arrayInput([5, 4, 3, 2, 1]),
        arrayInput([5, 0, 0, 0, 1]),
        arrayInput([2, 0, 2, 0, 2, 0, 3]),
        arrayInput(randomArray(r, 1000, 0, 100)),
        arrayInput(randomArray(r, n, 0, 100000)),
        arrayInput([100000, ...Array(n - 2).fill(0), 100000]),
        arrayInput(Array.from({ length: n }, (_, i) => Math.abs(n / 2 - i) + randInt(r, 0, 5))),
        arrayInput(Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 100000 - i : 0))),
      ]
    })(),
    referenceSolution: String.raw`import sys

data = sys.stdin.buffer.read().split()
n = int(data[0])
h = list(map(int, data[1:1 + n]))
i, j = 0, n - 1
left_max = right_max = 0
water = 0
while i < j:
    if h[i] < h[j]:
        left_max = max(left_max, h[i])
        water += left_max - h[i]
        i += 1
    else:
        right_max = max(right_max, h[j])
        water += right_max - h[j]
        j -= 1
print(water)
`,
    starterCode: {
      javascript: String.raw`const data = require('fs').readFileSync(0, 'utf8').trim().split(/\s+/).map(Number)
const n = data[0]
const heights = data.slice(1, 1 + n)

function trappedWater(heights) {
  // Write your solution here
  return 0
}

console.log(trappedWater(heights))
`,
      python: String.raw`import sys


def trapped_water(heights):
    # Write your solution here
    return 0


data = sys.stdin.read().split()
n = int(data[0])
heights = list(map(int, data[1:1 + n]))
print(trapped_water(heights))
`,
      cpp: String.raw`#include <bits/stdc++.h>
using namespace std;

long long trappedWater(const vector<long long> &heights) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<long long> heights(n);
    for (auto &h : heights) cin >> h;
    cout << trappedWater(heights) << endl;
    return 0;
}
`,
    },
  },
]
