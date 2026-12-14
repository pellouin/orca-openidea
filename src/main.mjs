// Worker entry: Orca calls the default export once when the worker starts.
import { buildLaunchPlan, findExecutable, runLaunchPlan } from './launch.mjs'
import { resolveFocusedWorkspace } from './workspace.mjs'

/** @param {import('orca/worker').OrcaWorkerApi} orca */
export default function activate(orca) {
  const openFocusedWorkspace = async () => {
    const context = await orca.host.call('workspace.readContext', {})
    const { workspaces } = await orca.host.call('workspace.list', {})
    const target = resolveFocusedWorkspace(context, workspaces)
    if (!target.ok) {
      return fail(target.reason)
    }

    const { settings } = await orca.host.call('settings.get', {})
    const command = typeof settings.command === 'string' && settings.command.trim()
      ? settings.command.trim()
      : 'openidea'
    const newWindow = settings.newWindow !== false

    const executable = await findExecutable(command)
    if (!executable) {
      return fail(`"${command}" was not found. Install OpenIDEA or set its command in the plugin settings.`)
    }
    const plan = buildLaunchPlan({
      platform: process.platform,
      executable,
      newWindow,
      path: target.path,
      systemdRun: process.platform === 'linux' ? await findExecutable('systemd-run') : null
    })

    try {
      await runLaunchPlan(plan)
    } catch (error) {
      return fail(`OpenIDEA did not start: ${error instanceof Error ? error.message : String(error)}`)
    }
    orca.log(`opened ${target.path}`)
    return { opened: true, path: target.path }
  }

  const fail = async (reason) => {
    orca.log(`not opened: ${reason}`)
    await orca.host.call('notifications.show', { title: 'Open in OpenIDEA', body: reason })
    return { opened: false, reason }
  }

  orca.commands.register('openidea.openWorkspace', () => openFocusedWorkspace())
  // Same action, reachable with `orca plugin dev request . openidea.open` for testing
  // through the real worker environment.
  orca.panels.handle('openidea.open', () => openFocusedWorkspace())
}
