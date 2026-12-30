/** Openly licensed recipe photos. Full credits and source links: docs/recipe-photo-credits.md */
export type RecipePhoto = { source: number; credit: string };

/** Keyed by recipe id. A recipe with no honest match has no entry. */
export const RECIPE_PHOTOS: Record<string, RecipePhoto> = {
  "herb-blend": {
    source: require("@/assets/recipes/herb-blend.jpg"),
    credit: "John Phelan, CC BY-SA 3.0",
  },
  "lemon-dressing": {
    source: require("@/assets/recipes/lemon-dressing.jpg"),
    credit: "Joey Doll, CC BY 2.0",
  },
  "oats-apple": {
    source: require("@/assets/recipes/oats-apple.jpg"),
    credit: "Shisma, CC BY 4.0",
  },
  "roti-bakar": {
    source: require("@/assets/recipes/roti-bakar.jpg"),
    credit: "Kolforn, CC BY-SA 4.0",
  },
  "steamed-fish": {
    source: require("@/assets/recipes/steamed-fish.jpg"),
    credit: "Mdsheth1986, CC BY-SA 4.0",
  },
  "beehoon-soup": {
    source: require("@/assets/recipes/beehoon-soup.jpg"),
    credit: "Wiki Farazi, CC0",
  },
  "nasi-goreng-lite": {
    source: require("@/assets/recipes/nasi-goreng-lite.jpg"),
    credit: "Gary Dee, CC BY-SA 4.0",
  },
  "tofu-taugeh": {
    source: require("@/assets/recipes/tofu-taugeh.jpg"),
    credit: "Andrea Nguyen, CC BY 2.0",
  },
  "pear-lime": {
    source: require("@/assets/recipes/pear-lime.jpg"),
    credit: "Микола Василечко, CC BY-SA 4.0",
  },
  "bihun-goreng-lite": {
    source: require("@/assets/recipes/bihun-goreng-lite.jpg"),
    credit: "naotakem, CC BY 2.0",
  },
  "bubur-ayam": {
    source: require("@/assets/recipes/bubur-ayam.jpg"),
    credit: "Sakurai Midori, CC BY 3.0",
  },
  "egg-white-omelette": {
    source: require("@/assets/recipes/egg-white-omelette.jpg"),
    credit: "Armando Olivo Martín del Campo, CC BY-SA 4.0",
  },
  "ayam-halia": {
    source: require("@/assets/recipes/ayam-halia.jpg"),
    credit: "Takeaway, CC BY-SA 4.0",
  },
  "kobis-goreng": {
    source: require("@/assets/recipes/kobis-goreng.jpg"),
    credit: "Ralff Nestor Nacor, CC BY-SA 4.0",
  },
  "telur-kukus": {
    source: require("@/assets/recipes/telur-kukus.jpg"),
    credit: "Sitgayaniela, CC BY-SA 4.0",
  },
  "kerabu-timun": {
    source: require("@/assets/recipes/kerabu-timun.jpg"),
    credit: "T.Tseng, CC BY 2.0",
  },
};
