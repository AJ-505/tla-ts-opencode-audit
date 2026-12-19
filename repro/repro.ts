// Live repro of the lock split in packages/core/src/file-mutation.ts, using the
// real KeyedMutex copied from packages/core/src/effect/keyed-mutex.ts.
//
// An edit transaction holds `transactionLocks` for its whole read/prepare/write
// window. A direct write only holds the per-Location `locks`. The two families
// are disjoint, so the direct write lands between the edit's read and its write,
// and the edit then overwrites it from the stale read.

import { Effect } from "effect"
import { KeyedMutex } from "./keyed-mutex.ts"

const transactionLocks = KeyedMutex.makeUnsafe<string>()
const locks = KeyedMutex.makeUnsafe<string>()
const target = "/project/shared.txt"

let content = "v0"
let directWriteDone = false

const edit = transactionLocks.withLock(target)(
  Effect.gen(function* () {
    const read = content
    // The edit waits here: permission prompt, formatter, or just scheduling.
    yield* Effect.sleep("200 millis")
    yield* locks.withLock(target)(
      Effect.sync(() => {
        content = `${read}+edit`
      }),
    )
  }),
)

const directWrite = locks.withLock(target)(
  Effect.sync(() => {
    content = "written"
    directWriteDone = true
  }),
)

await Effect.runPromise(Effect.all([edit, directWrite], { concurrency: "unbounded" }))

console.log(`direct write completed: ${directWriteDone}`)
console.log(`final content: ${content}`)
if (directWriteDone && !content.includes("written")) {
  console.error("BUG: the direct write was lost by the edit transaction")
  process.exit(1)
}
console.log("no lost write")
