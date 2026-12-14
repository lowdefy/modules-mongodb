import makeActionPages from "./makeActionPages.js";

const SLUG = "my-team-app";

// The page id each emitted page gets: the form templates set it from
// `page_ids[verb]`, the action template from the workflow type.
function pageIdOf(page) {
  const { path, vars } = page._ref;
  if (path === "templates/action.yaml.njk") return `${vars.workflow_type}-action`;
  const verb = path.match(/^templates\/(\w+)\.yaml\.njk$/)[1];
  return vars.page_ids[verb];
}

const qualifyAction = {
  type: "qualify",
  kind: "form",
  access: { "my-team-app": { view: true, edit: ["account-manager"] } },
  status_map: {
    "action-required": { "my-team-app": { message: "Qualify the lead." } },
  },
  form: [{ id: "contact_name", type: "TextInput" }],
  hooks: {
    submit_edit: {
      pre: { routine: [{ id: "qualify_pre_submit", type: "MongoDBFindOne" }] },
    },
  },
  pages: {
    edit: { maxWidth: 1200 },
  },
};

const sendQuoteAction = {
  type: "send-quote",
  kind: "form",
  access: {
    "my-team-app": {
      view: true,
      edit: ["account-manager"],
      review: ["account-manager"],
    },
  },
  blocked_by: ["qualify"],
  status_map: {
    blocked: { "my-team-app": { message: "Awaiting quote acceptance." } },
  },
  form: [{ id: "quote_total", type: "NumberInput" }],
  form_review: [{ id: "approve_notes", type: "TextArea" }],
};

const scheduleFollowupAction = {
  type: "schedule-followup",
  kind: "check",
  access: { "my-team-app": { view: true, edit: ["account-manager"] } },
  blocked_by: ["send-quote"],
};

const trackInstallationAction = {
  type: "track-installation",
  kind: "tracker",
  access: {
    "my-team-app": {
      view: true,
      edit: ["account-manager"],
      review: ["account-manager"],
    },
  },
  tracker: { child_workflow_type: "device-installation" },
};

function workflow(actions) {
  return {
    type: "onboarding",
    entity: {
      connection_id: "leads-collection",
      ref_key: "lead_ids",
      page_id: "lead-view",
      title: "Lead",
    },
    actions,
  };
}

test("makeActionPages: qualify (form, access [view, edit]) emits exactly -edit and -view", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });

  const ids = pages.map((p) => pageIdOf(p)).sort();
  expect(ids).toEqual(["onboarding-qualify-edit", "onboarding-qualify-view"]);
});

test("makeActionPages: adding error to access list emits -error; removing it does not", () => {
  const withError = {
    ...qualifyAction,
    access: {
      "my-team-app": { view: true, edit: ["account-manager"], error: true },
    },
  };

  const withErrorPages = makeActionPages(null, {
    workflows: [workflow([withError])],
    slug: SLUG,
  });
  const withErrorIds = withErrorPages.map((p) => pageIdOf(p)).sort();
  expect(withErrorIds).toEqual([
    "onboarding-qualify-edit",
    "onboarding-qualify-error",
    "onboarding-qualify-view",
  ]);

  const withoutErrorPages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  expect(
    withoutErrorPages.some((p) => pageIdOf(p) === "onboarding-qualify-error"),
  ).toBe(false);
});

test("makeActionPages: send-quote (form, access [view, edit, review]) emits -edit, -view, -review and no -error", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([sendQuoteAction])],
    slug: SLUG,
  });

  const ids = pages.map((p) => pageIdOf(p)).sort();
  expect(ids).toEqual([
    "onboarding-send-quote-edit",
    "onboarding-send-quote-review",
    "onboarding-send-quote-view",
  ]);
  expect(pages.some((p) => pageIdOf(p).endsWith("-error"))).toBe(false);
});

