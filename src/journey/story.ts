import { AGENTS, THEME_PRESETS } from '../rig/catalog'
import { STOCK } from '../rig/presets'
import type { PartId, Rig } from '../rig/types'

/** One night, one bug, sixteen decisions. Every stop changes the visitor's real setup. */
export type Tone = 'user' | 'text' | 'dim' | 'ok' | 'error' | 'claude' | 'ask' | 'add' | 'del'
export type Line = [Tone, string]

export interface Choice<P extends PartId = PartId> {
  id: string
  label: string
  value: (now: Rig[P], rig: Rig) => Rig[P]
  screen: Line[]
  after: string
}
export interface Stop<P extends PartId = PartId> {
  part: P
  clock: string
  title: string
  story: string
  before: Line[]
  choices: Choice<P>[]
}
export type Sky = 'evening' | 'midnight' | 'small-hours' | 'deep' | 'dawn'
export interface Chapter { id: string; group: string; clock: string; title: string; line: string; sky: Sky; stops: Stop[] }

const stop = <P extends PartId>(s: Stop<P>) => s as unknown as Stop
const theme = (name: string) => () => THEME_PRESETS.find((t) => t.name === name)!
const plus = (list: string[], rule: string) => (list.includes(rule) ? list : [...list, rule])
const minus = (list: string[], rule: string) => list.filter((r) => r !== rule)
const NO_FORCE = 'Bash(git push --force*)'
const ASK_PUSH = 'Bash(git push *)'

