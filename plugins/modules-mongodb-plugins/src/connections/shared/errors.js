/**
 * Engine error model (design D13).
 *
 * Every engine throw shares this base class; callers and tests discriminate on
 * `code`, never on message text. Load-phase invariant codes:
 * `workflow_not_found`, `action_not_found`, `stage_rejects_submit`,
 * `access_denied`. Plan-phase signal-validation codes: `unknown_signal`,
 * `missing_target`, `signal_not_allowed`, `invalid_seed`. Lifecycle-handler
 * codes: `stage_rejects_close`; `invalid_params` — a missing required request
 * param (Start's `workflow_type`/`entity.id`,
 * Cancel/Close's `workflow_id`); plus Start's config-shaped preconditions —
 * `unknown_workflow_type` / `unknown_action_type` (config lookups, distinct
 * from the doc-lookup `*_not_found` codes) and `invalid_seed` (seed
 * grammar/shape: illegal seed status, keyed `starting_actions` entry,
 * tracker-parent shape; also `planActionTransition`'s seed-mode validation).
 *
 * Subclasses that callers catch by name keep named classes:
 * `ConcurrentSubmitError` (`code: "concurrent_submit"`, task 13) and
 * `TrackerCascadeDepthError` (`code: "tracker_depth_exceeded"`, task 16)
 * extend this base.
 *
 * Cause chains: a rethrow that adds engine context must pass `{ cause }` so
 * the original error is preserved; the default is not to wrap at all — driver
 * and downstream errors bubble as-is unless the wrap genuinely adds context.
 *
 * Refusals (REFUSAL_CODES) answer what the caller asked for: a role without
 * the verb, a signal the stage does not allow, a closed or cancelled
 * workflow. Lowdefy treats only a `UserError` from a request as an expected
 * outcome: any other error is a fault, logged as a server error and answered
 * with a generic message. So a refusal takes the `UserError` name and
 * `isLowdefyError` (see SubmitWorkflowAction/UserError.js): the caller gets
 * its message, and it is logged as a warning.
 *
 * A not-found code is a refusal only where the id came from the caller, who
 * may have sent a missing id or another organization's (the tenant wall reads
 * both as not found): the throw passes `refusal: true`. The same codes also
 * name config and invariant faults, which stay faults. Every other code is a
 * fault.
 */
const REFUSAL_CODES = new Set([
  "access_denied",
  "signal_not_allowed",
  "stage_rejects_close",
  "stage_rejects_submit",
]);

class WorkflowEngineError extends Error {
  constructor(message, { code, cause, refusal = false } = {}) {
    super(message, { cause });
    this.code = code;
    if (refusal || REFUSAL_CODES.has(code)) {
      this.name = "UserError";
      this.isLowdefyError = true;
    } else {
      this.name = "WorkflowEngineError";
    }
  }
}

/**
 * Thrown when the CAS filter in commit step 1 finds zero matching docs —
 * a concurrent write moved the workflow between load and commit. Callers
 * (Submit, Cancel, Close, tracker cascade) catch this by class name as the
 * retryable case; the engine does NOT auto-retry (each retry re-runs the
 * pre-hook, which may be non-idempotent — caller's policy decides).
 *
 * Despite the name it fires for every handler's `update` commit path, not
 * only Submit: Cancel, Close, and each tracker cascade level claim the
 * workflow the same way.
 */
class ConcurrentSubmitError extends WorkflowEngineError {
  constructor(message, { cause } = {}) {
    super(message, { code: "concurrent_submit", cause });
    this.name = "ConcurrentSubmitError";
  }
}

/**
 * Thrown when the tracker cascade's chain depth exceeds `MAX_DEPTH` — a
 * structural config bug (a cycle in workflow parent linking). Unlike a CAS miss
 * or a gone parent, this is not recoverable per-level: it taints the whole
 * cascade and propagates out of `runTrackerCascade` to fail the request loudly.
 *
 * `fire` is the offending cascade fire (carrying its `depth`); kept on the
 * error so callers/tests can see which parent reference overflowed.
 */
class TrackerCascadeDepthError extends WorkflowEngineError {
  constructor(message, { fire, cause } = {}) {
    super(message, { code: "tracker_depth_exceeded", cause });
    this.name = "TrackerCascadeDepthError";
    this.fire = fire;
  }
}

export { WorkflowEngineError, ConcurrentSubmitError, TrackerCascadeDepthError };
