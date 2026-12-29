import assert from "node:assert/strict";
import test from "node:test";
import { backoffMs, drainQueue } from "../lib/queueCore.ts";

const meal = (clientId) => ({ clientId, retryCount: 0 });

function harness(ids, send) {
  let queue = ids.map(meal);
  const sent = [], orphans = [];
  return {
    sent, orphans,
    ids: () => queue.map((m) => m.clientId),
    queue: () => queue,
    edit: (f) => { queue = f(queue); },
    run() {
      return drainQueue({
        read: () => queue,
        update: async (f) => { queue = f(queue); },
        send: async (m) => { await send(m.clientId); sent.push(m.clientId); },
        onOrphan: async (m) => { orphans.push(m.clientId); },
      });
    },
  };
}

test("sends everything oldest first", async () => {
  const h = harness(["a", "b"], async () => {});
  assert.equal((await h.run()).failed, null);
  assert.deepEqual(h.sent, ["a", "b"]);
  assert.deepEqual(h.ids(), []);
});

test("a meal logged while another is syncing is not lost", async () => {
  const h = harness(["a"], async (id) => { if (id === "a") h.edit((q) => [...q, meal("b")]); });
  await h.run();
  assert.deepEqual(h.sent, ["a", "b"]);
});

test("a meal deleted while it is syncing is removed from the server too", async () => {
  const h = harness(["a"], async () => h.edit(() => []));
  await h.run();
  assert.deepEqual(h.orphans, ["a"]);
  assert.deepEqual(h.ids(), []);
});

test("no connection stops the run and keeps every meal", async () => {
  const h = harness(["a", "b"], async () => { throw new Error("Network request failed"); });
  const { failed } = await h.run();
  assert.equal(failed.clientId, "a");
  assert.deepEqual(h.ids(), ["a", "b"]);
  assert.equal(h.queue()[1].retryCount, 0);
});

test("one rejected meal does not block the next", async () => {
  const h = harness(["bad", "b"], async (id) => { if (id === "bad") throw new Error("violates check constraint"); });
  await h.run();
  assert.deepEqual(h.sent, ["b"]);
  assert.deepEqual(h.ids(), ["bad"]);
  assert.match(h.queue()[0].lastError, /constraint/);
});

test("backoff is capped at five minutes", () => {
  assert.equal(backoffMs(0), 5000);
  assert.equal(backoffMs(50), 300000);
});
