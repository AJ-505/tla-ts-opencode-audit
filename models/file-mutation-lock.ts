// Models the lock composition in packages/core/src/file-mutation.ts.
//
// The edit and patch tools wrap their whole read/prepare/write transaction in
// `withLock`, which uses the process-global `transactionLocks`. The write tool
// calls `writeTextPreservingBom`, which only takes the per-Location `locks`.
// The two lock families are disjoint, so a write can commit between an edit's
// read and its write.

let content = 0;
let transactionLock: "free" | "edit" = "free";
let writeLock: "free" | "edit" | "write" = "free";
let editPhase: "idle" | "reading" | "writing" | "done" = "idle";
let editBase = 0;
// Content produced by a write that landed while the edit held a stale read.
let lostCandidate = -1;
let writes = 0;

export const editBegin = () => {
  if (transactionLock !== "free" || editPhase !== "idle") return;
  transactionLock = "edit";
  editBase = content;
  editPhase = "reading";
};

export const editWrite = () => {
  if (editPhase !== "reading" || writeLock !== "free") return;
  writeLock = "edit";
  content = editBase + 1;
  editPhase = "writing";
};

export const editEnd = () => {
  if (editPhase !== "writing") return;
  writeLock = "free";
  transactionLock = "free";
  editPhase = "done";
};

export const writeBegin = () => {
  if (writeLock !== "free") return;
  writeLock = "write";
};

export const writeCommit = () => {
  if (writeLock !== "write" || writes >= 2) return;
  writes += 1;
  content = content + 100;
  if (editPhase === "reading") lostCandidate = content;
  writeLock = "free";
};

// A committed write must not disappear from the file afterwards.
export const noLostWrite = () => lostCandidate < 0 || content >= lostCandidate;
