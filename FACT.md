# Fact check: obesity-tobacco-alcohol-by-country

Claims (README lede, "What stands out", Data counts, Caveats; the three `views` and the description in datapackage.json). All from WHO GHO API responses retrieved 2026-12-04 (archived gzipped in `archive/`; the CSVs in `data/` are built from them by `scripts/build.mjs`).

- World obesity (both sexes, age-standardised): 6.67% (1990, "about 7%", "6.7%") to 16.17% (2024, "about 16%", "16.2%"); women 18.44%, men 13.85% in 2024 ("18.4%", "13.8%").
- Of 199 countries with obesity data, none lower in 2024 than 1990; 140 at least doubled; 159 have women above men in 2024.
- Eight countries at 60% or more in 2024 (American Samoa 75.9, Tonga 73.8, Cook Islands 72.4, Naoero 71.4, Tokelau 70.7, Niue 66.9, Tuvalu 65.1, Samoa 64.3); United States 41.0 ("41%"), China 9.3 ("9%").
- Countries at 30% or more: 13 in 1990, 66 in 2024 (of 199).
- World tobacco use 33.1% (2000) to 19.5% (2024); men 32.5%, women 6.6% (2024); men/women ratio 4.9 ("nearly five times").
- World alcohol 4.71 litres (2000), peak 5.86 (2013, "5.9"), 4.86 (2024, "4.9").
- Tobacco: 63 of 167 countries use WHO's smoking substitute (comment "Tobacco smoking estimates are substituted"); in 2024, 162 of 167 values are flagged "This is a projection" (WHO `Comments` field in the archive).
- Counts: 7,315 country rows and 385 aggregate rows; 213 country codes; obesity 199, tobacco 167, alcohol 207 countries; tobacco years 2000, 2005, 2007, 2010, 2015, 2020, 2022-2024.
- Licence: quotes in README and `archive/PROVENANCE.md` against `archive/who-data-terms.txt` and the live terms page.

Recompute from the archived API responses (independent of build.mjs; run in the dataset root; needs `gzcat`/`gunzip -c`, Node 18+):

```sh
node --input-type=module -e '
import {readFileSync} from "node:fs"; import {gunzipSync} from "node:zlib";
const L=f=>JSON.parse(gunzipSync(readFileSync("archive/"+f)).toString()).value;
const ob=L("NCD_BMI_30A.json.gz").filter(r=>r.SpatialDimType==="COUNTRY"&&r.Dim1==="SEX_BTSX");
const y=(Y)=>Object.fromEntries(ob.filter(r=>r.TimeDim===Y).map(r=>[r.SpatialDim,r.NumericValue]));
const a=y(1990),b=y(2024),cs=Object.keys(b);
const gl=(f,Y,s)=>L(f).find(r=>r.SpatialDimType==="GLOBAL"&&r.TimeDim===Y&&(s?r.Dim1===s:true)).NumericValue;
const alc=L("SA_0000001688.json.gz").filter(r=>r.SpatialDimType==="GLOBAL").sort((p,q)=>q.NumericValue-p.NumericValue)[0];
console.log(JSON.stringify({n:cs.length, fell:cs.filter(c=>b[c]<a[c]).length, doubled:cs.filter(c=>b[c]>=2*a[c]).length,
 ge30_1990:Object.values(a).filter(v=>v>=30).length, ge30_2024:Object.values(b).filter(v=>v>=30).length,
 ge60:cs.filter(c=>b[c]>=60).map(c=>[c,b[c]]),
 women_gt_men:ob.length&&(()=>{const w=L("NCD_BMI_30A.json.gz").filter(r=>r.SpatialDimType==="COUNTRY"&&r.TimeDim===2024);const m={};for(const r of w){(m[r.SpatialDim]??={})[r.Dim1]=r.NumericValue}return Object.values(m).filter(v=>v.SEX_FMLE>v.SEX_MLE).length})(),
 world_ob:[gl("NCD_BMI_30A.json.gz",1990,"SEX_BTSX"),gl("NCD_BMI_30A.json.gz",2024,"SEX_BTSX"),gl("NCD_BMI_30A.json.gz",2024,"SEX_FMLE"),gl("NCD_BMI_30A.json.gz",2024,"SEX_MLE")],
 world_tob:[gl("M_Est_tob_curr_std.json.gz",2000,"SEX_BTSX"),gl("M_Est_tob_curr_std.json.gz",2024,"SEX_BTSX"),gl("M_Est_tob_curr_std.json.gz",2024,"SEX_MLE"),gl("M_Est_tob_curr_std.json.gz",2024,"SEX_FMLE")],
 alc_peak:[alc.TimeDim,alc.NumericValue], alc2000:gl("SA_0000001688.json.gz",2000), alc2024:gl("SA_0000001688.json.gz",2024)},null,1))'
```
