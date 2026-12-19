// The same model with the refresh serialized and revalidated: a resolve that
// lost the race sees that the stored token changed and reuses it instead of
// refreshing with its stale snapshot.

let stored: "R1" | "R2" = "R1";
let provider: "R1" | "R2" = "R1";
let snapshot1: "none" | "R1" | "R2" = "none";
let snapshot2: "none" | "R1" | "R2" = "none";
let phase1: "idle" | "waiting" | "done" = "idle";
let phase2: "idle" | "waiting" | "done" = "idle";
let lock: "free" | "held" = "free";
let family: "valid" | "revoked" = "valid";

export const read1 = () => {
  if (phase1 !== "idle") return;
  snapshot1 = stored;
  phase1 = "waiting";
};

export const read2 = () => {
  if (phase2 !== "idle") return;
  snapshot2 = stored;
  phase2 = "waiting";
};

export const refresh1 = () => {
  if (phase1 !== "waiting" || lock !== "free") return;
  lock = "held";
  if (snapshot1 !== stored) {
    phase1 = "done";
    lock = "free";
    return;
  }
  provider = "R2";
  stored = "R2";
  phase1 = "done";
  lock = "free";
};

export const refresh2 = () => {
  if (phase2 !== "waiting" || lock !== "free") return;
  lock = "held";
  if (snapshot2 !== stored) {
    phase2 = "done";
    lock = "free";
    return;
  }
  provider = "R2";
  stored = "R2";
  phase2 = "done";
  lock = "free";
};

export const familyStaysValid = () => family === "valid";
