# `resume({ step: ['child', 'zzz'] })` permanently fails the parent run; the nested run stays suspended

`npm install && npm run repro`

No API keys, LLM provider, database or Docker services are needed; the reproduction uses `InMemoryStore`.

## What it does

1. A parent workflow runs a nested workflow `child` as a step. Inside `child`, a step `ask`
   suspends with the resume label `inner-approve`.
2. The reproduction calls `resume({ step: ['child', 'zzz'] })` — the head of the path (`child`)
   is correct, the tail (`zzz`) names a step that does not exist.
3. It reads both snapshots afterwards and then tries to recover the run.

## Expected output

```
parent before  = suspended {"child":[0]}
core version   = 1.91.0
resume status  = failed (no error thrown to the caller)
calls          = ["ask:suspend"] <- no step ran
parent after   = failed {}
child after    = suspended {"ask":[0]}
--- recovery attempts ---
  correct path -> THREW This workflow run was not suspended
  wrapper only -> THREW This workflow run was not suspended
  by label     -> THREW This workflow run was not suspended
parent final   = failed {}
child final    = suspended
```

## Why it is a bug

- The path is validated one level at a time. The parent validates only `steps[0]` (`child`), which
  is suspended, so it passes; the nested run validates `zzz` and throws — after the parent already
  claimed its own suspension.
- The parent run ends `failed` with an empty `suspendedPaths`, while the nested run is still
  `suspended` and still holds the pending approval. The two snapshots are permanently out of sync.
- No step ran, so nothing was actually resumed, yet the run can no longer be resumed at all:
  every later `resume` — the correct path, the wrapper id, the label — throws
  `This workflow run was not suspended`.
- The pending approval is unreachable. The run has to be abandoned and restarted from scratch.

## Why the top level is safe and the nested level is not

An invalid id at the top level is rejected before anything is claimed:

```
resume({ step: ['zzz', 'ask'] })
  -> throws This workflow step "zzz" was not suspended. Available suspended steps: [child]
  -> parent stays suspended, both snapshots intact, the run is still resumable
```

The same mistake below the first segment is not caught early, and costs the run.
