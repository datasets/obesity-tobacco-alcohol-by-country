// Download WHO Global Health Observatory (GHO) data into archive/ and record each file
// in archive/sources.json.
//   node scripts/fetch.mjs        (no dependencies; Node 18+)
//
// Source: the GHO OData API (https://ghoapi.azureedge.net/api/<IndicatorCode>), WHO's own
// public API, no key. Each indicator is asked for the years 1990-2024 and the columns the
// build needs, and stored gzipped (the raw JSON is several MB). Required files are checked
// for shape here; a failed, empty or reshaped response stops the run and nothing is written
// over the archived copies. The WHO terms page is archived for provenance only: if it fails
// (e.g. on a GitHub runner) the archived copy is kept and the run carries on.

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = join(ROOT, "archive");
const UA = "datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)";
const API = "https://ghoapi.azureedge.net/api";
const LAST_YEAR = 2024; // later years in the tobacco series (2025, 2030) are WHO projections
const SELECT = "IndicatorCode,SpatialDimType,SpatialDim,ParentLocationCode,TimeDim,Dim1,NumericValue,Low,High,Comments,Date";
const q = (code) => `${API}/${code}?$filter=TimeDim ge 1990 and TimeDim le ${LAST_YEAR}&$select=${SELECT}`;

// [url, local name, required, minimum rows (required JSON files) ]
const FILES = [
  [q("NCD_BMI_30A"), "NCD_BMI_30A.json.gz", true, 20000],
  [q("M_Est_tob_curr_std"), "M_Est_tob_curr_std.json.gz", true, 3000],
  [q("SA_0000001688"), "SA_0000001688.json.gz", true, 4000],
  [`${API}/DIMENSION/COUNTRY/DimensionValues`, "dimension-COUNTRY.json.gz", true, 200],
  [`${API}/DIMENSION/REGION/DimensionValues`, "dimension-REGION.json.gz", true, 5],
  [`${API}/DIMENSION/WORLDBANKINCOMEGROUP/DimensionValues`, "dimension-WORLDBANKINCOMEGROUP.json.gz", true, 4],
  [`${API}/Indicator?$filter=IndicatorCode eq 'NCD_BMI_30A' or IndicatorCode eq 'M_Est_tob_curr_std' or IndicatorCode eq 'SA_0000001688'`, "indicators.json.gz", true, 3],
  ["https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions", "who-data-terms-and-conditions.html", false, 0],
  ["https://www.who.int/about/policies/publishing/copyright", "who-copyright-licensing.html", false, 0],
];

const sha = (b) => createHash("sha256").update(b).digest("hex");
const retrieved = new Date().toISOString().slice(0, 10);
const srcPath = join(ARCHIVE, "sources.json");
const previous = existsSync(srcPath) ? JSON.parse(readFileSync(srcPath, "utf8")) : [];
const out = [];
const pending = []; // write only after every required file has passed

for (const [url, name, required, minRows] of FILES) {
  try {
    const res = await fetch(url.replace(/ /g, "%20"), { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    let body = Buffer.from(await res.arrayBuffer());
    if (name.endsWith(".json.gz")) {
      const j = JSON.parse(body.toString("utf8"));
      if (!Array.isArray(j.value) || j.value.length < minRows) throw new Error(`only ${j.value?.length} rows (need ${minRows})`);
      // Stable, compact archive: drop the volatile OData context URL.
      body = gzipSync(Buffer.from(JSON.stringify({ value: j.value })), { level: 9, mtime: 0 });
    } else if (body.length < 500) throw new Error(`only ${body.length} bytes`);
    const old = previous.find((p) => p.file === name);
    const same = old && old.sha256 === sha(body);
    pending.push([join(ARCHIVE, name), body]);
    out.push({ url, file: name, retrieved: same ? old.retrieved : retrieved, bytes: body.length, sha256: sha(body) });
    console.log(`${name}: ${body.length} bytes${same ? " (unchanged)" : ""}`);
  } catch (e) {
    if (required) {
      console.error(`fetch: FAILED ${url}: ${e.message}. Nothing written.`);
      process.exit(1);
    }
    const old = previous.find((p) => p.file === name);
    if (!old) { console.error(`fetch: ${url}: ${e.message} and no archived copy`); process.exit(1); }
    out.push(old);
    console.warn(`${name}: ${e.message}; keeping the archived copy from ${old.retrieved}`);
  }
}

for (const [path, body] of pending) writeFileSync(path, body);
writeFileSync(srcPath, JSON.stringify(out, null, 2) + "\n");
