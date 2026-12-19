// The same model with one change: both mutations take the same lock for their
// whole operation, so neither can read while the other is in flight.

let content = 0;
let transactionLock: "free" | "edit" = "free";
let writeLock: "free" | "edit" | "write" = "free";
let editPhase: "idle" | "reading" | "writing" | "done" = "idle";
let editBase = 0;
let lostCandidate = -1;
let writes = 0;

export const editBegin = () => {
  if (transactionLock !== "free" || writeLock !== "free" || editPhase !== "idle") return;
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
  if (writeLock !== "free" || transactionLock !== "free") return;
  writeLock = "write";
};

export const writeCommit = () => {
  if (writeLock !== "write" || writes >= 2) return;
  writes += 1;
  content = content + 100;
  if (editPhase === "reading") lostCandidate = content;
  writeLock = "free";
};

export const noLostWrite = () => lostCandidate < 0 || content >= lostCandidate;