export const CHAPTERS: Chapter[] = [
  {
    id: 'look', group: 'Look', clock: '23:42', sky: 'evening',
    title: 'First, make it yours', line: 'You will be looking at this machine until sunrise. Three small changes make it feel like your own.',
    stops: [
      stop<'theme'>({
        part: 'theme', clock: '23:43', title: 'Pick colors you can live with',
        story: 'A theme is a small file of named colors. Claude Code reloads it while it runs, so you can tune it as you go.',
        before: [['user', 'Why is the cart empty after midnight?'], ['text', 'I will look at the cart code.'], ['dim', 'Read src/cart/expiry.ts']],
        choices: ['Midnight', 'Moss', 'Riso'].map((name) => ({
          id: name.toLowerCase(), label: name, value: theme(name),
          screen: [['claude', name + ' is on'], ['user', 'Why is the cart empty after midnight?'], ['ok', 'Read src/cart/expiry.ts']],
          after: 'The prompt, your messages and the accents now use your colors.',
        })),
      }),
      stop<'statusline'>({
        part: 'statusline', clock: '23:51', title: 'What is this costing you?',
        story: 'Out of the box, nothing under the prompt says how full the context is or what you have spent. A status line does. It is a script you own.',
        before: [['ok', 'Read src/cart/expiry.ts'], ['dim', 'No readout. You are guessing.']],
        choices: [
          { id: 'context', label: 'Model and context', value: (s) => ({ ...s, on: true, segments: ['model', 'context'] }), screen: [['ok', 'Read src/cart/expiry.ts'], ['dim', 'Look at the bottom row.']], after: 'Look at the bottom row. You can see the context filling before it becomes a problem.' },
          { id: 'all', label: 'The full dashboard', value: (s) => ({ ...s, on: true, segments: ['model', 'branch', 'context', 'cost', 'duration'] }), screen: [['ok', 'Read src/cart/expiry.ts'], ['dim', 'Branch, cost and time, all in one row.']], after: 'Five readings in one row. The script runs on your computer and uses no tokens.' },
          { id: 'off', label: 'Leave it dark', value: (s) => ({ ...s, on: false }), screen: [['ok', 'Read src/cart/expiry.ts'], ['dim', 'Still guessing.']], after: 'The row stays empty. You can always run /statusline later.' },
        ],
      }),
      stop<'spinner'>({
        part: 'spinner', clock: '23:58', title: 'Two minutes to midnight',
        story: 'You wait, and a word beside the spinner keeps you company. The list of words is yours to replace.',
        before: [['claude', 'Pondering...'], ['dim', 'You have read this word forty times today.']],
        choices: [
          { id: 'noir', label: 'Noir', value: (s) => ({ ...s, set: 'noir' }), screen: [['claude', 'Dusting for prints...'], ['dim', 'The cart was here at 23:50.']], after: 'Now the waiting has a plot.' },
          { id: 'kitchen', label: 'Kitchen', value: (s) => ({ ...s, set: 'kitchen' }), screen: [['claude', 'Reducing the sauce...'], ['dim', 'Service starts at midnight.']], after: 'Something smells good.' },
          { id: 'heist', label: 'Heist', value: (s) => ({ ...s, set: 'heist' }), screen: [['claude', 'Working the lock...'], ['dim', 'Someone emptied the carts.']], after: 'The crew is in position.' },
        ],
      }),
    ],
  },
  {
    id: 'voice', group: 'Voice', clock: '00:00', sky: 'midnight',
    title: 'Midnight. Every cart just emptied.', line: 'The bug is live. Before Claude fixes it, teach it how to talk to you and what this project expects.',
    stops: [
      stop<'style'>({
        part: 'style', clock: '00:06', title: 'How should it talk to you?',
        story: 'An output style changes the tone and shape of every answer. Ask the same question and listen to the difference.',
        before: [['user', 'What broke?'], ['text', 'The expiry check compares calendar days, so I would'], ['text', 'suggest a few options, starting with...']],
        choices: [
          { id: 'concise', label: 'Concise', value: () => 'Concise', screen: [['user', 'What broke?'], ['text', 'It compares calendar days. Carts die at 00:00.']], after: 'Result first, no recap. Good when you are tired.' },
          { id: 'explanatory', label: 'Explanatory', value: () => 'Explanatory', screen: [['user', 'What broke?'], ['text', 'It compares calendar days. Carts die at 00:00.'], ['claude', 'Insight'], ['dim', 'A cart from 23:50 counts as old ten minutes later.']], after: 'You get the fix and the reasoning behind it.' },
          { id: 'duck', label: 'Rubber duck', value: () => 'Rubber duck', screen: [['user', 'What broke?'], ['text', 'What does getDate() return at 00:01?']], after: 'A custom style. It is one Markdown file, and it answers with a question.' },
        ],
      }),
      stop<'memory'>({
        part: 'memory', clock: '00:19', title: 'It guessed npm',
        story: 'This shop uses pnpm. Claude could not know that, so it lost a step. It will guess again tomorrow unless you write it down.',
        before: [['error', 'Bash(npm test)'], ['dim', 'This project uses pnpm.']],
        choices: [
          { id: 'write', label: 'Write it in CLAUDE.md', value: (m) => (m.includes('pnpm') ? m : [...m, 'pnpm']), screen: [['claude', 'CLAUDE.md'], ['dim', 'Use pnpm for everything.'], ['ok', 'Bash(pnpm test)']], after: 'Claude reads this file at the start of every session, so it no longer has to guess.' },
          { id: 'guess', label: 'Let it guess', value: (m) => m.filter((x) => x !== 'pnpm'), screen: [['error', 'Bash(npm test)'], ['dim', 'This project uses pnpm.'], ['ok', 'Bash(pnpm test)']], after: 'It gets there, one wasted step later. Every session.' },
        ],
      }),
      stop<'credit'>({
        part: 'credit', clock: '00:42', title: 'Who signs the fix?',
        story: 'The first fix is ready to commit. Claude Code adds a line naming itself as co-author. That line is a setting.',
        before: [['ok', 'Bash(git commit)'], ['text', 'Keep carts alive across midnight'], ['dim', '...']],
        choices: [
          { id: 'standard', label: 'Both of us', value: () => ({ ...STOCK.credit, mode: 'standard' }), screen: [['ok', 'Bash(git commit)'], ['text', 'Keep carts alive across midnight'], ['dim', 'Co-Authored-By: Claude']], after: 'The standard trailer stays under every commit.' },
          { id: 'off', label: 'Only me', value: (c) => ({ ...c, mode: 'off' }), screen: [['ok', 'Bash(git commit)'], ['text', 'Keep carts alive across midnight']], after: 'No trailer. The commit message is all yours.' },
          { id: 'custom', label: 'My own wording', value: () => ({ mode: 'custom', text: 'Assisted-by: Claude Code' }), screen: [['ok', 'Bash(git commit)'], ['text', 'Keep carts alive across midnight'], ['dim', 'Assisted-by: Claude Code']], after: 'Your sentence, on every commit from now on.' },
        ],
      }),
    ],
  },
  {
    id: 'control', group: 'Control', clock: '01:00', sky: 'small-hours',
    title: 'How long is the leash?', line: 'You want to sleep. Claude wants to push. Four settings decide what may happen while you are not looking.',
    stops: [
      stop<'mode'>({
        part: 'mode', clock: '01:07', title: 'It keeps asking',
        story: 'May I edit this file? May I run the tests? Every question is fair, and every one wakes you up. The permission mode is the big switch.',
        before: [['ask', 'Edit src/cart/expiry.ts?'], ['text', '1. Yes   2. No']],
        choices: [
          { id: 'default', label: 'Manual', value: () => 'default', screen: [['ask', 'Edit src/cart/expiry.ts?'], ['text', '1. Yes   2. No'], ['dim', 'Nothing changes without you.']], after: 'It reads freely and asks for the rest.' },
          { id: 'edits', label: 'Accept edits', value: () => 'acceptEdits', screen: [['ok', 'Update(src/cart/expiry.ts)'], ['ask', 'Run pnpm test?'], ['text', '1. Yes   2. No']], after: 'Files change on their own, most commands still ask.' },
          { id: 'auto', label: 'Auto', value: () => 'auto', screen: [['ok', 'Update(src/cart/expiry.ts)'], ['ok', 'Bash(pnpm test)'], ['dim', 'A safety check looked at each step.']], after: 'A safety check reviews each step, and you may close your eyes.' },
        ],
      }),
      stop<'rules'>({
        part: 'rules', clock: '01:34', title: 'The push was rejected',
        story: 'The branch was rebased, so a normal push fails. The next idea is a force push. Some commands deserve an answer in advance.',
        before: [['error', 'Bash(git push)'], ['dim', 'rejected: non-fast-forward'], ['text', 'A force push would replace the remote branch.']],
        choices: [
          { id: 'deny', label: 'Never force push', value: (r) => ({ ...r, deny: plus(r.deny, NO_FORCE), ask: minus(r.ask, ASK_PUSH) }), screen: [['error', 'Bash(git push --force-with-lease)'], ['dim', 'Denied by your rule.'], ['text', 'The branch is not pushed. Over to you.']], after: 'A deny rule holds in every mode, even bypass.' },
          { id: 'ask', label: 'Always ask me', value: (r) => ({ ...r, ask: plus(r.ask, ASK_PUSH), deny: minus(r.deny, NO_FORCE) }), screen: [['ask', 'Run git push --force-with-lease?'], ['text', '1. Yes   2. No']], after: 'Every push now stops at your desk.' },
          { id: 'none', label: 'Leave it to the mode', value: (r) => ({ ...r, deny: minus(r.deny, NO_FORCE), ask: minus(r.ask, ASK_PUSH) }), screen: [['dim', 'No rule matches.'], ['text', 'The mode you just set decides.']], after: 'The permission mode decides on its own.' },
        ],
      }),
      stop<'sandbox'>({
        part: 'sandbox', clock: '02:10', title: 'What could a script reach?',
        story: 'Approving a command does not limit what it touches once it runs. A sandbox does: it fences off files and network for shell commands.',
        before: [['ok', 'Bash(node scripts/clean.js)'], ['dim', 'It can write anywhere you can.']],
        choices: [
          { id: 'free', label: 'Fence it and let it run', value: (s) => ({ ...s, on: true, autoAllow: true }), screen: [['ok', 'Bash(node scripts/clean.js)'], ['dim', 'Inside the fence, so it did not ask.']], after: 'Safer and quieter at the same time.' },
          { id: 'ask', label: 'Fence it, still ask', value: (s) => ({ ...s, on: true, autoAllow: false }), screen: [['ask', 'Run node scripts/clean.js?'], ['dim', 'Fenced, and waiting for you.']], after: 'The fence is up and the questions stay.' },
          { id: 'none', label: 'No fence', value: (s) => ({ ...s, on: false }), screen: [['ok', 'Bash(node scripts/clean.js)'], ['dim', 'It can write anywhere you can.']], after: 'Your rules and your attention are the only limits.' },
        ],
      }),
      stop<'hooks'>({
        part: 'hooks', clock: '02:48', title: '"Done," it says',
        story: 'It is not done. The reminder mail has the same bug, and nobody ran the full test suite. A hook is a script that fires at an exact moment, whether Claude remembers or not.',
        before: [['text', 'Fixed. Carts now last 24 hours.'], ['dim', 'Only the cart tests ran.']],
        choices: [
          { id: 'gate', label: 'No stopping on red tests', value: (h) => (h.includes('gate') ? h : [...h, 'gate']), screen: [['error', 'Stop hook: 1 test failed'], ['ok', 'Update(src/mail/reminder.ts)'], ['ok', 'Bash(pnpm test)']], after: 'The hook caught it. Claude went back and found the second bug.' },
          { id: 'format', label: 'Format every edit', value: (h) => [...h.filter((x) => x !== 'gate' && x !== 'format'), 'format'], screen: [['ok', 'Update(src/cart/expiry.ts)'], ['dim', 'PostToolUse: formatted'], ['text', 'Fixed.']], after: 'Tidy code, but the second bug slipped by. Different hooks guard different moments.' },
          { id: 'trust', label: 'Take its word', value: (h) => h.filter((x) => x !== 'gate' && x !== 'format'), screen: [['text', 'Fixed. Carts now last 24 hours.'], ['error', 'reminder.ts still has the bug']], after: 'You will hear about the reminder mail tomorrow.' },
        ],
      }),
    ],
  },
  {
    id: 'reach', group: 'Reach', clock: '03:00', sky: 'deep',
    title: 'The bug was not alone', line: 'The same mistake may sit in other files. At three in the morning, one pair of eyes is not enough.',
    stops: [
      stop<'skills'>({
        part: 'skills', clock: '03:05', title: 'The checklist in your head',
        story: 'Before each release you look for leftover logs. A skill is that checklist in a folder. Only its short description sits in context until it is needed.',
        before: [['text', 'Ready to commit.'], ['dim', 'src/checkout.ts still prints to the console.']],
        choices: [
          { id: 'check', label: 'Pack the ship check', value: (s) => ({ ...s, on: ['ship-check'] }), screen: [['claude', 'Skill(ship-check)'], ['ok', 'Removed a leftover console.log'], ['text', 'Ready to commit.']], after: 'Claude uses it when it fits, or you type /ship-check.' },
          { id: 'both', label: 'Add a changelog writer', value: (s) => ({ ...s, on: ['ship-check', 'changelog'] }), screen: [['claude', 'Skill(ship-check)'], ['claude', 'Skill(changelog)'], ['ok', 'Update(CHANGELOG.md)']], after: 'Two skills, and the changelog gets written in your format.' },
          { id: 'none', label: 'Keep it in my head', value: (s) => ({ ...s, on: [] }), screen: [['text', 'Ready to commit.'], ['error', 'console.log(cart) shipped']], after: 'Nobody checked, and the log line ships.' },
        ],
      }),
      stop<'agents'>({
        part: 'agents', clock: '03:31', title: 'Reading everything fills its head',
        story: 'A full review means reading a lot of files, and each one takes up context. Subagents read in a separate context and bring back only what they found.',
        before: [['ok', 'Read src/mail/reminder.ts'], ['ok', 'Read src/checkout.ts'], ['error', 'Context is filling up']],
        choices: [
          { id: 'one', label: 'Send one reviewer', value: (a) => ({ ...a, on: ['reviewer'] }), screen: [['claude', 'reviewer'], ['text', AGENTS[0]!.found]], after: 'One reviewer reads the diff and reports a single line.' },
          { id: 'team', label: 'Send all three', value: (a) => ({ ...a, on: ['reviewer', 'tester', 'docs-writer'] }), screen: AGENTS.flatMap((a): Line[] => [['claude', a.id], ['text', a.found]]), after: 'Three agents, three angles, side by side. The main context stays small.' },
          { id: 'none', label: 'Read it all itself', value: (a) => ({ ...a, on: [] }), screen: [['ok', 'Read src/mail/reminder.ts'], ['ok', 'Read src/checkout.ts'], ['ok', 'Read README.md'], ['error', 'Context is filling up']], after: 'It works, but there is less room left for the rest of the night.' },
        ],
      }),
      stop<'mcp'>({
        part: 'mcp', clock: '04:12', title: '"See issue 212"',
        story: 'The task points at an issue Claude cannot open. An MCP server is a cable to a tool that lives somewhere else.',
        before: [['user', 'Does this close issue 212?'], ['text', 'I cannot read the issue. Can you paste it?']],
        choices: [
          { id: 'github', label: 'Plug in GitHub', value: () => ['github'], screen: [['user', 'Does this close issue 212?'], ['ok', 'github: read issue 212'], ['text', 'Almost. It also asks for a clock change test.']], after: 'Claude reads the issue and finds a missing test.' },
          { id: 'both', label: 'GitHub and a browser', value: () => ['github', 'playwright'], screen: [['ok', 'github: read issue 212'], ['ok', 'playwright: opened /cart'], ['text', 'On small phones the badge covers the total.']], after: 'The browser shows a bug no diff could.' },
          { id: 'none', label: 'Paste it myself', value: () => [], screen: [['user', 'Does this close issue 212?'], ['text', 'I cannot read the issue. Can you paste it?']], after: 'You are the integration.' },
        ],
      }),
    ],
  },
  {
    id: 'deep', group: 'Deep end', clock: '04:40', sky: 'deep',
    title: 'Past the usual settings', line: 'Most people stop before this point. Here you swap the engine, rewire the keys and open the lid.',
    stops: [
      stop<'model'>({
        part: 'model', clock: '04:44', title: 'One hard question left',
        story: 'Does the fix survive a clock change? Decide who thinks about it, and how hard.',
        before: [['user', 'What happens when the clocks change?'], ['claude', 'Pondering...']],
        choices: [
          { id: 'opus', label: 'Opus, extra high effort', value: () => ({ id: 'opus', effort: 'xhigh' }), screen: [['dim', 'Opus 5.6 with xhigh effort'], ['text', 'Timestamps are safe. The mail job is not:'], ['text', 'it skips an hour in March.']], after: 'Slower and pricier, and it finds the case you missed.' },
          { id: 'sonnet', label: 'Sonnet, medium effort', value: () => ({ id: 'sonnet', effort: 'medium' }), screen: [['dim', 'Sonnet 5.6 with medium effort'], ['text', 'Timestamps are safe across clock changes.']], after: 'Quick, and right about what you asked.' },
          { id: 'plan', label: 'Opus plans, Sonnet builds', value: () => ({ id: 'opusplan', effort: 'high' }), screen: [['dim', 'opusplan'], ['text', 'Plan: Opus. Changes: Sonnet.']], after: 'Opus thinks in plan mode, Sonnet does the typing.' },
        ],
      }),
      stop<'keys'>({
        part: 'keys', clock: '05:12', title: 'Your fingers know better',
        story: 'You have pressed the same shortcuts all night. Any of them can move, and a key can run a command of your own.',
        before: [['dim', 'shift+tab to cycle modes'], ['dim', 'Your thumb was already on Ctrl.']],
        choices: [
          { id: 'mode', label: 'Ctrl+E changes the mode', value: (k) => ({ ...k, 'chat:cycleMode': 'ctrl+e' }), screen: [['claude', 'ctrl+e'], ['text', 'Permission mode switched']], after: 'The hint in the terminal follows your new key.' },
          { id: 'ship', label: 'Alt+K runs the ship check', value: (k) => ({ ...k, 'command:ship-check': 'meta+k' }), screen: [['claude', 'alt+k'], ['text', '/ship-check']], after: 'A whole checklist now sits behind one shortcut.' },
          { id: 'none', label: 'Keep the defaults', value: () => ({}), screen: [['dim', 'shift+tab to cycle modes']], after: 'The keyboard stays as it came. Muscle memory counts too.' },
        ],
      }),
      stop<'mods'>({
        part: 'mods', clock: '05:36', title: 'Open the lid',
        story: 'A mod is your own JavaScript running inside Claude Code. It can draw beside the spinner, add commands and more. Start with a counter.',
        before: [['claude', 'Pondering...'], ['dim', 'How many tools has it used tonight?']],
        choices: [
          { id: 'tally', label: 'Count the tool calls', value: () => ({ tally: true, label: 'tool calls', command: 'tally' }), screen: [['claude', 'Pondering... tool calls: 58'], ['user', '/tally'], ['dim', '58 tool calls since this mod loaded']], after: 'Real code, exported with everything else.' },
          { id: 'lab', label: 'Call them experiments', value: () => ({ tally: true, label: 'experiments', command: 'lab' }), screen: [['claude', 'Pondering... experiments: 58'], ['user', '/lab'], ['dim', '58 experiments since this mod loaded']], after: 'Same code, your words. That is the whole point of a mod.' },
          { id: 'none', label: 'Leave it closed', value: () => ({ ...STOCK.mods }), screen: [['claude', 'Pondering...']], after: 'The lid stays shut. Mods run with your permissions, so caution is fair.' },
        ],
      }),
    ],
  },
]

export const STOPS: Stop[] = CHAPTERS.flatMap((c) => c.stops)
export const stopOf = (part: PartId) => STOPS.find((s) => s.part === part)!
export const START_CLOCK = '23:41'
export const END_CLOCK = '06:12'

/** Minutes since 23:00, so the night never runs backwards. */
export const minutes = (clock: string) => { const [h, m] = clock.split(':').map(Number); return ((h! + 1) % 24) * 60 + m! }
export const clockAt = (min: number) => { const t = Math.round(min); return String((Math.floor(t / 60) + 23) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') }

/** Every scroll position on the page, in order. */
export const BEATS: { id: string; clock: string; part?: PartId; chapter?: string; sky: Sky }[] = [
  { id: 'start', clock: START_CLOCK, sky: 'evening' },
  ...CHAPTERS.flatMap((c) => [{ id: c.id, clock: c.clock, chapter: c.id, sky: c.sky }, ...c.stops.map((s) => ({ id: s.part as string, clock: s.clock, part: s.part, sky: c.sky }))]),
  { id: 'dawn', clock: END_CLOCK, sky: 'dawn' as Sky },
]
