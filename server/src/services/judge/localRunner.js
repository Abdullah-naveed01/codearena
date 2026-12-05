import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { env } from '../../config/env.js'
import AppError from '../../utils/AppError.js'
import { judgeCancelled } from './judge0.js'

/*
  LOCAL code runner: FOR DEVELOPMENT AND DEMOS ON YOUR OWN LAPTOP ONLY (JUDGE_MODE=local).
  Same runTests() and result shape as judge0.js, but the code runs on this computer:
    JavaScript with node, Python with python, C++ compiled with g++.

  What it does to limit the damage (best effort, NOT a secure sandbox):
  - Every run gets a fresh temporary folder as its working directory, deleted afterwards.
  - The program gets an almost empty environment: none of the server's secrets (.env) are passed on.
  - Time limit: the process is killed after the time limit (+ a small start-up allowance) -> time_limit.
  - Output limit: killed after 1 MB of output.
  - JavaScript: Node's permission model (--permission): it may only read its own temporary folder;
    no writing elsewhere, no child processes, no network, no native add-ons. Heap limited to the memory limit.
  - Python: an audit hook (sys.addaudithook, installed before the player's code runs) refuses opening files
    outside the temporary folder and Python's own library, listing other folders, starting processes,
    sockets and ctypes. Runs in isolated mode (-I).
  - C++: only the temporary folder + empty environment; a compiled program can do anything the user can.
  - Memory limit: Node's heap limit everywhere; on Linux/macOS also `ulimit -v` for Python and C++.
    Windows has no simple per-process memory limit, so Python and C++ have none there.
  That is why the server prints a warning at start: never use this mode on a server or with people you do
  not trust. Judge0 (the default) runs code in a real sandbox.
*/

const STARTUP_ALLOWANCE_MS = 500 // starting node / python takes ~50-150 ms on a laptop
const COMPILE_TIMEOUT_MS = 30_000
const MAX_OUTPUT_BYTES = 1_000_000
const PARALLEL = Math.max(1, Math.min(4, (os.availableParallelism?.() ?? 2) - 1))
const IS_WINDOWS = process.platform === 'win32'

// Windows crash codes (as unsigned exit codes) and POSIX signals, in the words Judge0 uses
const CRASH_MESSAGES = {
  3221225477: 'Segmentation fault: the program accessed invalid memory', // 0xC0000005 access violation
  3221225725: 'The program crashed: stack overflow (too deep recursion?)', // 0xC00000FD
  3221225620: 'Arithmetic error, e.g. division by zero', // 0xC0000094 integer divide by zero
  3221226505: 'The program aborted', // 0xC0000409 (abort / failed check)
  SIGSEGV: 'Segmentation fault: the program accessed invalid memory (SIGSEGV)',
  SIGFPE: 'Arithmetic error, e.g. division by zero (SIGFPE)',
  SIGABRT: 'The program aborted (SIGABRT)',
  SIGKILL: 'The program was killed, probably for using too much memory',
}

// The Python audit hook. Python runs: python -I -c <GUARD> solution.py
const PYTHON_GUARD = `
import os, sys
_root = os.path.realpath(os.getcwd())
_read_roots = {_root} | {os.path.realpath(p) for p in (sys.prefix, sys.base_prefix, sys.exec_prefix, sys.base_exec_prefix)}
def _inside(p, roots):
    p = os.path.realpath(os.fsdecode(p))
    return any(p == r or p.startswith(r + os.sep) for r in roots)
_BLOCKED = ('subprocess.', 'os.exec', 'os.spawn', 'os.posix_spawn', 'os.fork', 'os.system', 'os.startfile', 'os.kill',
            'socket.', 'ctypes.', 'winreg.', '_winapi.', 'os.putenv', 'os.unsetenv', 'webbrowser.')
_WRITES = ('os.remove', 'os.rename', 'os.rmdir', 'os.mkdir', 'os.chmod', 'os.truncate', 'os.link', 'os.symlink', 'shutil.')
def _guard(event, args):
    if event == 'open':
        file, mode, flags = args
        if isinstance(file, int):
            return
        writing = bool(flags & (os.O_WRONLY | os.O_RDWR | os.O_APPEND | os.O_CREAT)) or any(c in (mode or '') for c in 'wax+')
        if not _inside(file, {_root} if writing else _read_roots):
            raise PermissionError('CodeArena: no access to files outside the program folder')
    elif event in ('os.listdir', 'os.scandir') and args and args[0] is not None and not isinstance(args[0], int):
        if not _inside(args[0], _read_roots):
            raise PermissionError('CodeArena: no access to folders outside the program folder')
    elif event.startswith(_WRITES) and args and isinstance(args[0], (str, bytes, os.PathLike)):
        if not _inside(args[0], {_root}):
            raise PermissionError('CodeArena: no changes outside the program folder')
    elif event.startswith(_BLOCKED):
        raise PermissionError('CodeArena: ' + event + ' is not allowed')
sys.addaudithook(_guard)
_file = sys.argv[1]
sys.argv = [_file]
with open(_file, encoding='utf-8') as _f:
    _code = compile(_f.read(), 'solution.py', 'exec')
exec(_code, {'__name__': '__main__', '__builtins__': __builtins__})
`

