/*
  Container start-up (server/Dockerfile runs: node docker/start.js). Then it starts the server exactly
  like "npm start" (src/index.js).

  The container starts as root, and this script decides who the server runs as:
  - JUDGE_SANDBOX_USER not set (Judge0, or local mode without the sandbox): the server drops to the
    non-root "node" user straight away, before loading any app code.
  - JUDGE_SANDBOX_USER set (local judge with the sandbox user): the server stays root. Starting players'
    programs as another, low-privilege user is something only root can do. In return those programs can
    no longer read the server's files or its secrets (environment). The app files are owned by root and
    readable only by root and the "node" group (see the Dockerfile), never by the sandbox user.
*/
if (process.getuid?.() === 0 && !process.env.JUDGE_SANDBOX_USER?.trim()) {
  process.initgroups('node', 'node')
  process.setgid('node')
  process.setuid('node')
  process.env.HOME = '/home/node'
}

await import('../src/index.js')
