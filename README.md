# Tinkerbench

**[Open the live site: tinkerbench.netlify.app](https://tinkerbench.netlify.app/)**

It is 23:41, and at midnight the shop forgets every cart. You have one night and a stock copy of Claude Code.

![One night in Tinkerbench: scrolling through the story, making choices and watching the machine react](docs/night.gif)

Tinkerbench is an interactive story about customizing the Claude Code CLI. You scroll through one night, meet all sixteen things you can customize, and make a choice at each stop. By sunrise you have your own setup, and you can take the real config files home.

## Three ways in

- **The night** walks you through every part in order, from themes at 23:43 to mods at 05:36.
- **The bench** lets you take each part apart. Every part has a goal to solve, a "Show me" button and a simulated session that reacts to your settings.
- **All parts** in the menu is a map. It jumps to any part in the story or on the bench, and remembers what you have done.

A moth called Lint comes along. Lint flies to whatever matters, has opinions, and can be petted or sent to sleep.

### The night, stop by stop

| 23:41, the bug shows up | 02:10, a choice changes the machine |
| --- | --- |
| ![The opening scene: a stock terminal and the headline about the shop that forgets every cart](docs/start.png) | ![The sandbox stop: three choices on the left, the terminal showing the result on the right](docs/choice.png) |
| **06:12, all sixteen parts decided** | **The map of all parts** |
| ![The dawn scene, listing the choice made for each part](docs/dawn.png) | ![The map: every part with its current setting and links to the story and the bench](docs/map.png) |

### The bench

"Show me" sets up a hook that will not let Claude stop while tests fail. Claude finds the second bug, and the goal is solved.

![On the bench: "Show me" turns on a hook, the simulated session runs, and the goal is marked as solved](docs/bench.gif)

A finished build, with every setting on the left and the reasons behind each effect at the bottom right:

![The bench with the Night shift build: settings on the left, a simulated terminal and the reasons behind its behavior on the right](docs/bench.png)

### On a phone

<img src="docs/phone.png" width="260" alt="The permission rules stop on a phone: the terminal on top, three choices below">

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
| `src/journey` | The night: story, choices and scroll scenes |
| `src/buddy` | Lint the moth |
| `src/state` | Setup, progress, routes and share links |
| `src/term` | The simulated terminal |
| `src/bench`, `src/home` | The two pages |
| `src/ui` | Custom controls: dropdown, switch, radio, sortable list, toast |

The tests check the permission logic against examples from the official docs. They solve every bench goal, and they run the generated status line and hook scripts, so the exported files behave like the simulation.

## Good to know

- Nothing connects to Claude. Sessions are scripted, and their times, costs and token counts are made up.
- Settings were checked against the [Claude Code docs](https://code.claude.com/docs) for version 2.1.357. Newer versions may differ.
- This is an independent fan project. It is not made or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic.

## Built with

React, TypeScript, Vite, plain CSS, and [GSAP](https://gsap.com) for the scroll story. GSAP has its own [free license](https://gsap.com/standard-license).

## License

[MIT](LICENSE)