// ---- Finding the tools (once) ----

// [command, ...args] from a setting like "py -3" or a path with spaces in quotes
function splitCommand(text) {
  return (text.match(/"[^"]+"|\S+/g) ?? []).map((part) => part.replace(/^"|"$/g, ''))
}

function tryVersion(command, args) {
  const result = spawnSync(command, [...args, '--version'], { encoding: 'utf8', timeout: 10_000, windowsHide: true })
  const text = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim()
  // Windows' "python" can be a Microsoft Store shortcut that only prints an install message
  if (result.error || result.status !== 0 || /Microsoft Store|was not found/i.test(text)) return null
  return text.split('\n')[0]
}

let tools = null

/*
  Finds node, python and g++. For Python it uses the real python.exe (not the "py" launcher), so a
  time-limit kill stops the program itself. Returns { node, python, gxx }: each { command, version } or
  { missing: 'how to install' }.
*/
export function findLocalTools() {
  if (tools) return tools
  const result = { node: { command: [process.execPath], version: `Node ${process.versions.node}` } }

  const pythonCandidates = env.LOCAL_PYTHON ? [splitCommand(env.LOCAL_PYTHON)] : [['python3'], ['python'], ['py', '-3']]
  result.python = { missing: 'Python 3 not found: install it from python.org (tick "Add python.exe to PATH"), or set LOCAL_PYTHON' }
  for (const [command, ...args] of pythonCandidates) {
    const version = tryVersion(command, args)
    if (!version) continue
    const exe = spawnSync(command, [...args, '-c', 'import sys; print(sys.executable)'], { encoding: 'utf8', timeout: 10_000, windowsHide: true })
    result.python = { command: [exe.stdout?.trim() || command, ...(exe.stdout?.trim() ? [] : args)], version }
    break
  }

  const gxx = splitCommand(env.LOCAL_GXX)
  const gxxVersion = tryVersion(gxx[0], gxx.slice(1))
  result.gxx = gxxVersion
    ? { command: gxx, version: gxxVersion }
    : { missing: 'g++ not found: install MSYS2 (msys2.org) and its "mingw-w64-ucrt-x86_64-gcc" package, add C:/msys64/ucrt64/bin to PATH, or set LOCAL_GXX' }
  tools = result
  return tools
}

// ---- Running ----

// The few environment variables a program needs; nothing from the server's .env
function childEnv(folder) {
  const keep = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'windir', 'LANG']
  const result = Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]]))
  return { ...result, TEMP: folder, TMP: folder, TMPDIR: folder, HOME: folder, USERPROFILE: folder, PYTHONIOENCODING: 'utf-8' }
}

// On Linux/macOS a memory limit can be set with `ulimit -v` before starting the program
function withMemoryLimit(command, args, memoryMb) {
  if (IS_WINDOWS) return [command, args]
  return ['/bin/sh', ['-c', `ulimit -v ${memoryMb * 1024} && exec "$0" "$@"`, command, ...args]]
}

/*
  Runs one program with stdin = input. Resolves { status, stdout, stderr, timeMs, message, exitCode }.
*/
function runProcess(command, args, { cwd, input, timeLimitMs, signal }) {
  return new Promise((resolve) => {
    const started = Date.now()
    const child = spawn(command, args, { cwd, env: childEnv(cwd), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let bytes = 0
    let killedFor = null // 'time' | 'output'

    const kill = (reason) => {
      if (killedFor) return
      killedFor = reason
      child.kill('SIGKILL')
    }
    const timer = setTimeout(() => kill('time'), timeLimitMs)
    const onAbort = () => kill('aborted')
    signal?.addEventListener('abort', onAbort, { once: true })
    const collect = (which) => (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_OUTPUT_BYTES) return kill('output')
      if (which === 'out') stdout += chunk
      else stderr += chunk
    }
    child.stdout.setEncoding('utf8').on('data', collect('out'))
    child.stderr.setEncoding('utf8').on('data', collect('err'))
    child.stdin.on('error', () => {}) // the program may exit without reading all of its input
    child.stdin.end(input)

    child.on('error', (err) => {
      clearTimeout(timer)
      resolve({ status: 'runtime_error', stdout, stderr, timeMs: 0, message: `Could not start the program (${err.message})`, startFailed: true })
    })
    child.on('close', (code, exitSignal) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      const timeMs = Date.now() - started
      const base = { stdout, stderr, timeMs, exitCode: code }
      if (killedFor === 'aborted') return resolve({ ...base, status: 'runtime_error', message: 'Cancelled', aborted: true })
      if (killedFor === 'time') return resolve({ ...base, status: 'time_limit', message: null })
      if (killedFor === 'output') return resolve({ ...base, status: 'runtime_error', message: 'The program wrote too much output' })
      if (code === 0) return resolve({ ...base, status: 'ok', message: null })
      const crash = CRASH_MESSAGES[exitSignal] ?? CRASH_MESSAGES[code >>> 0]
      const outOfMemory = /heap out of memory|MemoryError|bad_alloc/i.test(stderr)
      const message = outOfMemory
        ? 'The program ran out of memory'
        : crash ?? `The program exited with an error (exit code ${code ?? exitSignal})`
      resolve({ ...base, status: 'runtime_error', message })
    })
  })
}

