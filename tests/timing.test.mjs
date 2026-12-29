import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { throttle } from "../lib/timing.ts";

test("throttle runs at once, then ignores repeats until the time is up", () => {
  let now = 0;
  const calls = [];
  const tap = throttle((x) => calls.push(x), 600, () => now);
  tap("a");
  now = 599;
  tap("b");
  now = 600;
  tap("c");
  assert.deepEqual(calls, ["a", "c"]);
});

test("the phone's offline emergency words match the server's", () => {
  const app = readFileSync("mocks/chat.ts", "utf8").match(/const EMERGENCY =\s*\/(.+)\/;/)[1];
  const py = readFileSync("backend/rag/guardrails.py", "utf8").match(/EMERGENCY = \[([\s\S]*?)\n\]/)[1];
  const offline = new RegExp(app);
  const phrases = ["chest pain", "sakit dada", "can't breathe", "sesak nafas", "fainted", "pengsan", "seizure", "no urine",
    "vomiting blood", "muntah darah", "kill myself", "nak mati", "overdose", "severe pain", "bengkak teruk", "kecemasan"];
  const server = [...py.matchAll(/r"([^"]+)"/g)].map((m) => new RegExp(m[1]));
  for (const p of phrases) {
    assert.ok(server.some((r) => r.test(p)), `server: ${p}`);
    assert.ok(offline.test(p), `phone: ${p}`);
  }
  assert.ok(!offline.test("how much salt can i eat"));
});