test("makeActionPages: schedule-followup (check) emits no per-verb pages even with view+edit access", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([scheduleFollowupAction])],
    slug: SLUG,
  });

  // The check action emits no verb pages (no -edit/-view/-review/-error). It
  // contributes only the single per-workflow action page (asserted separately).
  expect(pages.some((p) => /-(edit|view|review|error)$/.test(pageIdOf(p)))).toBe(
    false,
  );
  expect(pages.map((p) => pageIdOf(p))).toEqual(["onboarding-action"]);
});

test("makeActionPages: track-installation (tracker) emits nothing even with view+edit+review access", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([trackInstallationAction])],
    slug: SLUG,
  });

  expect(pages).toEqual([]);
});

test("makeActionPages: action_config carries access, status_map, and form", () => {
  const [editPage] = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });

  const vars = editPage._ref.vars;
  expect(vars.action_config.access).toEqual(qualifyAction.access);
  expect(vars.action_config.status_map).toEqual(qualifyAction.status_map);
  expect(vars.action_config.form).toEqual(qualifyAction.form);
});

test("makeActionPages: pages.{verb}.buttons.extra round-trips into the page_config var", () => {
  // Part 36: makeActionPages only forwards page_config = action.pages[verb];
  // the _build.array.concat that merges these into the bar's actions: array
  // happens later in Lowdefy's build. Assert the author array round-trips.
  const extra = [
    {
      id: "open_help",
      type: "Button",
      properties: { title: "Help", type: "link" },
      events: {
        onClick: [{ id: "nav_help", type: "Link", params: { url: "x" } }],
      },
    },
  ];
  const action = {
    ...qualifyAction,
    pages: { edit: { buttons: { extra } } },
  };
  const editPage = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  }).find((p) => pageIdOf(p) === "onboarding-qualify-edit");

  expect(editPage._ref.vars.page_config.buttons.extra).toEqual(extra);
});

test("makeActionPages: page_ids only contains emitted verbs", () => {
  const [editPage] = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });

  const pageIds = editPage._ref.vars.page_ids;
  expect(Object.keys(pageIds).sort()).toEqual(["edit", "view"]);
  expect(pageIds.review).toBeUndefined();
  expect(pageIds.error).toBeUndefined();
});

test('makeActionPages: slug of undefined, null, or "" throws with /slug is required/', () => {
  for (const slug of [undefined, null, ""]) {
    expect(() =>
      makeActionPages(null, {
        workflows: [workflow([qualifyAction])],
        slug,
      }),
    ).toThrow(/slug is required/);
  }
});

test("makeActionPages: a non-string slug throws rather than emitting zero pages", () => {
  for (const slug of [{ _app: "slug" }, 42, ["my-team-app"]]) {
    expect(() =>
      makeActionPages(null, {
        workflows: [workflow([qualifyAction])],
        slug,
      }),
    ).toThrow(/slug is required/);
  }
});

test("makeActionPages: worked-example fixture emits the five form pages plus the single action page", () => {
  const pages = makeActionPages(null, {
    workflows: [
      workflow([
        qualifyAction,
        sendQuoteAction,
        scheduleFollowupAction,
        trackInstallationAction,
      ]),
    ],
    slug: SLUG,
  });

  const ids = pages.map((p) => pageIdOf(p)).sort();
  expect(ids).toEqual([
    // The check action (schedule-followup) contributes the per-workflow
    // action page; the tracker action contributes nothing.
    "onboarding-action",
    "onboarding-qualify-edit",
    "onboarding-qualify-view",
    "onboarding-send-quote-edit",
    "onboarding-send-quote-review",
    "onboarding-send-quote-view",
  ]);
});

test("makeActionPages: page_config var passes through action.pages.{verb} keys plus a defaulted title", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });

  const editPage = pages.find((p) => pageIdOf(p) === "onboarding-qualify-edit");
  const viewPage = pages.find((p) => pageIdOf(p) === "onboarding-qualify-view");

  // Author-supplied per-verb keys pass through; title defaults to the action title.
  expect(editPage._ref.vars.page_config).toEqual({
    maxWidth: 1200,
    title: "Qualify",
  });
  expect(viewPage._ref.vars.page_config).toEqual({ title: "Qualify" });
});

