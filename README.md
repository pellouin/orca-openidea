# Open in OpenIDEA

An [Orca](https://github.com/stablyai/orca) plugin that opens the focused workspace in an
[OpenIDEA](https://github.com/l0ng-ai/openidea) window.

Unofficial: the OpenIDEA authors did not make or endorse this plugin. The OpenIDEA name and logo
belong to them and are used here only to identify the IDE the plugin opens.

- **Status bar:** click **OpenIDEA** at the bottom of the Orca window.
- **Shortcut:** `Ctrl+Alt+O` (`Cmd+Option+O` on macOS). Change it in Settings → Shortcuts,
  group Plugins.
- **Command palette:** run *Open workspace in OpenIDEA*.

Each workspace opens in its own OpenIDEA window by default. The plugin opens the folder and
nothing else: files a new worktree needs (secrets, `.npmrc`, IDE run configurations,
dependencies) belong in the project's Orca setup script, which runs when the worktree is created.
OpenIDEA reads JetBrains run configurations from `.idea/workspace.xml` and
`.idea/runConfigurations/`, which Git usually ignores.

## Settings

Settings → Plugins → Open in OpenIDEA:

| Setting | Default | Effect |
| --- | --- | --- |
| OpenIDEA command | `openidea` | Executable name looked up on `PATH`, or an absolute path. |
| Open in a new window | on | Passes `--new-window`; off, the workspace joins the current OpenIDEA window. |

## Platforms

- **Linux:** used on Ubuntu 24.04 with OpenIDEA 0.1.60 and Orca 1.4.287, with OpenIDEA already
  running. Orca withholds `DISPLAY` and `WAYLAND_DISPLAY` from plugin workers, so the plugin
  starts OpenIDEA with `systemd-run --user`, whose environment carries the graphical session.
  Starting OpenIDEA when it is closed should work the same way but has not been tried. Without
  `systemd-run` the plugin starts OpenIDEA directly, which needs OpenIDEA to be running already.
- **macOS, Windows:** the plugin starts the `openidea` command directly. Not tried.

Workspaces on an SSH host, a runtime host or inside WSL are refused: the plugin runs on the
desktop machine and OpenIDEA cannot open their paths from there.

## Develop

```sh
orca plugin dev watch .                   # load the folder, reload on save, print logs
orca plugin dev request . openidea.open   # run the action through the real worker
node --test test/plugin.test.mjs
orca plugin validate .
```

The Linux AppImage installs the Orca CLI as `orca-ide`.

## Permissions

The plugin runs a worker (`trusted-worker`) and asks for:

- `workspace:read`: find the focused workspace's folder;
- `settings:own`: read its two settings;
- `notifications:show`: say why a workspace was not opened.
