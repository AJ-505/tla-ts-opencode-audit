# tla-ts audit of opencode

Models of concurrency-sensitive opencode code, checked with
[tla-ts](https://github.com/aidenybai/tla-ts) (`tla@0.0.22`).

Audited checkout: `AJ-505/opencode` at `ae0655e1a2` (upstream `sst/opencode` `ace4bbdf1e`).

| Model | Rule | Result |
| --- | --- | --- |
| `models/file-mutation-lock.ts` | `noLostWrite` | violated (4-step trace) |
| `models/file-mutation-lock-fixed.ts` | `noLostWrite` | passes (24 states) |
| `models/oauth-refresh.ts` | `familyStaysValid` | violated (5-step trace) |
| `models/oauth-refresh-fixed.ts` | `familyStaysValid` | passes |
| `models/cancelled-queued-input.ts` | `noStepWithoutDelivery` | violated (6-step trace) |

`repro/repro.ts` runs the lock interleaving with the real `KeyedMutex` and
Effect semaphores. It exits 1 when the direct write is lost.

Run everything on a GitHub Actions runner with the `ci` tool.
