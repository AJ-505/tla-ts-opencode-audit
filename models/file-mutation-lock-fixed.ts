// The same model with one change: the direct write also honors the
// transaction lock, so the edit's read/prepare/write window is exclusive.

let content = 0;
let transactionLock: "free" | "edit" = "free";
let writeLock: "free" | "edit" | "write" = "free";
let editPhase: "idle" | "reading" | "writing" | "done" = "idle";
let editBase = 0;
let lostCandidate = -1;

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
  if (writeLock !== "free" || transactionLock !== "free") return;
  writeLock = "write";
};

export const writeCommit = () => {
  if (writeLock !== "write") return;
  content = content + 100;
  if (editPhase === "reading") lostCandidate = content;
  writeLock = "free";
};

export const noLostWrite = () => lostCandidate < 0 || content >= lostCandidate;
