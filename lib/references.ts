/**
 * Every source the app quotes. Screens list the ones they use at the bottom
 * (components/References.tsx); diet tips show them all.
 */
export type RefKey =
  | "Haron 2022"
  | "MDA Renal"
  | "MyFCD"
  | "MOH CPG 2018"
  | "ASEAN FCD 2014"
  | "Yeo 2021"
  | "TKPI"
  | "KDIGO 2024"
  | "KDOQI 2020"
  | "NIDDK"
  | "FDA"
  | "USDA FDC"
  | "Cupisti 2013"
  | "Martinez-Pineda 2016";

export type Reference = { short: RefKey; full: string; url?: string };

/**
 * Ordered by priority: Malaysian → South-East Asian → international guidelines
 * → US → European. Lists on screens keep this order.
 */
export const REFERENCES: Reference[] = [
  // Malaysia
  { short: "Haron 2022", full: "Haron H, Zainal Arifen ZN, Shahar S, et al. Street Food in Malaysia: What Are the Sodium Levels? Foods. 2022;11(23):3791. Lab-measured sodium and serving weights of Malaysian street food.", url: "https://doi.org/10.3390/foods11233791" },
  { short: "MDA Renal", full: "Malaysian Dietitians' Association. Eat the Renal Way — Controlling Phosphorus Intake (food table adapted from Tilakavati et al., 2001).", url: "https://www.dietitians.org.my/pages/default/152068" },
  { short: "MyFCD", full: "Institute for Medical Research, Ministry of Health Malaysia. Malaysian Food Composition Database (MyFCD), 1997 dataset. The site is under maintenance until March 2027; values were read from archived official pages.", url: "https://myfcd.moh.gov.my/" },
  { short: "MOH CPG 2018", full: "Malaysian Health Technology Assessment Section, Ministry of Health Malaysia. Clinical Practice Guidelines: Management of Chronic Kidney Disease in Adults, 2nd ed. 2018. Section 4.3: 0.8 g/kg/day of protein in diabetic kidney disease.", url: "https://msn.org.my/wp-content/uploads/2022/12/CPG_Management_of_Chronic_Kidney_Disease_Second_Edition.pdf" },
  // South-East Asia
  { short: "ASEAN FCD 2014", full: "Institute of Nutrition, Mahidol University. ASEAN Food Composition Database, electronic version 1 (2014), compiled from Malaysian and other ASEAN national tables. Ingredient values for recipes.", url: "https://inmu.mahidol.ac.th/aseanfoods/composition_data.html" },
  { short: "Yeo 2021", full: "Yeo PLQ, Bi X, Yeo MTY, Henry CJ, Gutiérrez Fernández ÁJ. Energy Content and Nutrient Profiles of Frequently Consumed Meals in Singapore. Foods. 2021;10(7):1659. Lab-measured portions, energy, macronutrients and sodium of Malay, Chinese and Indian hawker meals.", url: "https://doi.org/10.3390/foods10071659" },
  { short: "TKPI", full: "Ministry of Health, Republic of Indonesia. Tabel Komposisi Pangan Indonesia (TKPI). Used for dishes the Malaysian tables lack or that could not be read.", url: "https://www.panganku.org/" },
  // International guidelines
  { short: "KDIGO 2024", full: "KDIGO CKD Work Group (Stevens PE et al.). KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int. 2024.", url: "https://doi.org/10.1016/j.kint.2023.10.018" },
  { short: "KDOQI 2020", full: "Kistler BM, Moore LW, Benner D, Biruete A et al. The ISRNM Commentary on the NKF and Academy of Nutrition and Dietetics KDOQI Clinical Practice Guideline for Nutrition in CKD. J Ren Nutr. 2021;31(2):116–120.", url: "https://doi.org/10.1053/j.jrn.2020.05.002" },
  // United States
  { short: "NIDDK", full: "NIDDK. Healthy Eating for Adults with Chronic Kidney Disease.", url: "https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd/healthy-eating-adults-chronic-kidney-disease" },
  { short: "FDA", full: "U.S. FDA. Sodium in Your Diet.", url: "https://www.fda.gov/food/nutrition-education-resources-materials/sodium-your-diet" },
  { short: "USDA FDC", full: "USDA FoodData Central. SR Legacy (2018) for recipe ingredients the ASEAN tables lack; FNDDS survey foods for dishes no Asian table lists.", url: "https://fdc.nal.usda.gov/" },
  // Europe
  { short: "Cupisti 2013", full: "Cupisti A, Kalantar-Zadeh K. Management of natural and added dietary phosphorus burden in kidney disease. Semin Nephrol. 2013.", url: "https://doi.org/10.1016/j.semnephrol.2012.12.018" },
  { short: "Martinez-Pineda 2016", full: "Martínez-Pineda M et al. Reduction of potassium content of green bean pods and chard by culinary processing. Nefrología. 2016.", url: "https://doi.org/10.1016/j.nefroe.2016.03.009" },
];

export function refsFor(keys: RefKey[]): Reference[] {
  return REFERENCES.filter((r) => keys.includes(r.short));
}
