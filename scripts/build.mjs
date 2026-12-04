// Build data/*.csv from the archived WHO GHO responses.
//   node scripts/build.mjs        (no dependencies; Node 18+)
//
// Values are WHO's, unchanged: the build selects, labels and reshapes (one row per
// country and year, one column per indicator and sex) and does not round, smooth,
// fill or compute anything. It stops if any check fails (see archive/PROVENANCE.md),
// so a broken or truncated download can never replace the published series.

import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { toCSV } from "./csv.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIRST_YEAR = 1990;
const LAST_YEAR = 2024;
// Last year already published for each indicator: a refresh that ends earlier is a truncated download.
const MIN_LAST = { obesity: 2024, tobacco: 2024, alcohol: 2024 };

const fail = (msg) => { console.error(`build: ${msg}`); process.exit(1); };
const load = (f) => JSON.parse(gunzipSync(readFileSync(join(ROOT, "archive", f))).toString("utf8")).value;

// indicator code -> [measure key, {GHO sex code -> column suffix}, [min, max] sanity range]
const INDICATORS = {
  NCD_BMI_30A: ["obesity_pct", { SEX_BTSX: "both", SEX_MLE: "men", SEX_FMLE: "women" }, [0, 100]],
  M_Est_tob_curr_std: ["tobacco_pct", { SEX_BTSX: "both", SEX_MLE: "men", SEX_FMLE: "women" }, [0, 100]],
  SA_0000001688: ["alcohol_litres", { SEX_BTSX: "" }, [0, 30]],
};
const COLS = [];
for (const [, [m, sexes]] of Object.entries(INDICATORS))
  for (const s of Object.values(sexes)) COLS.push(s ? `${m}_${s}` : `${m.replace("_litres", "_litres_per_capita")}`);
const AGG_TYPES = { GLOBAL: "global", REGION: "who-region", WORLDBANKINCOMEGROUP: "income-group" };

// Names: the GHO dimension tables.
const countryDim = new Map(load("dimension-COUNTRY.json.gz").map((c) => [c.Code, c]));
const regionDim = new Map(load("dimension-REGION.json.gz").map((c) => [c.Code, c.Title]));
const incomeDim = new Map(load("dimension-WORLDBANKINCOMEGROUP.json.gz").map((c) => [c.Code, c.Title]));
const WHO_REGIONS = ["AFR", "AMR", "EMR", "EUR", "SEAR", "WPR"];
for (const r of WHO_REGIONS) if (!regionDim.has(r)) fail(`WHO region ${r} missing from the REGION dimension`);

const country = new Map(); // `${iso3}|${year}` -> row
const agg = new Map(); // `${type}|${code}|${year}` -> row
const lastYear = {};
const stats = {};

