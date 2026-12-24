# Tinkerbench

Change a Claude Code setting and watch a simulated session react. When you like the result, take the real config files home.

![The bench: settings on the left, a simulated terminal and the reasons behind its behavior on the right](docs/bench.png)

Reading that "deny rules win over bypass mode" is easy to forget. Watching your own rule stop a force push is not. Tinkerbench is a tutorial built around that: no walls of text, just settings, consequences and an explanation of each one.

## What you can turn

| Group | Parts |
| --- | --- |
| Look | Theme, status line, spinner |
| Voice | Output style, CLAUDE.md, commit credit |
| Control | Permission mode, permission rules, sandbox, hooks |
| Reach | Skills, subagents, MCP servers |
| Deep end | Model and effort, keybindings, mods |

- **Everything combines.** All sixteen parts feed one simulator, so a hook you add on one page changes every task you run afterwards.
- **You are in the session.** Answer permission prompts, press your own shortcuts, or type `/` in the terminal.
- **It says why.** "What happened" links each surprise to the setting that caused it.
- **The files are real.** Copy them one by one, download a zip, or pack the setup as a plugin.
- **Six finished builds** to start from, and a link that carries your whole setup to someone else.

## Run it locally

You need Node 22.12 or newer.

```sh
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` writes the static site to `dist`. `netlify.toml` already holds the Netlify settings.

## How it works

| Folder | Job |
| --- | --- |
| `src/rig` | The setup, the permission logic and the config file generator |
| `src/sim` | Plays a scripted task against a setup and explains each effect |
| `src/term` | The simulated terminal |
| `src/bench`, `src/home` | The two pages |
| `src/ui` | Custom controls: dropdown, switch, radio, sortable list, toast |

The tests check the permission logic against examples from the official docs. They also run the generated status line and hook scripts, so the exported files behave like the simulation.

## Good to know

- Nothing connects to Claude. Sessions are scripted, and their times, costs and token counts are made up.
- Settings were checked against the [Claude Code docs](https://code.claude.com/docs) for version 2.1.357. Newer versions may differ.
- This is an independent fan project. It is not made or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic.

## License

[MIT](LICENSE)
