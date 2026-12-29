import assert from "node:assert/strict";
import test from "node:test";
import { authError, parseCurrentPassword, parseNewPassword } from "../lib/authHelpers.ts";
import { NO_CHOICES, choicesFrom, choicesToProfile, hasAllergy, parseMonthYear, toggleAllergy } from "../lib/profileInput.ts";

test("a new password says how much is missing, logging in accepts any length", () => {
  assert.match(parseNewPassword("abc").error, /5 more characters/);
  assert.match(parseNewPassword("abcdefg").error, /1 more character\./);
  assert.equal(parseNewPassword("abcdefgh").ok, true);
  assert.equal(parseNewPassword(" pass word ").value, " pass word ");
  assert.equal(parseNewPassword("a".repeat(73)).ok, false);
  assert.equal(parseNewPassword("é".repeat(37)).ok, false);
  assert.equal(parseCurrentPassword("abc123").ok, true);
  assert.equal(parseCurrentPassword("").ok, false);
});

test("auth errors become plain words and never leak server text", () => {
  const kind = (e) => authError(e).kind;
  assert.equal(kind({ code: "invalid_credentials", message: "Invalid login credentials", status: 400 }), "credentials");
  assert.equal(kind({ message: "Email not confirmed" }), "unconfirmed");
  assert.equal(kind({ code: "user_already_exists", status: 422 }), "exists");
  assert.equal(kind({ code: "over_email_send_rate_limit", status: 429 }), "rate");
  assert.equal(kind({ name: "AuthRetryableFetchError", message: "Network request failed", status: 0 }), "network");
  assert.equal(kind({ message: "Auth session missing!" }), "expired");
  assert.match(authError({ code: "same_password" }).message, /current password/);
  assert.doesNotMatch(authError({ message: "pq: relation x", status: 500 }).message, /pq/);
  assert.equal(kind(undefined), "unknown");
});

test("unanswered health questions stay unanswered", () => {
  assert.deepEqual(choicesFrom({}), NO_CHOICES);
  assert.equal(choicesFrom({ has_diabetes: false }).hasDiabetes, false);
  const saved = choicesToProfile(NO_CHOICES);
  assert.ok(Object.values(saved).every((v) => v === null));
  assert.deepEqual(choicesToProfile({ hasDiabetes: false, foodAllergies: " Eggs " }), { has_diabetes: false, food_allergies: "Eggs" });
});

test("allergy chips keep what the user typed", () => {
  assert.equal(toggleAllergy("", "Eggs"), "Eggs");
  assert.equal(toggleAllergy("belacan", "Eggs"), "belacan, Eggs");
  assert.equal(toggleAllergy("eggs, belacan", "Eggs"), "belacan");
  assert.equal(hasAllergy("shellfish", "Fish"), false);
});

test("diagnosis date accepts the ways people write a month", () => {
  const now = new Date(2026, 5, 15);
  for (const t of ["2021-06", "2021/6", "06/2021", "6-2021", "June 2021", "jun 2021", " 2021-06-15 "])
    assert.equal(parseMonthYear(t, now).value, "2021-06", t);
  assert.equal(parseMonthYear("Ogos 2020", now).value, "2020-08");
  assert.equal(parseMonthYear("Mac 2020", now).value, "2020-03");
  assert.equal(parseMonthYear("", now).value, null);
  assert.match(parseMonthYear("2021", now).error, /month/);
  for (const t of ["13/2021", "2026-07", "2027-01", "last year", "06/21", "1021-06"]) assert.equal(parseMonthYear(t, now).ok, false, t);
});
