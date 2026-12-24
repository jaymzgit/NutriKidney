/**
 * Personalised dietary recommendations — rule-based, offline.
 *
 * Tips come from the references below; personalisation only changes which
 * tips are shown first and why. Nothing here changes a limit.
 */
import type { NutrientLimits } from "./ckdLimits";
import type { KidneyTotals } from "./mealTargets";
import type { RefKey } from "./references";

export type TipTopic = "sodium" | "potassium" | "phosphorus" | "protein" | "fluid" | "heart" | "diabetes";

export type Tip = {
  id: string;
  topic: TipTopic;
  title: string;
  body: string;
  source: RefKey;
};

export type RankedTip = Tip & { reason?: string };

export { REFERENCES } from "./references";

export const TIPS: Tip[] = [
  { id: "herbs", topic: "sodium", title: "Flavour with herbs, not salt", body: "Use lemon or lime juice, garlic, ginger, lemongrass, daun kesum, pepper or chilli instead of salt, kicap and stock cubes. Try our herb seasoning blend recipe.", source: "NIDDK" },
  { id: "sauces", topic: "sodium", title: "Watch the sauces", body: "Kicap, sos tiram, belacan, budu, ikan masin and instant-noodle flavour packets are very salty. Ask for \"kurang garam\" and sauce on the side at hawker stalls.", source: "NIDDK" },
  { id: "labels", topic: "sodium", title: "Read the label", body: "On a nutrition label, 5% Daily Value of sodium or less is low and 20% or more is high.", source: "FDA" },
  { id: "rinse", topic: "sodium", title: "Drain and rinse canned food", body: "Rinse canned vegetables, beans, meat and fish under the tap to wash some salt away.", source: "NIDDK" },
  { id: "kdigo-sodium", topic: "sodium", title: "Aim for under 2,000 mg sodium a day", body: "Kidney guidelines suggest less than 2 g of sodium a day (about one teaspoon of salt in total, including what is already in food). Your daily sodium bar on Home uses your own limit.", source: "KDIGO 2024" },
  { id: "hawker-noodles", topic: "sodium", title: "Hawker noodles are the saltiest plates", body: "In a Malaysian study, a plate of fried noodles averaged about 2,200 mg sodium and a bowl of Penang laksa about 2,000 mg — a whole day's worth. Pick plain rice dishes more often, ask for less sauce, and leave most of the soup or gravy.", source: "Haron 2022" },
  { id: "nasi-lemak-sides", topic: "sodium", title: "Keep nasi lemak simple", body: "Plain nasi lemak with sambal measured about 640 mg sodium a plate; with fried chicken it was about 1,430 mg. Take a small spoon of sambal and skip extra fried sides.", source: "Haron 2022" },
  { id: "salt-sub", topic: "potassium", title: "Skip salt substitutes", body: "Many \"lite\" salts and salt substitutes are potassium chloride. Avoid them unless your doctor says they are safe.", source: "NIDDK" },
  { id: "leach", topic: "potassium", title: "Boil and drain vegetables", body: "Peel and cut vegetables small, boil in plenty of water, then throw the water away. This can remove roughly a third to half of the potassium.", source: "Martinez-Pineda 2016" },
  { id: "low-k-fruit", topic: "potassium", title: "Pick lower-potassium fruit", body: "Apple, pear, grapes, pineapple and papaya in small portions are better choices than banana, durian, dates, dried fruit or coconut water.", source: "NIDDK" },
  { id: "phos-additives", topic: "phosphorus", title: "Avoid \"phos\" additives", body: "Phosphate additives (look for \"phos\" in the ingredients, e.g. phosphoric acid, sodium phosphate) are almost fully absorbed, while natural phosphorus is only partly absorbed. Cola, processed cheese, nuggets, sausages and fish balls often contain them.", source: "Cupisti 2013" },
  { id: "plant-protein", topic: "phosphorus", title: "Mix in plant protein", body: "Phosphorus from plant foods like tofu, tempeh and dhal is absorbed less than from meat and dairy.", source: "NIDDK" },
  { id: "mda-phos-limit", topic: "phosphorus", title: "Know your phosphorus allowance", body: "Malaysian dietitians suggest about 800–1,000 mg of phosphorus a day for most people with CKD. Your own limit may differ — check with your dietitian.", source: "MDA Renal" },
  { id: "hawker-phos", topic: "phosphorus", title: "Some hawker staples are high in phosphorus", body: "A plate of nasi lemak, a roti canai or a packet of instant noodles is each high in phosphorus (over 80 mg a serving). Plain bihun, kuey teow, mee kuning and idli are low.", source: "MDA Renal" },
  { id: "teh-tarik", topic: "phosphorus", title: "Plain tea over teh tarik", body: "Teh tarik and kopi with milk are high in phosphorus; plain or Chinese tea and air tebu are low. Keep chocolate malt drinks, cola, milk, yoghurt and cheese occasional — non-dairy creamer is a lower-phosphorus option.", source: "MDA Renal" },
  { id: "soft-bones", topic: "phosphorus", title: "Leave the soft bones", body: "Don't eat the cartilage and soft bones of fish, shellfish, chicken or meat — they are rich in phosphorus.", source: "MDA Renal" },
  { id: "egg-white", topic: "phosphorus", title: "Egg whites: protein without much phosphorus", body: "Egg white has about 14 mg phosphorus per 100 g, compared with about 200 mg in whole egg — most of it is in the yolk. Try an omelette made with two whites and one whole egg.", source: "ASEAN FCD 2014" },
  { id: "protein-portion", topic: "protein", title: "Right-size your protein", body: "If you have stage 3–5 CKD and are not on dialysis, guidelines suggest about 0.55–0.6 g of protein per kg body weight a day. If you also have diabetes, Malaysia's guideline sets 0.8 g per kg, because less can cause malnutrition. Dialysis needs more — ask your care team.", source: "MOH CPG 2018" },
  { id: "palm", topic: "protein", title: "Palm-sized meat or fish", body: "Keep meat, chicken or fish to about the size of your palm per meal, and choose fresh over processed.", source: "NIDDK" },
  { id: "fluid-count", topic: "fluid", title: "Count every drink", body: "Soup, kuah, ice, jelly and fruit all add fluid. Your care team sets how much is right for you.", source: "NIDDK" },
  { id: "cook-method", topic: "heart", title: "Steam, grill or bake", body: "Choose steamed, grilled, baked or stir-fried over deep-fried, and use less santan. Small amounts of olive or canola oil are heart-friendlier.", source: "NIDDK" },
  { id: "diabetes-juice", topic: "diabetes", title: "Treating a low? Choose the right juice", body: "If you have diabetes and need sugar for a low, apple, grape or cranberry juice are lower in potassium than orange juice.", source: "NIDDK" },
];

