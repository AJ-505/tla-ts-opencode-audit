// Models the idle boundary in packages/core/src/session/runner/llm.ts.
//
// `nextPromotable` is read under the inbox lock (line 83). Context preparation
// then runs outside that lock (line 168), and `promote` runs under the lock
// again (line 169). A cancel from another client can land in between, so
// `promote` returns 0 - and the code only treats `undefined` as "a control
// owns this boundary" (line 176). A zero result still returns Ready and runs a
// full model step with nothing delivered.

let inbox: "empty" | "queued" = "empty";
let phase: "idle" | "checked" | "preparing" | "promoting" | "stepped" = "idle";
let promoted = 0;

export const admit = () => {
  if (inbox !== "empty") return;
  inbox = "queued";
};

export const check = () => {
  if (phase !== "idle" || inbox !== "queued") return;
  phase = "checked";
};

export const prepare = () => {
  if (phase !== "checked") return;
  phase = "preparing";
};

export const cancel = () => {
  if (inbox !== "queued" || (phase !== "checked" && phase !== "preparing")) return;
  inbox = "empty";
};

export const promote = () => {
  if (phase !== "preparing") return;
  promoted = inbox === "queued" ? 1 : 0;
  inbox = "empty";
  phase = "promoting";
};

export const runStep = () => {
  if (phase !== "promoting" || promoted !== 0) return;
  phase = "stepped";
};

// A step only runs when the promotion delivered something.
export const noStepWithoutDelivery = () => phase !== "stepped";
