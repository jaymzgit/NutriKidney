/**
 * CKD-friendly recipes, Malaysian-adapted.
 *
 * Nutrients are per serving and are ESTIMATES summed per ingredient from the
 * ASEAN Food Composition Database (INMU Mahidol, 2014 — compiled from the
 * Malaysian and other ASEAN national tables), using the Malaysian-named
 * entry wherever one exists. USDA FoodData Central (SR Legacy) is used only
 * for ingredients the ASEAN tables lack: oats, white bread, jam, sugar and
 * lime juice. Vegetables use raw values, so boiling-and-draining (leaching)
 * steps make the real potassium lower than shown. Added water counts in
 * portion_g but adds no nutrients. The herb blend and lemon dressing are
 * condiments and keep their earlier USDA estimates.
 * Not lab-measured and not individual advice — a dietitian should review.
 */
import type { MealSlot } from "@/lib/mealTargets";

export type Recipe = {
  id: string;
  title: string;
  summary: string;
  /** Slots it suits; empty = a condiment/extra, not a meal. */
  slots: MealSlot[];
  minutes: number;
  servings: number;
  portion_g: number;
  calories: number;
  sodium_mg: number;
  potassium_mg: number;
  phosphorus_mg: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  ingredients: string[];
  steps: string[];
  kidneyTips: string[];
};

