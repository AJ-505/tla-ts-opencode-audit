// Models Integration.connection.resolve in packages/core/src/integration.ts:
// it reads a credential, checks expiry, refreshes, then stores the result.
// Two concurrent resolves can refresh with the same snapshot of a rotating
// refresh token. Providers that rotate refresh tokens reject the second use,
// and providers that detect reuse revoke the whole token family.

let stored: "R1" | "R2" = "R1";
let provider: "R1" | "R2" = "R1";
let snapshot1: "none" | "R1" | "R2" = "none";
let snapshot2: "none" | "R1" | "R2" = "none";
let phase1: "idle" | "waiting" | "done" = "idle";
let phase2: "idle" | "waiting" | "done" = "idle";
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
  if (phase1 !== "waiting") return;
  if (snapshot1 !== provider) {
    family = "revoked";
    phase1 = "done";
    return;
  }
  provider = "R2";
  stored = "R2";
  phase1 = "done";
};

export const refresh2 = () => {
  if (phase2 !== "waiting") return;
  if (snapshot2 !== provider) {
    family = "revoked";
    phase2 = "done";
    return;
  }
  provider = "R2";
  stored = "R2";
  phase2 = "done";
};

export const familyStaysValid = () => family === "valid";
