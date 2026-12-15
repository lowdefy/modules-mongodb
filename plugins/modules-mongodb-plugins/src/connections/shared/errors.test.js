import { WorkflowEngineError, ConcurrentSubmitError } from "./errors.js";

test.each([
  "access_denied",
  "signal_not_allowed",
  "stage_rejects_close",
  "stage_rejects_submit",
])("a %s refusal is a user error the caller sees", (code) => {
  const error = new WorkflowEngineError("refused", { code });
  expect(error).toBeInstanceOf(WorkflowEngineError);
  expect(error).toMatchObject({ name: "UserError", isLowdefyError: true, code });
});

test.each(["workflow_not_found", "action_not_found", "invalid_seed"])(
  "a %s error stays a fault",
  (code) => {
    const error = new WorkflowEngineError("broken", { code });
    expect(error.name).toBe("WorkflowEngineError");
    expect(error.isLowdefyError).toBeUndefined();
  },
);

test.each(["workflow_not_found", "action_not_found"])(
  "a %s error for an id the caller sent is a user error the caller sees",
  (code) => {
    const error = new WorkflowEngineError("missing", { code, refusal: true });
    expect(error).toMatchObject({ name: "UserError", isLowdefyError: true, code });
  },
);

test("a concurrent submit stays a fault, by its own name", () => {
  const error = new ConcurrentSubmitError("moved");
  expect(error).toMatchObject({ name: "ConcurrentSubmitError", code: "concurrent_submit" });
  expect(error.isLowdefyError).toBeUndefined();
});