test("makeActionPages: page_config.title defaults to humanizeSlug(action.type)", () => {
  const action = {
    type: "upload-po",
    kind: "form",
    access: { [SLUG]: { view: true, edit: true } },
    form: [{ id: "po", type: "TextInput" }],
  };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.page_config.title).toBe("Upload PO");
  }
});

test("makeActionPages: page_config.title defaults to an explicit action.title", () => {
  const action = {
    type: "upload-po",
    kind: "form",
    title: "Send the PO",
    access: { [SLUG]: { view: true, edit: true } },
    form: [{ id: "po", type: "TextInput" }],
  };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.page_config.title).toBe("Send the PO");
  }
});

test("makeActionPages: explicit pages[verb].title wins over the action title", () => {
  const action = {
    type: "qualify",
    kind: "form",
    access: { [SLUG]: { view: true, edit: true } },
    form: [{ id: "x", type: "TextInput" }],
    pages: { edit: { title: "Edit qualification" } },
  };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  const editPage = pages.find((p) => pageIdOf(p).endsWith("-edit"));
  const viewPage = pages.find((p) => pageIdOf(p).endsWith("-view"));
  expect(editPage._ref.vars.page_config.title).toBe("Edit qualification");
  expect(viewPage._ref.vars.page_config.title).toBe("Qualify");
});

test("makeActionPages: title_acronyms extends the humanizer for page titles", () => {
  const action = {
    type: "upload-bom",
    kind: "form",
    access: { [SLUG]: { view: true } },
    form: [{ id: "x", type: "TextInput" }],
  };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
    title_acronyms: ["BOM"],
  });
  expect(pages[0]._ref.vars.page_config.title).toBe("Upload BOM");
});

test("makeActionPages: action_config does not carry the `pages` slot (duplicate path removed)", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });

  const editPage = pages.find((p) => pageIdOf(p) === "onboarding-qualify-edit");
  expect(editPage._ref.vars.action_config.pages).toBeUndefined();
});

// ── Part 24: universal_fields normalization on action_config ─────────────────

test("makeActionPages: universal_fields omitted → both-field default on action_config", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  expect(pages[0]._ref.vars.action_config.universal_fields).toEqual([
    "assignees",
    "due_date",
  ]);
});

test("makeActionPages: universal_fields false → [] on action_config", () => {
  const action = { ...qualifyAction, universal_fields: false };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  expect(pages[0]._ref.vars.action_config.universal_fields).toEqual([]);
});

test("makeActionPages: universal_fields explicit subset passes through unchanged", () => {
  const action = { ...qualifyAction, universal_fields: ["assignees"] };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  expect(pages[0]._ref.vars.action_config.universal_fields).toEqual([
    "assignees",
  ]);
});

test("makeActionPages: universal_fields_required never appears in output", () => {
  const action = { ...qualifyAction, universal_fields_required: ["assignees"] };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  expect("universal_fields_required" in pages[0]._ref.vars.action_config).toBe(
    false,
  );
});

// ── Part 73: show_comment normalization on action_config ─────────────────────
// Normalized to a concrete boolean here so the templates gate with a bare
// `_var` and the default lives in one build-time site (kept in lock-step with
// GetWorkflowAction's read-time default for the shared check surfaces).

test("makeActionPages: show_comment omitted → true on action_config", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  expect(pages[0]._ref.vars.action_config.show_comment).toBe(true);
});

test("makeActionPages: show_comment false → false on action_config", () => {
  const action = { ...qualifyAction, show_comment: false };
  const pages = makeActionPages(null, {
    workflows: [workflow([action])],
    slug: SLUG,
  });
  expect(pages[0]._ref.vars.action_config.show_comment).toBe(false);
});

// ── Part 56 Task 10: workspace vars on form pages ────────────────────────────

