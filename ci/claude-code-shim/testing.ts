// CI stand-in for `claude-code/testing`, so plugin tests run under Bun.
// Pure tests run as written. Tests that take the engine ($, on) need the real
// harness (`claude plugin test <dir>`), so they are reported as skipped here.
import { expect, test as bunTest } from 'bun:test'

export { expect }
export const mock = {}

export const test = (name: string, fn: (...args: any[]) => unknown): void => {
  if (fn.length > 0) bunTest.skip(`${name} (needs claude plugin test)`, () => {})
  else bunTest(name, fn as () => unknown)
}
