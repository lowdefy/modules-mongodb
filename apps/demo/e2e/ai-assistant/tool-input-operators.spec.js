import { test, expect } from "../fixtures.js";

// Lowdefy refuses a browser payload holding a key that starts with "$". A thread's tool inputs
// hold such keys as the model wrote them, so save-thread allows them under `messages` and nowhere
// else: the thread keeps saving, and a "$" key in conversationId, which the endpoint reads into
// its filters, is still refused. The agent call is intercepted.

const THREADS = "conversations";

const USER = {
  id: "e2e-operators-user",
  name: "Operators User",
  email: "operators@example.com",
  roles: ["admin"],
  profile: { name: "Operators User", profile_created: true },
};

const TOOL_INPUT = { filter: { status: { $in: ["open"] } } };

function streamBody(events) {
  return (
    events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("") +
    "data: [DONE]\n\n"
  );
}

function textEvents(text) {
  return [
    { type: "start-step" },
    { type: "text-start", id: "t1" },
    { type: "text-delta", id: "t1", delta: text },
    { type: "text-end", id: "t1" },
    { type: "finish-step" },
  ];
}

// The first reply calls a tool with a "$" key in its input, then answers; later replies answer.
async function interceptAgent(page) {
  let call = 0;
  await page.route("**/api/agent/**", async (route) => {
    const first = call === 0;
    call += 1;
    const toolEvents = [
      { type: "start-step" },
      {
        type: "tool-input-available",
        toolCallId: "op-call-1",
        toolName: "find_tickets",
        input: TOOL_INPUT,
      },
      {
        type: "tool-output-available",
        toolCallId: "op-call-1",
        output: { count: 1 },
      },
      { type: "finish-step" },
    ];
    await route.fulfill({
      status: 200,
      headers: {
        "content-type": "text/event-stream",
        "x-vercel-ai-ui-message-stream": "v1",
      },
      body: streamBody([
        { type: "start" },
        ...(first ? toolEvents : []),
        ...textEvents(first ? "One ticket is open." : "None are closed."),
        { type: "finish" },
      ]),
    });
  });
}

async function storedToolInput(mdb) {
  const thread = await mdb.collection(THREADS).findOne({ user_id: USER.id });
  const part = (thread?.messages ?? [])
    .flatMap((message) => message.parts ?? [])
    .find((item) => item.toolCallId === "op-call-1");
  return part?.input;
}

async function send(panel, text) {
  const composer = panel.getByPlaceholder("Ask about the demo app…");
  await composer.fill(text);
  await composer.press("Enter");
}

test("a thread whose tool input holds a $ key saves and reloads", async ({
  ldf,
  page,
  mdb,
}) => {
  const statuses = [];
  page.on("response", (response) => {
    if (
      /\/api\/endpoints\/ai-assistant\/(save|title)-thread$/.test(
        response.url(),
      )
    ) {
      statuses.push(response.status());
    }
  });
  await interceptAgent(page);
  await ldf.user(USER);
  await ldf.goto("/home");

  await page.getByRole("button", { name: "Open assistant" }).click();
  const panel = page.locator("#ai_panel");
  await send(panel, "Which tickets are open?");
  await expect(panel.getByText("One ticket is open.")).toBeVisible();
  // The save on this send carries the reply above, tool input and all.
  await send(panel, "And closed ones?");
  await expect(panel.getByText("None are closed.")).toBeVisible();

  await expect.poll(() => storedToolInput(mdb)).toEqual(TOOL_INPUT);
  expect(statuses.length).toBeGreaterThan(0);
  expect(statuses.every((status) => status === 200)).toBe(true);

  await page.reload();
  await page.getByRole("button", { name: "Open assistant" }).click();
  await expect(
    page.locator("#ai_panel").getByText("One ticket is open."),
  ).toBeVisible();
});

test("a thread is titled from an exchange that mentions an operator", async ({
  ldf,
  page,
}) => {
  await ldf.user(USER);
  const response = await page.request.post(
    "/api/endpoints/ai-assistant/title-thread",
    {
      data: {
        payload: {
          conversationId: "e2e-operators-title",
          prompt: "Which tickets are open?",
          reply:
            'I searched with { status: { $in: ["open"] } }. One ticket is open.',
          replaces: "Which tickets are open?",
          context: null,
        },
      },
    },
  );
  expect(response.status()).toBe(200);
});

test("a save with a $ key in conversationId is refused", async ({
  ldf,
  page,
  mdb,
}) => {
  await ldf.user(USER);
  const response = await page.request.post(
    "/api/endpoints/ai-assistant/save-thread",
    {
      data: {
        payload: {
          conversationId: { $ne: null },
          messages: [
            { id: "m1", role: "user", parts: [{ type: "text", text: "Hi" }] },
          ],
          scope: "demo",
        },
      },
    },
  );
  // Refused by Lowdefy's "$" check at "conversationId.$ne"; a Lowdefy without that check
  // refuses it through payloadSchema instead.
  expect(response.status()).toBe(400);
  expect((await response.json()).message).toContain("conversationId");
  expect(
    await mdb.collection(THREADS).countDocuments({ user_id: USER.id }),
  ).toBe(0);
});