test("makeActionPages: form pages carry connection_id from workflow.entity.connection_id", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.connection_id).toBe("leads-collection");
  }
});

test("makeActionPages: form pages carry reference_field from workflow.entity.ref_key", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.reference_field).toBe("lead_ids");
  }
});

test("makeActionPages: workflow_title falls back to humanizeSlug(workflow.type) when workflow.title absent", () => {
  // The shared `workflow()` fixture sets `entity.title` (the entity's display
  // name) but no top-level `workflow.title`, so the title is derived from the
  // workflow type "onboarding".
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.workflow_title).toBe("Onboarding");
  }
});

test("makeActionPages: explicit workflow.title wins over the humanized type", () => {
  const wf = { ...workflow([qualifyAction]), title: "Lead Onboarding" };
  const pages = makeActionPages(null, {
    workflows: [wf],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.workflow_title).toBe("Lead Onboarding");
  }
});

test("makeActionPages: workflow_title honours title_acronyms in the humanized fallback", () => {
  const wf = { ...workflow([qualifyAction]), type: "kyc-review" };
  const pages = makeActionPages(null, {
    workflows: [wf],
    slug: SLUG,
    title_acronyms: ["BOM"],
  });
  // "kyc" is in BASE_ACRONYMS, so it uppercases regardless of supplied acronyms.
  for (const p of pages) {
    expect(p._ref.vars.workflow_title).toBe("KYC Review");
  }
});

// The instance name is sourced server-side from `entity_link.name` (the
// entity.data routine).
test("makeActionPages: does not bake a name_field var", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect("name_field" in p._ref.vars).toBe(false);
  }
});

test("makeActionPages: list_page_id/list_title default to empty string when absent", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.list_page_id).toBe("");
    expect(p._ref.vars.list_title).toBe("");
  }
});

test("makeActionPages: list_page_id/list_title pass through workflow.entity when present", () => {
  const wf = workflow([qualifyAction]);
  wf.entity = { ...wf.entity, list_page_id: "lead-list", list_title: "Leads" };
  const pages = makeActionPages(null, {
    workflows: [wf],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.list_page_id).toBe("lead-list");
    expect(p._ref.vars.list_title).toBe("Leads");
  }
});

test("makeActionPages: entity_view_slot defaults to [] when workflow declares no entity_view", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction])],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.entity_view_slot).toEqual([]);
  }
});

test("makeActionPages: entity_view_slot is baked from workflow.entity_view.slot when present", () => {
  const slot = [{ id: "lead_summary", type: "Html" }];
  const wf = { ...workflow([qualifyAction]), entity_view: { slot } };
  const pages = makeActionPages(null, {
    workflows: [wf],
    slug: SLUG,
  });
  for (const p of pages) {
    expect(p._ref.vars.entity_view_slot).toEqual(slot);
  }
});

// ── Part 56 Task 10 / Part 28: shared action page emission ──────────────────

test("makeActionPages: a workflow with a check action emits exactly one action page", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction, scheduleFollowupAction])],
    slug: SLUG,
  });

  const checkPages = pages.filter((p) => pageIdOf(p) === "onboarding-action");
  expect(checkPages).toHaveLength(1);
});

test("makeActionPages: the action page targets templates/action.yaml.njk with the workspace vars", () => {
  const slot = [{ id: "lead_summary", type: "Html" }];
  const wf = {
    ...workflow([qualifyAction, scheduleFollowupAction]),
    entity_view: { slot },
  };

  const pages = makeActionPages(null, {
    workflows: [wf],
    slug: SLUG,
  });

  const checkPage = pages.find((p) => pageIdOf(p) === "onboarding-action");
  expect(checkPage._ref.path).toBe("templates/action.yaml.njk");
  expect(checkPage._ref.vars).toEqual({
    workflow_type: "onboarding",
    connection_id: "leads-collection",
    reference_field: "lead_ids",
    workflow_title: "Onboarding",
    entity_view_slot: slot,
    list_page_id: "",
    list_title: "",
    left_variant: "steps",
    history_in_drawer: false,
  });
});

