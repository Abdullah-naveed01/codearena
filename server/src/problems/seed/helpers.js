/*
  Helpers for writing the seed problems' test inputs.
  Random tests use a small seeded generator, so every run of the seed script builds exactly
  the same tests (no Math.random).
*/

// Seeded pseudo-random generator: returns a function giving numbers in [0, 1)
export function seededRandom(seed) {
  let state = seed % 2147483648
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

// A random integer in [min, max]
export const randInt = (random, min, max) => min + Math.floor(random() * (max - min + 1))

// n random integers in [min, max]
export const randomArray = (random, n, min, max) => Array.from({ length: n }, () => randInt(random, min, max))

// n random lowercase letters from the first `letters` letters of the alphabet
export const randomWord = (random, n, letters = 26) =>
  Array.from({ length: n }, () => String.fromCharCode(97 + randInt(random, 0, letters - 1))).join('')

// The usual "n on the first line, the numbers on the second line" input
export const arrayInput = (nums) => `${nums.length}\n${nums.join(' ')}`

// Lines joined into one input
export const lines = (...parts) => parts.join('\n')
