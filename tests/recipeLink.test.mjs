import assert from "node:assert/strict";
import test from "node:test";
import { parseRecipeLink } from "../lib/recipeLink.ts";

test("finds the link in pasted text", () => {
  for (const [text, url] of [
    ["https://site.my/laksa", "https://site.my/laksa"],
    ["  HTTPS://site.my/laksa  ", "https://site.my/laksa"],
    ["www.site.com.my/laksa?x=1", "https://www.site.com.my/laksa?x=1"],
    ["site.my", "https://site.my"],
    ["Try this! https://site.my/laksa. Sedap", "https://site.my/laksa"],
    ["http://site.my/a_(b)", "http://site.my/a_(b)"],
  ]) assert.deepEqual(parseRecipeLink(text), { ok: true, value: url }, text);
});

test("rejects text without a usable link", () => {
  for (const t of ["", "  ", "nasi lemak", "https://", "https://laksa", "me@site"]) assert.equal(parseRecipeLink(t).ok, false, t);
});