test("makeActionPages: a workflow with neither check nor custom action emits no action page", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([qualifyAction, sendQuoteAction])],
    slug: SLUG,
  });

  expect(pages.some((p) => pageIdOf(p) === "onboarding-action")).toBe(false);
});

test("makeActionPages: multiple check actions still emit exactly one action page", () => {
  const secondCheck = { ...scheduleFollowupAction, type: "confirm-delivery" };
  const pages = makeActionPages(null, {
    workflows: [workflow([scheduleFollowupAction, secondCheck])],
    slug: SLUG,
  });

  const checkPages = pages.filter((p) => pageIdOf(p) === "onboarding-action");
  expect(checkPages).toHaveLength(1);
});

test("makeActionPages: the action page's entity_view_slot defaults to [] when no entity_view", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([scheduleFollowupAction])],
    slug: SLUG,
  });

  const checkPage = pages.find((p) => pageIdOf(p) === "onboarding-action");
  expect(checkPage._ref.vars.entity_view_slot).toEqual([]);
});

// ── Part 28: custom kind ─────────────────────────────────────────────────────

const reviewDocumentAction = {
  type: "review-document",
  kind: "custom",
  access: { "my-team-app": { view: true, edit: ["account-manager"] } },
  status_map: {
    "action-required": {
      "my-team-app": {
        message: "Review the document.",
        link: { pageId: "contract-review", urlQuery: { action_id: true } },
      },
    },
  },
};

test("makeActionPages: a custom action emits no per-action pages (app owns the working surface)", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([reviewDocumentAction])],
    slug: SLUG,
  });

  // No -edit/-view/-review/-error per-action pages — only the shared action page.
  expect(pages.some((p) => /-(edit|view|review|error)$/.test(pageIdOf(p)))).toBe(
    false,
  );
});

test("makeActionPages: a custom-only workflow emits the single shared action page", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([reviewDocumentAction])],
    slug: SLUG,
  });

  expect(pages.map((p) => pageIdOf(p))).toEqual(["onboarding-action"]);
});

test("makeActionPages: page_layout wide derives left_variant progress + history_in_drawer true on every emitted page", () => {
  const wf = { ...workflow([sendQuoteAction]), page_layout: "wide" };
  const pages = makeActionPages(null, { workflows: [wf], slug: SLUG });

  expect(pages.length).toBeGreaterThan(0);
  for (const page of pages) {
    expect(page._ref.vars.left_variant).toBe("progress");
    expect(page._ref.vars.history_in_drawer).toBe(true);
  }
});

test("makeActionPages: page_layout standard derives left_variant steps + history_in_drawer false", () => {
  const wf = { ...workflow([sendQuoteAction]), page_layout: "standard" };
  const pages = makeActionPages(null, { workflows: [wf], slug: SLUG });

  for (const page of pages) {
    expect(page._ref.vars.left_variant).toBe("steps");
    expect(page._ref.vars.history_in_drawer).toBe(false);
  }
});

test("makeActionPages: absent page_layout defaults to steps + no drawer (unchanged behavior)", () => {
  const pages = makeActionPages(null, {
    workflows: [workflow([sendQuoteAction])],
    slug: SLUG,
  });

  for (const page of pages) {
    expect(page._ref.vars.left_variant).toBe("steps");
    expect(page._ref.vars.history_in_drawer).toBe(false);
  }
});

test("makeActionPages: the per-workflow check page carries the derived layout vars", () => {
  const wf = { ...workflow([scheduleFollowupAction]), page_layout: "wide" };
  const [checkPage] = makeActionPages(null, { workflows: [wf], slug: SLUG });

  expect(pageIdOf(checkPage)).toBe("onboarding-action");
  expect(checkPage._ref.vars.left_variant).toBe("progress");
  expect(checkPage._ref.vars.history_in_drawer).toBe(true);
});
