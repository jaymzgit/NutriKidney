import assert from "node:assert/strict";
import test from "node:test";
import { isRecoveryLink, parseAuthLink } from "../lib/authLink.ts";

test("reads a one-time code", () => {
  assert.deepEqual(parseAuthLink("nutrikidney://auth-callback?code=abc-1"), { type: "code", code: "abc-1" });
  assert.deepEqual(parseAuthLink("nutrikidney://auth-callback?code=abc#"), { type: "code", code: "abc" });
});

test("reads tokens after the #", () => {
  const link = parseAuthLink("nutrikidney:///auth-callback#access_token=a.b.c&refresh_token=r&token_type=bearer");
  assert.deepEqual(link, { type: "tokens", access_token: "a.b.c", refresh_token: "r" });
});

test("reports errors from the query or the hash", () => {
  assert.equal(parseAuthLink("nutrikidney://auth-callback?error=access_denied&error_description=no").code, "access_denied");
  assert.equal(parseAuthLink("nutrikidney://reset-password#error=access_denied&error_code=otp_expired").code, "otp_expired");
  assert.equal(parseAuthLink("nutrikidney://auth-callback").type, "none");
});

test("recognises the reset link by its path only", () => {
  assert.equal(isRecoveryLink("nutrikidney://reset-password?code=x"), true);
  assert.equal(isRecoveryLink("nutrikidney://auth-callback?next=reset-password"), false);
});