export function getRecommendations(input: {
  stage: string | null;
  hasDiabetes?: boolean | null;
  hasHypertension?: boolean | null;
  /** eGFR the patient entered in Settings. */
  egfr?: number | null;
  today?: KidneyTotals;
  limits?: NutrientLimits;
}): RankedTip[] {
  const reasons = new Map<TipTopic, string>();
  const note = (t: TipTopic, r: string) => {
    if (!reasons.has(t)) reasons.set(t, r);
  };

  const { egfr, today, limits } = input;
  if (today && limits) {
    for (const k of ["sodium", "potassium", "phosphorus", "protein"] as const) {
      const pct = limits[k] > 0 ? today[k] / limits[k] : 0;
      if (pct >= 0.8) note(k, `You've used ${Math.round(pct * 100)}% of today's ${k} limit.`);
    }
  }
  if (input.hasHypertension) note("sodium", "Less salt also helps control blood pressure.");
  if (input.hasDiabetes) note("diabetes", "You told us you have diabetes.");
  if (egfr != null && egfr < 30) note("protein", `Your last eGFR was ${egfr}.`);

  const late = input.stage && !["1", "2", "tx"].includes(input.stage);
  if (input.stage === "hd" || input.stage === "pd")
    note("protein", "On dialysis you need MORE protein than before dialysis — about 1.0–1.2 g per kg.");
  const topicOrder: TipTopic[] = late
    ? ["sodium", "potassium", "phosphorus", "protein", "fluid", "heart", "diabetes"]
    : ["sodium", "heart", "protein", "phosphorus", "potassium", "fluid", "diabetes"];

  return TIPS.filter((t) => t.topic !== "diabetes" || input.hasDiabetes)
    .map((t) => ({ ...t, reason: reasons.get(t.topic) }))
    .sort((a, b) => {
      const ra = a.reason ? 0 : 1;
      const rb = b.reason ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return topicOrder.indexOf(a.topic) - topicOrder.indexOf(b.topic);
    });
}

/** One tip per day, rotating, preferring personalised ones. */
export function tipOfTheDay(tips: RankedTip[], now: Date = new Date()): RankedTip | null {
  if (tips.length === 0) return null;
  const personal = tips.filter((t) => t.reason);
  const pool = personal.length ? personal : tips;
  const dayIndex = Math.floor(now.getTime() / 86_400_000);
  return pool[dayIndex % pool.length];
}
