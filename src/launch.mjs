import { spawn } from 'node:child_process'
import { access, constants } from 'node:fs/promises'
import { delimiter, isAbsolute, join } from 'node:path'

/**
 * Finds an executable the way a shell would: as given when it contains a path
 * separator, else in each PATH directory.
 * @param {string} command
 * @param {string | undefined} pathEnv
 * @returns {Promise<string | null>}
 */
export async function findExecutable(command, pathEnv = process.env.PATH) {
  const executable = async (candidate) => {
    try {
      await access(candidate, constants.X_OK)
      return true
    } catch {
      return false
    }
  }
  if (isAbsolute(command) || command.includes('/')) {
    return (await executable(command)) ? command : null
  }
  for (const dir of (pathEnv ?? '').split(delimiter)) {
    if (dir && (await executable(join(dir, command)))) {
      return join(dir, command)
    }
  }
  return null
}

/**
 * How to start OpenIDEA on `path`.
 *
 * On Linux the plugin worker gets no DISPLAY or WAYLAND_DISPLAY, so a GUI started
 * directly from it has no screen to open on. `systemd-run --user` starts it as a
 * transient unit of the user's systemd manager instead, whose environment carries
 * the graphical session's variables; the worker keeps XDG_RUNTIME_DIR and
 * DBUS_SESSION_BUS_ADDRESS, which systemd-run needs to reach that manager.
 *
 * @param {{ platform: NodeJS.Platform; executable: string; newWindow: boolean; path: string; systemdRun: string | null }} options
 * @returns {{ file: string; args: string[]; waitForExit: boolean }}
 */
export function buildLaunchPlan({ platform, executable, newWindow, path, systemdRun }) {
  const ideArgs = [...(newWindow ? ['--new-window'] : []), path]
  if (platform === 'linux' && systemdRun) {
    return {
      file: systemdRun,
      args: ['--user', '--collect', '--quiet', '--', executable, ...ideArgs],
      // systemd-run returns once the unit has started, with a non-zero code if it could not.
      waitForExit: true
    }
  }
  return { file: executable, args: ideArgs, waitForExit: false }
}

/**
 * Runs a launch plan. A plan that waits resolves on its exit code; a detached one
 * resolves once it has survived its first second, so a missing binary or an
 * immediate crash still reports an error.
 * @param {{ file: string; args: string[]; waitForExit: boolean }} plan
 * @returns {Promise<void>}
 */
export function runLaunchPlan(plan) {
  return new Promise((resolve, reject) => {
    const child = spawn(plan.file, plan.args, {
      detached: !plan.waitForExit,
      stdio: ['ignore', 'ignore', 'pipe']
    })
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk).slice(-2000)
    })
    child.on('error', reject)

    if (plan.waitForExit) {
      child.on('exit', (code) => {
        if (code === 0) {
          resolve()
        } else {
          reject(new Error(stderr.trim() || `${plan.file} exited with code ${code}`))
        }
      })
      return
    }

    const timer = setTimeout(() => {
      child.stderr.destroy()
      child.unref()
      resolve()
    }, 1000)
    child.on('exit', (code) => {
      clearTimeout(timer)
      if (code === 0) {
        resolve()
      } else {
        reject(new Error(stderr.trim() || `${plan.file} exited with code ${code}`))
      }
    })
  })
}