// Runs jobs with at most `limit` at the same time, results in order
async function inParallel(items, limit, job) {
  const results = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await job(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

// What to run for each language: the source file name, an optional compile step, and the run command
function plan(language, folder, limits) {
  const found = findLocalTools()
  const need = (tool) => {
    if (found[tool].missing) throw Object.assign(new AppError(503, `Local judge: ${found[tool].missing}`), { judgeFailure: true })
    return found[tool].command
  }
  if (language === 'javascript') {
    const [node] = need('node')
    return {
      file: 'solution.js',
      run: [node, ['--permission', `--allow-fs-read=${folder}`, `--max-old-space-size=${limits.memoryLimitMb}`, '--disable-warning=SecurityWarning', 'solution.js']],
    }
  }
  if (language === 'python') {
    const [python, ...args] = need('python')
    return { file: 'solution.py', run: withMemoryLimit(python, [...args, '-I', '-X', 'utf8', '-c', PYTHON_GUARD, 'solution.py'], limits.memoryLimitMb) }
  }
  if (language === 'cpp') {
    const [gxx, ...args] = need('gxx')
    const exe = path.join(folder, IS_WINDOWS ? 'solution.exe' : 'solution')
    return {
      file: 'solution.cpp',
      compile: [gxx, [...args, '-std=c++17', '-O2', '-o', exe, 'solution.cpp']],
      run: withMemoryLimit(exe, [], limits.memoryLimitMb),
    }
  }
  throw new AppError(400, `Unsupported language: ${language}`)
}

export async function runTests(language, code, inputs, limits, { onProgress, signal } = {}) {
  if (signal?.aborted) throw judgeCancelled()
  const started = Date.now()
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'codearena-run-'))
  try {
    const steps = plan(language, folder, limits)
    await fs.writeFile(path.join(folder, steps.file), code, 'utf8')
    onProgress?.({ stage: 'running', seconds: 0, backend: 'local' })

    if (steps.compile) {
      const [command, args] = steps.compile
      const compiled = await runProcess(command, args, { cwd: folder, input: '', timeLimitMs: COMPILE_TIMEOUT_MS, signal })
      if (compiled.aborted) throw judgeCancelled()
      if (compiled.startFailed) throw Object.assign(new AppError(503, `Local judge: could not start g++ (${compiled.message})`), { judgeFailure: true })
      if (compiled.status !== 'ok') {
        const output = `${compiled.stderr}${compiled.stdout}`.split(folder + path.sep).join('').trim()
        return { compileError: output || compiled.message || 'Compilation failed', tests: [] }
      }
    }

    const [command, args] = steps.run
    const timeLimitMs = limits.timeLimitSeconds * 1000 + STARTUP_ALLOWANCE_MS
    const tests = await inParallel(inputs, PARALLEL, async (input) => {
      if (signal?.aborted) throw judgeCancelled()
      const result = await runProcess(command, args, { cwd: folder, input, timeLimitMs, signal })
      if (result.aborted) throw judgeCancelled()
      if (result.startFailed) throw Object.assign(new AppError(503, `Local judge: ${result.message}`), { judgeFailure: true })
      // Same shape as judge0.js
      return { status: result.status, stdout: result.stdout, stderr: result.stderr.split(folder + path.sep).join(''), timeMs: result.timeMs, message: result.message }
    })
    console.log(`[judge] local ${language} ran ${inputs.length} test(s) in ${((Date.now() - started) / 1000).toFixed(1)} s`)
    return { compileError: null, tests }
  } finally {
    await fs.rm(folder, { recursive: true, force: true }).catch(() => {})
  }
}
