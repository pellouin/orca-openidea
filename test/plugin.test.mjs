import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildLaunchPlan } from '../src/launch.mjs'
import { resolveFocusedWorkspace } from '../src/workspace.mjs'

const row = (overrides) => ({
  id: 'repo::/work/a',
  name: 'feature-a',
  path: '/work/a',
  branch: 'feat/a',
  hostId: 'local',
  ...overrides
})

test('no focused workspace is refused', () => {
  assert.equal(resolveFocusedWorkspace(null, [row()]).ok, false)
})

test('the focused workspace resolves by id', () => {
  const result = resolveFocusedWorkspace(
    { workspaceId: 'repo::/work/b', displayName: 'feature-a', branch: 'feat/a' },
    [row(), row({ id: 'repo::/work/b', path: '/work/b' })]
  )
  assert.deepEqual(result, { ok: true, path: '/work/b', name: 'feature-a' })
})

test('without an id match, a single name and branch match resolves', () => {
  const result = resolveFocusedWorkspace(
    { workspaceId: 'other-id', displayName: 'feature-a', branch: 'feat/a' },
    [row(), row({ id: 'x', name: 'feature-b', path: '/work/x' })]
  )
  assert.deepEqual(result, { ok: true, path: '/work/a', name: 'feature-a' })
})

test('an ambiguous name and branch match is refused', () => {
  const result = resolveFocusedWorkspace({ displayName: 'feature-a', branch: 'feat/a' }, [
    row(),
    row({ id: 'y', path: '/work/y' })
  ])
  assert.equal(result.ok, false)
})

test('a folder workspace with no host resolves', () => {
  const result = resolveFocusedWorkspace(
    { workspaceId: 'f', displayName: 'notes', branch: '' },
    [row({ id: 'f', name: 'notes', branch: null, hostId: null, path: '/notes' })]
  )
  assert.equal(result.ok, true)
})

test('remote and WSL workspaces are refused', () => {
  const context = { workspaceId: 'repo::/work/a', displayName: 'feature-a', branch: 'feat/a' }
  assert.equal(resolveFocusedWorkspace(context, [row({ hostId: 'ssh:box' })]).ok, false)
  assert.equal(
    resolveFocusedWorkspace(context, [row({ path: '\\\\wsl.localhost\\Ubuntu\\work' })]).ok,
    false
  )
})

test('on Linux with systemd-run, OpenIDEA starts as a user unit in a new window', () => {
  const plan = buildLaunchPlan({
    platform: 'linux',
    executable: '/usr/bin/openidea',
    newWindow: true,
    path: '/work/a',
    systemdRun: '/usr/bin/systemd-run'
  })
  assert.deepEqual(plan, {
    file: '/usr/bin/systemd-run',
    args: ['--user', '--collect', '--quiet', '--', '/usr/bin/openidea', '--new-window', '/work/a'],
    waitForExit: true
  })
})

test('elsewhere OpenIDEA starts directly, without --new-window when turned off', () => {
  const plan = buildLaunchPlan({
    platform: 'darwin',
    executable: '/usr/local/bin/openidea',
    newWindow: false,
    path: '/work/a',
    systemdRun: null
  })
  assert.deepEqual(plan, {
    file: '/usr/local/bin/openidea',
    args: ['/work/a'],
    waitForExit: false
  })
})
