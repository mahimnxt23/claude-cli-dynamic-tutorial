// The visitor's whole setup. Everything on the site reads from this one object.

export type PartId =
  | 'theme' | 'statusline' | 'spinner'
  | 'style' | 'memory' | 'credit'
  | 'mode' | 'rules' | 'sandbox' | 'hooks'
  | 'skills' | 'agents' | 'mcp'
  | 'model' | 'keys' | 'mods'

export type BaseTheme = 'dark' | 'light' | 'dark-daltonized' | 'light-daltonized'

/** Token names are the real ones from Claude Code's custom theme format. */
export type Token =
  | 'claude' | 'text' | 'inactive' | 'subtle' | 'permission' | 'success' | 'error' | 'warning'
  | 'promptBorder' | 'planMode' | 'autoAccept' | 'diffAdded' | 'diffRemoved' | 'userMessageBackground'

export type SegmentId =
  | 'model' | 'effort' | 'dir' | 'branch' | 'context' | 'cost' | 'duration' | 'lines' | 'limits' | 'style'
export type Separator = 'space' | 'pipe' | 'slash' | 'chevron'

export type SpinnerSet = 'stock' | 'kitchen' | 'noir' | 'heist' | 'garden' | 'custom'
export type StyleId =
  | 'Default' | 'Proactive' | 'Concise' | 'Explanatory' | 'Learning' | 'Flight recorder' | 'Rubber duck'
export type MemoryId = 'pnpm' | 'test-first' | 'no-comments' | 'small-diffs' | 'dates'
export type CreditMode = 'standard' | 'off' | 'custom'

export type Mode = 'default' | 'acceptEdits' | 'plan' | 'auto' | 'dontAsk' | 'bypassPermissions'
export type HookId = 'format' | 'guard' | 'context' | 'gate' | 'bell'
export type SkillId = 'ship-check' | 'changelog'
export type SkillCall = 'both' | 'manual'
export type AgentId = 'reviewer' | 'tester' | 'docs-writer'
export type AgentModel = 'inherit' | 'haiku' | 'sonnet'
export type McpId = 'github' | 'context7' | 'playwright'
export type ModelId = 'opus' | 'sonnet' | 'haiku' | 'opusplan'
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export type KeyAction =
  | 'chat:cycleMode' | 'chat:modelPicker' | 'chat:stash' | 'chat:externalEditor'
  | 'chat:thinkingToggle' | 'command:ship-check'

export interface Rig {
  theme: { name: string; base: BaseTheme; overrides: Partial<Record<Token, string>> }
  statusline: { on: boolean; segments: SegmentId[]; separator: Separator; color: boolean }
  spinner: { set: SpinnerSet; mode: 'append' | 'replace'; words: string[]; tips: boolean; reduceMotion: boolean }
  style: StyleId
  memory: MemoryId[]
  credit: { mode: CreditMode; text: string }
  mode: Mode
  rules: { allow: string[]; ask: string[]; deny: string[] }
  sandbox: { on: boolean; autoAllow: boolean; domains: string[] }
  hooks: HookId[]
  skills: { on: SkillId[]; call: SkillCall }
  agents: { on: AgentId[]; model: AgentModel; worktree: boolean }
  mcp: McpId[]
  model: { id: ModelId; effort: Effort }
  /** A string rebinds the action, null unbinds it, a missing key keeps the default. */
  keys: Partial<Record<KeyAction, string | null>>
  mods: { tally: boolean; label: string; command: string }
}

export type TaskId = 'fix' | 'ship' | 'review' | 'probe'