export const RECIPES: Recipe[] = [
  {
    id: "herb-blend",
    title: "Salt-free herb seasoning blend",
    summary: "Shake on at the table instead of salt.",
    slots: [],
    minutes: 5,
    servings: 20,
    portion_g: 3,
    calories: 5, sodium_mg: 1, potassium_mg: 25, phosphorus_mg: 5, protein_g: 0.2, carbs_g: 1, fat_g: 0.1,
    ingredients: [
      "2 tbsp garlic powder",
      "1 tbsp onion powder",
      "1 tbsp dried parsley or coriander",
      "1 tsp ground black pepper",
      "1 tsp ground cumin",
      "1 tsp dried chilli flakes (optional)",
      "Finely grated zest of 1 lime",
    ],
    steps: [
      "Mix everything in a dry bowl.",
      "Store in a clean, dry jar with a shaker lid.",
      "Use 1 tsp in place of a pinch of salt or a stock cube.",
    ],
    kidneyTips: [
      "No salt and no potassium-chloride salt substitute.",
      "Check garlic and onion powders are not \"garlic salt\" or \"onion salt\".",
    ],
  },
  {
    id: "lemon-dressing",
    title: "Lemon-herb dressing",
    summary: "Low-sodium dressing for salads, ulam and steamed vegetables.",
    slots: [],
    minutes: 5,
    servings: 1,
    portion_g: 30,
    calories: 125, sodium_mg: 1, potassium_mg: 25, phosphorus_mg: 2, protein_g: 0.1, carbs_g: 1, fat_g: 13.5,
    ingredients: [
      "1 tbsp olive oil",
      "1 tbsp lemon or calamansi juice",
      "½ clove garlic, crushed",
      "Chopped coriander or daun kesum",
      "Black pepper",
    ],
    steps: ["Whisk the oil and juice together.", "Stir in garlic, herbs and pepper. Use the same day."],
    kidneyTips: ["Replaces bottled dressings and sauces, which are often high in sodium."],
  },
  {
    id: "oats-apple",
    title: "Cinnamon oat porridge with apple",
    summary: "Warm, filling breakfast made with water, not milk.",
    slots: ["breakfast"],
    minutes: 10,
    servings: 1,
    portion_g: 250,
    calories: 228, sodium_mg: 5, potassium_mg: 221, phosphorus_mg: 173, protein_g: 5.7, carbs_g: 45.0, fat_g: 3.0,
    ingredients: ["40 g rolled oats", "250 mL water", "½ apple, diced", "Pinch of cinnamon", "1 tsp honey (optional)"],
    steps: [
      "Simmer the oats in water for 5 minutes, stirring.",
      "Add the apple and cinnamon and cook 2 more minutes.",
      "Sweeten with honey if you like.",
    ],
    kidneyTips: [
      "Water instead of milk keeps phosphorus and potassium down.",
      "Phosphorus in oats is plant phosphorus, which is absorbed less.",
    ],
  },
  {
    id: "roti-bakar",
    title: "Roti bakar with unsalted butter and jam",
    summary: "Kopitiam-style toast, lighter on salt.",
    slots: ["breakfast", "snack"],
    minutes: 5,
    servings: 1,
    portion_g: 76,
    calories: 243, sodium_mg: 281, potassium_mg: 86, phosphorus_mg: 59, protein_g: 5.1, carbs_g: 41.4, fat_g: 6.1,
    ingredients: ["2 slices white bread", "1 tsp unsalted butter", "1 tbsp fruit jam"],
    steps: ["Toast the bread.", "Spread thinly with unsalted butter and jam."],
    kidneyTips: [
      "White bread is lower in phosphorus and potassium than wholemeal.",
      "Skip kaya made with lots of coconut milk if your potassium is high.",
    ],
  },
  {
    id: "steamed-fish",
    title: "Steamed fish with ginger and lime",
    summary: "Classic steamed fish without kicap. The flavour comes from ginger, garlic and lime.",
    slots: ["lunch", "dinner"],
    minutes: 20,
    servings: 1,
    portion_g: 220,
    calories: 307, sodium_mg: 67, potassium_mg: 314, phosphorus_mg: 170, protein_g: 14.9, carbs_g: 48.4, fat_g: 6.0,
    ingredients: [
      "60 g white fish fillet (tilapia or siakap)",
      "1 thumb ginger, shredded",
      "1 clove garlic, sliced",
      "1 spring onion",
      "Juice of 1 lime",
      "1 tsp oil",
      "150 g cooked white rice",
    ],
    steps: [
      "Lay the fish on a plate and top with ginger and garlic.",
      "Steam for 8–10 minutes until it flakes.",
      "Heat the oil, pour over with spring onion, then squeeze lime on top.",
      "Serve with the rice.",
    ],
    kidneyTips: [
      "No soy sauce or oyster sauce. Lime and ginger give the flavour.",
      "A palm-sized piece of fish keeps protein moderate.",
    ],
  },
  {
    id: "chicken-cabbage",
    title: "Garlic chicken and cabbage stir-fry",
    summary: "Quick wok dish with low-potassium cabbage.",
    slots: ["lunch", "dinner"],
    minutes: 15,
    servings: 1,
    portion_g: 300,
    calories: 353, sodium_mg: 98, potassium_mg: 459, phosphorus_mg: 184, protein_g: 16.8, carbs_g: 48.3, fat_g: 9.9,
    ingredients: [
      "60 g chicken breast, sliced",
      "80 g cabbage, shredded",
      "2 cloves garlic",
      "1 red chilli (optional)",
      "1 tsp oil",
      "1 tsp herb seasoning blend",
      "150 g cooked white rice",
    ],
    steps: [
      "Fry the garlic and chilli in oil until fragrant.",
      "Add the chicken and cook through.",
      "Add the cabbage and a splash of water; stir-fry 2 minutes.",
      "Season with the herb blend instead of salt or oyster sauce.",
    ],
    kidneyTips: ["Cabbage is one of the lowest-potassium vegetables.", "Fresh chicken, not nuggets or sausages (phosphate additives)."],
  },
  {
    id: "beehoon-soup",
    title: "Bee hoon soup with egg white and leached greens",
    summary: "Light noodle soup with home-made unsalted broth.",
    slots: ["lunch", "dinner"],
    minutes: 25,
    servings: 1,
    portion_g: 400,
    calories: 184, sodium_mg: 132, potassium_mg: 396, phosphorus_mg: 63, protein_g: 10.9, carbs_g: 32.5, fat_g: 0.9,
    ingredients: [
      "100 g cooked rice vermicelli (bee hoon)",
      "2 egg whites",
      "60 g choy sum, cut small",
      "300 mL water with ginger, garlic and spring onion (no stock cube)",
      "White pepper",
    ],
    steps: [
      "Boil the cut choy sum in plenty of water for 5 minutes, then throw the water away.",
      "Simmer the water with ginger, garlic and spring onion for 10 minutes.",
      "Add bee hoon and the greens, then stir in the egg whites.",
      "Season with white pepper.",
    ],
    kidneyTips: [
      "Egg white gives protein with very little phosphorus.",
      "The broth counts as about 300 mL of fluid.",
      "Boiling and draining the greens lowers their potassium.",
    ],
  },
  {
    id: "nasi-goreng-lite",
    title: "Nasi goreng kampung, kidney-lite",
    summary: "Fried rice without belacan, kicap or anchovies.",
    slots: ["lunch", "dinner"],
    minutes: 20,
    servings: 1,
    portion_g: 300,
    calories: 437, sodium_mg: 127, potassium_mg: 380, phosphorus_mg: 186, protein_g: 12.2, carbs_g: 51.6, fat_g: 19.6,
    ingredients: [
      "150 g cooked white rice (day-old)",
      "1 egg",
      "40 g cabbage, shredded",
      "40 g long beans, cut and boiled (water thrown away)",
      "2 shallots, 2 cloves garlic, 1 chilli, pounded",
      "1 tbsp oil",
      "1 tsp herb seasoning blend",
    ],
    steps: [
      "Fry the pounded paste in oil until fragrant.",
      "Scramble in the egg.",
      "Add the vegetables, then the rice; toss on high heat.",
      "Season with the herb blend and a squeeze of lime.",
    ],
    kidneyTips: ["Skipping belacan, ikan bilis and kicap removes most of the sodium.", "Boiled long beans lose some potassium."],
  },
  {
    id: "tofu-taugeh",
    title: "Tofu and bean sprout stir-fry with rice",
    summary: "Plant protein dish. Its phosphorus is absorbed less than meat's.",
    slots: ["lunch", "dinner"],
    minutes: 15,
    servings: 1,
    portion_g: 250,
    calories: 293, sodium_mg: 122, potassium_mg: 258, phosphorus_mg: 202, protein_g: 15.0, carbs_g: 35.6, fat_g: 9.5,
    ingredients: [
      "80 g firm tofu, cubed",
      "60 g bean sprouts (taugeh)",
      "1 clove garlic",
      "1 tsp oil",
      "Spring onion and black pepper",
      "100 g cooked white rice",
    ],
    steps: [
      "Pan-fry the tofu in oil until golden.",
      "Add garlic and bean sprouts; stir-fry 1 minute.",
      "Finish with spring onion and pepper. Serve with rice.",
    ],
    kidneyTips: ["Choose plain tofu, not fried tofu puffs with added salt."],
  },
  {
    id: "pear-lime",
    title: "Chilled pear with lime",
    summary: "Low-potassium sweet snack.",
    slots: ["snack"],
    minutes: 3,
    servings: 1,
    portion_g: 150,
    calories: 90, sodium_mg: 3, potassium_mg: 99, phosphorus_mg: 19, protein_g: 0.8, carbs_g: 21.4, fat_g: 0.2,
    ingredients: ["1 pear (about 150 g)", "Squeeze of lime", "Pinch of cinnamon (optional)"],
    steps: ["Slice the pear, squeeze over lime and chill."],
    kidneyTips: ["Pear and apple are lower in potassium than banana or durian."],
  },
  {
    id: "fruit-cup",
    title: "Pineapple and papaya cup",
    summary: "Small tropical fruit cup.",
    slots: ["snack"],
    minutes: 5,
    servings: 1,
    portion_g: 160,
    calories: 70, sodium_mg: 28, potassium_mg: 210, phosphorus_mg: 21, protein_g: 1.1, carbs_g: 15.1, fat_g: 0.2,
    ingredients: ["80 g pineapple", "80 g papaya"],
    steps: ["Cube the fruit and serve chilled."],
    kidneyTips: ["Keep the portion to about a cup. Fruit potassium adds up."],
  },
  {
    id: "bihun-goreng-lite",
    title: "Bihun goreng with chicken and cabbage",
    summary: "Hawker-style fried rice vermicelli, without kicap or stock cubes.",
    slots: ["lunch", "dinner"],
    minutes: 20,
    servings: 1,
    portion_g: 333,
    calories: 425, sodium_mg: 126, potassium_mg: 409, phosphorus_mg: 218, protein_g: 19.8, carbs_g: 46.6, fat_g: 17.1,
    ingredients: [
      "50 g dried rice vermicelli (bihun), soaked and drained",
      "60 g chicken breast, sliced thin",
      "60 g cabbage, shredded",
      "20 g carrot, cut into thin strips",
      "½ egg, beaten",
      "2 tsp cooking oil",
      "1 clove garlic, chopped",
      "1 stalk spring onion; white pepper and fresh chilli to taste",
    ],
    steps: [
      "Fry the garlic in oil until fragrant, then add the chicken and cook through.",
      "Add the cabbage and carrot; stir-fry 2 minutes.",
      "Push aside, scramble the egg, then toss in the bihun.",
      "Season with pepper, chilli and a squeeze of lime instead of kicap. Top with spring onion.",
    ],
    kidneyTips: [
      "A hawker plate of fried noodles can have over 2,000 mg sodium; most comes from kicap, sauces and stock cubes.",
      "Use our herb seasoning blend if it tastes flat.",
    ],
  },
  {
    id: "bubur-ayam",
    title: "Ginger chicken porridge (bubur ayam)",
    summary: "Gentle rice porridge with shredded chicken and ginger.",
    slots: ["breakfast", "dinner"],
    minutes: 40,
    servings: 2,
    portion_g: 470,
    calories: 298, sodium_mg: 68, potassium_mg: 227, phosphorus_mg: 141, protein_g: 13.6, carbs_g: 45.3, fat_g: 6.6,
    ingredients: [
      "300 g cooked white rice (or 75 g uncooked rice)",
      "500 mL water",
      "100 g chicken breast",
      "15 g ginger, sliced into strips",
      "2 cloves garlic, chopped",
      "1 tsp cooking oil",
      "2 stalks spring onion; white pepper",
    ],
    steps: [
      "Simmer the rice, water, ginger and whole chicken breast for 25–30 minutes, stirring now and then.",
      "Take out the chicken, shred it and stir it back in.",
      "Fry the garlic in oil until golden and spoon over each bowl with spring onion and pepper.",
    ],
    kidneyTips: [
      "No stock cube or salt: flavour comes from ginger, garlic oil and pepper.",
      "The water counts towards your fluids. Check your fluid goal if it is limited.",
    ],
  },
  {
    id: "egg-white-omelette",
    title: "Egg-white omelette with shallots and capsicum",
    summary: "Fluffy breakfast omelette, lighter on phosphorus than whole eggs.",
    slots: ["breakfast"],
    minutes: 10,
    servings: 1,
    portion_g: 181,
    calories: 179, sodium_mg: 200, potassium_mg: 277, phosphorus_mg: 128, protein_g: 14.6, carbs_g: 6.3, fat_g: 10.4,
    ingredients: [
      "2 egg whites",
      "1 whole egg",
      "3 shallots (bawang merah), chopped",
      "30 g capsicum, diced",
      "1 tsp cooking oil",
      "Pepper and chopped chilli",
    ],
    steps: [
      "Beat the egg whites and whole egg with pepper.",
      "Soften the shallots and capsicum in the oil for 2 minutes.",
      "Pour in the eggs and cook gently until set; fold and serve.",
    ],
    kidneyTips: ["Most of an egg's phosphorus is in the yolk, so swapping two yolks for whites cuts phosphorus."],
  },
  {
    id: "ayam-halia",
    title: "Ginger chicken stir-fry with rice",
    summary: "Ayam masak halia, with fragrant ginger and spring onion, no oyster sauce.",
    slots: ["lunch", "dinner"],
    minutes: 20,
    servings: 1,
    portion_g: 295,
    calories: 435, sodium_mg: 93, potassium_mg: 392, phosphorus_mg: 214, protein_g: 20.4, carbs_g: 51.5, fat_g: 15.9,
    ingredients: [
      "80 g chicken breast, sliced",
      "15 g ginger, cut into matchsticks",
      "3 shallots (bawang merah), sliced",
      "2 stalks spring onion, cut into lengths",
      "2 tsp cooking oil",
      "½ tsp sugar",
      "150 g cooked white rice",
    ],
    steps: [
      "Fry the ginger in oil until fragrant and lightly golden.",
      "Add the shallots and chicken; stir-fry until the chicken is cooked.",
      "Add the sugar, a splash of water and the spring onion. Toss 30 seconds and serve with rice.",
    ],
    kidneyTips: [
      "Oyster sauce and kicap add a lot of sodium. Ginger and a little sugar give the same savoury-sweet taste.",
      "Keep the chicken to about palm size.",
    ],
  },
  {
    id: "kobis-goreng",
    title: "Garlic cabbage and carrot with rice",
    summary: "Leached vegetables, then stir-fried with garlic. Lower in potassium.",
    slots: ["lunch", "dinner"],
    minutes: 15,
    servings: 1,
    portion_g: 292,
    calories: 292, sodium_mg: 90, potassium_mg: 403, phosphorus_mg: 86, protein_g: 5.4, carbs_g: 49.4, fat_g: 7.3,
    ingredients: [
      "100 g cabbage, shredded",
      "30 g carrot, sliced thin",
      "2 cloves garlic, chopped",
      "1½ tsp cooking oil",
      "150 g cooked white rice",
    ],
    steps: [
      "Boil the cabbage and carrot in plenty of unsalted water for 5 minutes, then drain and throw the water away.",
      "Fry the garlic in oil, add the drained vegetables and toss for 1 minute.",
      "Serve with rice; add a palm-sized portion of fish or chicken if your plan allows.",
    ],
    kidneyTips: [
      "Boiling and draining (leaching) removes some potassium into the water.",
      "Low in protein on its own. Pair it with a small protein portion.",
    ],
  },
  {
    id: "telur-kukus",
    title: "Steamed egg custard with rice",
    summary: "Silky Chinese-style steamed egg, seasoned with spring onion instead of soy sauce.",
    slots: ["lunch", "dinner"],
    minutes: 15,
    servings: 1,
    portion_g: 315,
    calories: 356, sodium_mg: 182, potassium_mg: 209, phosphorus_mg: 244, protein_g: 16.7, carbs_g: 46.1, fat_g: 11.5,
    ingredients: ["2 eggs", "60 mL water", "1 stalk spring onion, sliced", "White pepper", "150 g cooked white rice"],
    steps: [
      "Beat the eggs with the water and pepper; strain into a shallow dish.",
      "Cover and steam on low heat for 10–12 minutes until just set.",
      "Top with spring onion and serve with rice.",
    ],
    kidneyTips: ["Skip the soy-sauce drizzle; a few drops of sesame oil and spring onion add flavour without salt."],
  },
  {
    id: "kerabu-timun",
    title: "Cucumber and pineapple kerabu",
    summary: "Crunchy sweet-sour salad, a fresh snack or side.",
    slots: ["snack"],
    minutes: 10,
    servings: 1,
    portion_g: 188,
    calories: 64, sodium_mg: 28, potassium_mg: 245, phosphorus_mg: 35, protein_g: 1.2, carbs_g: 14.0, fat_g: 0.2,
    ingredients: ["100 g cucumber, diced", "60 g pineapple, diced", "1–2 shallots (bawang merah), sliced", "2 tsp lime juice", "½ tsp sugar", "Sliced chilli (optional)"],
    steps: ["Toss everything together and chill for 10 minutes before serving."],
    kidneyTips: ["No belacan, fish sauce or salt. Lime and chilli carry the flavour."],
  },
];

export function recipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}
