import type { Parsed } from "./parseInput";

/**
 * Finds the web address in whatever was pasted: "Try this! https://site.my/laksa."
 * or just "site.my/laksa". Upper case and stray spaces are fine.
 */
export function parseRecipeLink(text: string): Parsed<string> {
  const fail = (error: string): Parsed<string> => ({ ok: false, error });
  if (!text.trim()) return fail("Paste the recipe's web link.");
  const found =
    text.match(/https?:\/\/\S+/i)?.[0] ??
    text.match(/(?:^|\s)((?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?)(?=[\s,!]|\.?$)/i)?.[1];
  if (!found) return fail("Paste a full web link, for example https://www.example.com/recipe.");
  const link = found.replace(/[.,;:!?"'>\]]+$/, "").replace(/^https?:/i, (s) => s.toLowerCase());
  const url = /^https?:/.test(link) ? link : `https://${link}`;
  if (!/^https?:\/\/[^/\s.]+(\.[^/\s.]+)+([/?#]|$)/.test(url)) {
    return fail("That link looks cut off. Copy the whole address from your browser.");
  }
  return { ok: true, value: url };
}
