export type Context = { tokens?: number; window: number; percent?: number }
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
export type Reading = { context: Context; limits: Limit[] }

declare module 'claude-code' {
  interface PluginState {
    'usage-meter': { reading: Reading | null; now: number }
  }
}
