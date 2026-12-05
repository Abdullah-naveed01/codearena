import { env } from '../../config/env.js'
import * as judge0 from './judge0.js'
import * as local from './localRunner.js'

/*
  Picks the code runner from JUDGE_MODE (server/.env):
    judge0 (default)  Judge0's sandbox, remote: the only safe choice for real users.
    local             node / python / g++ on this computer: development and demos on your own laptop only.
  Both export runTests(language, code, inputs, limits, { onProgress }) with the same result shape.
*/
export const JUDGE_MODE = env.JUDGE_MODE === 'local' ? 'local' : 'judge0'
const runner = JUDGE_MODE === 'local' ? local : judge0

export function runTests(language, code, inputs, limits, options) {
  return runner.runTests(language, code, inputs, limits, options)
}

// Printed once when the server starts
export function describeJudge() {
  if (env.JUDGE_MODE !== 'local' && env.JUDGE_MODE !== 'judge0') {
    console.warn(`[judge] unknown JUDGE_MODE "${env.JUDGE_MODE}": using judge0`)
  }
  if (JUDGE_MODE === 'judge0') {
    const list = judge0.judge0Backends().map((b) => `${b.name} ${b.host}`).join(', then ')
    console.log(`[judge] Judge0: ${list}; up to ${env.JUDGE_MAX_WAIT_SECONDS} s per try, one automatic retry`)
    return
  }

  const line = '!'.repeat(78)
  console.warn(
    [
      line,
      '!!  JUDGE_MODE=local: players\' code runs ON THIS COMPUTER (node / python / g++).',
      '!!  This is NOT a secure sandbox. Use it only for development and demos on your',
      '!!  own laptop, with people you trust. NEVER use it in production or on a server',
      '!!  that strangers can reach. Remove JUDGE_MODE=local to go back to Judge0.',
      line,
    ].join('\n')
  )
  if (env.JUDGE_SANDBOX_USER) {
    try {
      const sandbox = local.sandboxConfig()
      const lastUid = sandbox.baseUid + sandbox.slots - 1
      console.log(`[judge] local sandbox: players' programs run as "${env.JUDGE_SANDBOX_USER}" (uids ${sandbox.baseUid}-${lastUid}, one per run)`)
    } catch (err) {
      console.error(`[judge] local sandbox: NOT AVAILABLE - ${err.message}. Every Run/Submit will fail until this is fixed.`)
    }
  }
  const tools = local.findLocalTools()
  for (const [name, tool] of Object.entries(tools)) {
    console.log(tool.missing ? `[judge] local ${name}: MISSING - ${tool.missing}` : `[judge] local ${name}: ${tool.version} (${tool.command.join(' ')})`)
  }
}
