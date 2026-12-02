// A fixed problem used until the AI problem generator (M4) is built.
// Programs read from standard input and print to standard output.
// hiddenTests stay on the server: toPublicProblem() (problems/index.js) leaves them out.

// Reference solution (Kadane's algorithm), used to work out the answers to the big generated tests
function maxSubarraySum(nums) {
  let best = nums[0]
  let current = 0
  for (const x of nums) {
    current = Math.max(x, current + x)
    best = Math.max(best, current)
  }
  return best
}

// Small deterministic random generator, so the generated tests are the same on every server start
function seededRandom(seed) {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

function makeTest(nums) {
  return { input: `${nums.length}\n${nums.join(' ')}`, output: String(maxSubarraySum(nums)) }
}

function randomArray(length, min, max, seed) {
  const random = seededRandom(seed)
  return Array.from({ length }, () => min + Math.floor(random() * (max - min + 1)))
}

export const SAMPLE_PROBLEM = {
  id: 'sample-max-subarray',
  title: 'Maximum Subarray Sum',
  difficulty: 'medium',
  description: [
    'You are given an array of n integers. Find the largest possible sum of a contiguous subarray (a block of one or more neighbouring elements).',
    'The array can contain negative numbers. The subarray must contain at least one element.',
  ],
  inputFormat:
    'The first line contains n (1 ≤ n ≤ 10^5). The second line contains n integers a1 … an (−10^4 ≤ ai ≤ 10^4), separated by spaces.',
  outputFormat: 'Print a single integer: the maximum subarray sum.',
  examples: [
    {
      input: '9\n-2 1 -3 4 -1 2 1 -5 4',
      output: '6',
      explanation: 'The subarray [4, -1, 2, 1] has the largest sum, 6.',
    },
    {
      input: '3\n-3 -1 -2',
      output: '-1',
      explanation: 'All numbers are negative, so the best choice is the single element -1.',
    },
  ],
  // Never sent to the browser
  hiddenTests: [
    makeTest([5]),
    makeTest([-7]),
    makeTest([1, 2, 3, 4, 5]),
    makeTest([0, -1, 0, -2]),
    makeTest([-5, -1, -8, 2, 3, 4]),
    makeTest([10, -20, 3, 4, -1]),
    makeTest([2, -1, 2, 3, -9, 4, 1, -2]),
    // Large tests: a slow O(n²) solution runs out of time on these
    makeTest(randomArray(100000, -10000, 10000, 42)),
    makeTest(randomArray(100000, -10000, -1, 7)),
    makeTest(Array(100000).fill(10000)),
  ],
  // Starter code for each language: reads the input so players can focus on the solution
  starterCode: {
    javascript: `const lines = require('fs').readFileSync(0, 'utf8').trim().split('\\n')
const n = Number(lines[0])
const nums = lines[1].split(' ').map(Number)

function maxSubarraySum(nums) {
  // Write your solution here
  return 0
}

console.log(maxSubarraySum(nums))
`,
    python: `def max_subarray_sum(nums):
    # Write your solution here
    return 0


n = int(input())
nums = list(map(int, input().split()))
print(max_subarray_sum(nums))
`,
    cpp: `#include <bits/stdc++.h>
using namespace std;

long long maxSubarraySum(const vector<int>& nums) {
    // Write your solution here
    return 0;
}

int main() {
    int n;
    cin >> n;
    vector<int> nums(n);
    for (int i = 0; i < n; i++) cin >> nums[i];
    cout << maxSubarraySum(nums) << endl;
    return 0;
}
`,
  },
}