for (const [code, [measure, sexes, [lo, hi]]] of Object.entries(INDICATORS)) {
  const rows = load(`${code}.json.gz`);
  const key = measure.split("_")[0];
  let n = 0;
  for (const r of rows) {
    if (r.IndicatorCode !== code) fail(`${code}: unexpected indicator ${r.IndicatorCode}`);
    if (!(r.Dim1 in sexes) && !(r.Dim1 === null && "SEX_BTSX" in sexes && Object.keys(sexes).length === 1)) {
      fail(`${code}: unexpected sex dimension ${r.Dim1}`);
    }
    const sex = sexes[r.Dim1 ?? "SEX_BTSX"];
    const col = sex ? `${measure}_${sex}` : measure.replace("_litres", "_litres_per_capita");
    if (r.TimeDim < FIRST_YEAR || r.TimeDim > LAST_YEAR) fail(`${code}: year ${r.TimeDim} outside ${FIRST_YEAR}-${LAST_YEAR}`);
    if (r.NumericValue === null || typeof r.NumericValue !== "number") fail(`${code}: non-numeric value for ${r.SpatialDim} ${r.TimeDim}`);
    if (r.NumericValue < lo || r.NumericValue > hi) fail(`${code}: ${r.SpatialDim} ${r.TimeDim} value ${r.NumericValue} outside ${lo}-${hi}`);
    let target, k, base;
    if (r.SpatialDimType === "COUNTRY") {
      const c = countryDim.get(r.SpatialDim);
      if (!c) fail(`${code}: country ${r.SpatialDim} not in the COUNTRY dimension`);
      k = `${r.SpatialDim}|${r.TimeDim}`;
      base = { iso3: r.SpatialDim, country: c.Title, who_region: c.ParentTitle, year: r.TimeDim };
      target = country;
    } else if (r.SpatialDimType in AGG_TYPES) {
      const code2 = r.SpatialDim;
      if (r.SpatialDimType === "REGION" && !WHO_REGIONS.includes(code2)) continue; // sub-regions are not published here
      const name = r.SpatialDimType === "GLOBAL" ? "World" : r.SpatialDimType === "REGION" ? regionDim.get(code2) : incomeDim.get(code2);
      if (!name) fail(`${code}: no name for ${r.SpatialDimType} ${code2}`);
      k = `${r.SpatialDimType}|${code2}|${r.TimeDim}`;
      base = { group_type: AGG_TYPES[r.SpatialDimType], group_code: code2, group_name: name, year: r.TimeDim };
      target = agg;
    } else continue; // UN regions etc.
    if (!target.has(k)) target.set(k, base);
    const row = target.get(k);
    if (row[col] !== undefined) fail(`${code}: duplicate ${k} ${col}`);
    row[col] = r.NumericValue;
    if (code === "M_Est_tob_curr_std" && r.SpatialDimType === "COUNTRY") {
      // WHO's comment says where a value is a substitute (smoking prevalence in place of missing
      // tobacco use) or a projection from an older survey. Same for all three sex rows.
      const c = r.Comments || "";
      const flags = [c.includes("Tobacco smoking estimates are substituted") ? "smoking (substituted by WHO)" : "tobacco use", c.includes("This is a projection") ? "true" : "false"];
      if (row.tobacco_measure === undefined) [row.tobacco_measure, row.tobacco_projected] = flags;
      else if (row.tobacco_measure !== flags[0] || row.tobacco_projected !== flags[1]) fail(`tobacco comments differ between sexes for ${k}`);
    }
    n++;
    if (r.SpatialDimType === "COUNTRY") lastYear[key] = Math.max(lastYear[key] ?? 0, r.TimeDim);
  }
  stats[code] = n;
}
for (const [k, min] of Object.entries(MIN_LAST)) if ((lastYear[k] ?? 0) < min) fail(`${k}: latest year ${lastYear[k]} is before the last published year ${min}`);

// Checks on the assembled panel.
const countryRows = [...country.values()].sort((a, b) => a.country.localeCompare(b.country) || a.year - b.year);
const aggRows = [...agg.values()].sort((a, b) => a.group_type.localeCompare(b.group_type) || a.group_name.localeCompare(b.group_name) || a.year - b.year);
const iso = new Set(countryRows.map((r) => r.iso3));
if (iso.size < 190) fail(`only ${iso.size} countries`);
const need = { obesity_pct_both: 190, tobacco_pct_both: 150, alcohol_litres_per_capita: 190 };
for (const [c, min] of Object.entries(need)) {
  const have = new Set(countryRows.filter((r) => r.year === LAST_YEAR && r[c] !== undefined).map((r) => r.iso3)).size;
  if (have < min) fail(`${c}: only ${have} countries in ${LAST_YEAR} (need ${min})`);
}
// Sex columns must come as a set (both, men and women together) for obesity and tobacco.
for (const r of [...countryRows, ...aggRows])
  for (const m of ["obesity_pct", "tobacco_pct"]) {
    const present = ["both", "men", "women"].filter((s) => r[`${m}_${s}`] !== undefined).length;
    if (present !== 0 && present !== 3) fail(`${m}: incomplete sex set for ${r.iso3 ?? r.group_code} ${r.year}`);
  }
const world = aggRows.filter((r) => r.group_type === "global" && r.year === LAST_YEAR);
if (world.length !== 1 || world[0].obesity_pct_both === undefined) fail(`no world row for ${LAST_YEAR}`);
if (aggRows.filter((r) => r.group_type === "who-region").length < 6 * 30) fail("too few WHO region rows");

const COUNTRY_COLS = COLS.flatMap((c) => (c === "tobacco_pct_women" ? [c, "tobacco_measure", "tobacco_projected"] : [c]));
writeFileSync(join(ROOT, "data/risk-factors-by-country.csv"), toCSV(["iso3", "country", "who_region", "year", ...COUNTRY_COLS], countryRows));
writeFileSync(join(ROOT, "data/risk-factors-aggregates.csv"), toCSV(["group_type", "group_code", "group_name", "year", ...COLS], aggRows));
console.log(`countries ${iso.size}; country rows ${countryRows.length}; aggregate rows ${aggRows.length}; values read`, stats, "last years", lastYear);
