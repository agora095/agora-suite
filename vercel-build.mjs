/**
 * Build entry for Vercel projects whose Root Directory is the repository root.
 *
 * The Next.js app lives in `frontend/web`. This script installs nothing itself
 * (Vercel runs `installCommand` first), builds the frontend workspace, then
 * copies `frontend/.next` to the repository root so Vercel's Next.js builder
 * detects the output without changing project settings.
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const frontendDir = path.join(root, 'frontend')
const source = path.join(frontendDir, '.next')
const target = path.join(root, '.next')

if (!existsSync(path.join(frontendDir, 'package.json'))) {
  console.error(`Frontend workspace not found at ${frontendDir}`)
  process.exit(1)
}

const build = process.platform === 'win32'
  ? spawnSync('cmd.exe', ['/d', '/s', '/c', 'npm --prefix frontend run build'], {
      cwd: root,
      stdio: 'inherit',
    })
  : spawnSync('npm', ['--prefix', 'frontend', 'run', 'build'], {
      cwd: root,
      stdio: 'inherit',
    })

if (build.status !== 0) {
  process.exit(build.status ?? 1)
}

if (!existsSync(source)) {
  console.error(`Expected a Next.js build in ${source}`)
  process.exit(1)
}

rmSync(target, { recursive: true, force: true })
cpSync(source, target, { recursive: true })
console.log('Published frontend/.next to the repository root for Vercel')
