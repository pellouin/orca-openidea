// Resolves the focused Orca workspace to a folder on this machine.
// Pure functions: the worker passes in what the host API returned.

const WSL_PREFIXES = ['\\\\wsl.localhost\\', '\\\\wsl$\\', '//wsl.localhost/']

/**
 * @param {{ workspaceId?: string; branch: string; displayName: string } | null} context
 *   `workspace.readContext` answer.
 * @param {{ id: string; name: string; path: string; branch: string | null; hostId: string | null }[]} rows
 *   `workspace.list` rows.
 * @returns {{ ok: true; path: string; name: string } | { ok: false; reason: string }}
 */
export function resolveFocusedWorkspace(context, rows) {
  if (!context) {
    return { ok: false, reason: 'No workspace is focused.' }
  }

  // Why: readContext and workspace.list ids can differ for worktrees that carry a host
  // identity key; fall back to name + branch, but only when exactly one row matches.
  let matches = context.workspaceId ? rows.filter((row) => row.id === context.workspaceId) : []
  if (matches.length === 0) {
    matches = rows.filter(
      (row) => row.name === context.displayName && (row.branch ?? '') === (context.branch ?? '')
    )
  }
  if (matches.length !== 1) {
    return {
      ok: false,
      reason: `Could not find the folder of workspace "${context.displayName}".`
    }
  }

  const row = matches[0]
  // Why: the worker always runs on the desktop machine; a workspace on an SSH host, a
  // runtime host or inside WSL has a path OpenIDEA cannot open from here.
  if (row.hostId !== null && row.hostId !== 'local') {
    return { ok: false, reason: `"${row.name}" is on another host (${row.hostId}).` }
  }
  const lowerPath = row.path.toLowerCase()
  if (WSL_PREFIXES.some((prefix) => lowerPath.startsWith(prefix))) {
    return { ok: false, reason: `"${row.name}" is inside WSL.` }
  }

  return { ok: true, path: row.path, name: row.name }
}
