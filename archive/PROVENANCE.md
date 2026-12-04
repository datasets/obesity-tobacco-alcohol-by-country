# Provenance

Retrieved 2026-12-04 by `scripts/fetch.mjs`. No key or login is needed. Every request sends `User-Agent: datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`; no personal details. Terms were read before any download (see Licence).

## What was fetched

All from WHO's own Global Health Observatory (GHO) OData API, https://ghoapi.azureedge.net/api (the producer, no republisher; Our World in Data was only the map of demand). Indicator codes were found with `/api/Indicator` (name search for obesity, tobacco, alcohol, physicians, UHC). Each data request asks for `TimeDim` 1990 to 2024 and the columns `IndicatorCode, SpatialDimType, SpatialDim, ParentLocationCode, TimeDim, Dim1, NumericValue, Low, High, Date`, and is stored gzipped as `{"value": [...]}`.

| File here | Source | Notes |
|---|---|---|
| `NCD_BMI_30A.json.gz` | /api/NCD_BMI_30A | Obesity among adults, BMI >= 30 kg/m2 (age-standardized estimate) (%). By sex (SEX_BTSX, SEX_MLE, SEX_FMLE), age group 18+. 20,895 country rows (22,050 rows with WHO regions, income groups and global) |
| `M_Est_tob_curr_std.json.gz` | /api/M_Est_tob_curr_std | Estimate of current tobacco use prevalence (%) (age-standardized). By sex. Years 2000, 2005, 2007, 2010, 2015, 2020, 2022-2024 in the window; The request is cut at 2024. 4,509 country rows (4,698 with aggregates); WHO's `Comments` on each country value say whether tobacco smoking was substituted for missing tobacco use (63 countries) and whether the value is a projection from an older survey |
| `SA_0000001688.json.gz` | /api/SA_0000001688 | Alcohol, total (recorded + unrecorded) per capita (15+) consumption in litres of pure alcohol (SDG 3.5.2), three-year average. Both sexes only |
| `dimension-COUNTRY.json.gz`, `dimension-REGION.json.gz`, `dimension-WORLDBANKINCOMEGROUP.json.gz` | /api/DIMENSION/<name>/DimensionValues | Names and WHO region of each code |
| `indicators.json.gz` | /api/Indicator (filtered to the three codes) | Indicator names |
| `who-data-terms-and-conditions.html`, `who-copyright-licensing.html` | who.int pages | The terms, for provenance. Checked for embedded keys or tokens: none found, nothing redacted |
| `who-data-terms.txt` | extracted from the terms page | The full terms text, whitespace normalised |

`sources.json` records each URL, size, sha256 and retrieval date. `fetch.mjs` treats all JSON files as required and stops, writing nothing, on an HTTP error or too few rows; the two who.int pages may fail (the archived copy is then kept).

## Choices

- **Indicators.** Obesity `NCD_BMI_30A` (age-standardised, by sex); tobacco use `M_Est_tob_curr_std` (current use of any tobacco, age-standardised, by sex; chosen over smoking-only `M_Est_smk_curr_std` to match the brief's "tobacco use"); alcohol `SA_0000001688` (the current SDG 3.5.2 series: the older `SA_0000001400` and `SA_0000001688_ARCHIVED` series are archived by WHO).
- **Left out.** Physicians per 10,000 (`HWF_0001`) and the UHC service coverage index (`UHC_INDEX_REPORTED`) were fetched in a trial and dropped: they measure health systems, not risk factors, and physicians are patchy (141 countries in 2017, 72 in 2024).
- **Years.** 1990 to 2024. Every request is cut at 2024, so every indicator ends in 2024 (tobacco years in the window: 2000, 2005, 2007, 2010, 2015, 2020, 2022-2024).
- **Values.** WHO's `NumericValue`, unchanged: not rounded, filled, smoothed or computed. Uncertainty bounds (`Low`, `High`) and WHO's `Comments` are in the archive. Two columns are derived from WHO's comment on each tobacco value, not computed from numbers: `tobacco_measure` ("tobacco use", or "smoking (substituted by WHO)" when the comment says smoking estimates are substituted) and `tobacco_projected` (true when the comment says "This is a projection"); the build stops if the three sex rows of a country-year disagree.
- **Name.** `obesity-tobacco-alcohol-by-country`, from the three measures a reader would search for, instead of `who-risk-factors`, which names the publisher and a vague category.

## What the build does

`scripts/build.mjs` reads the archive and writes `data/risk-factors-by-country.csv` (rows for countries and territories, one per country and year) and `data/risk-factors-aggregates.csv` (world, the six WHO regions, four World Bank income groups). UN sub-regions and WHO sub-regions are skipped.

Checks (the build stops if any fails): indicator code and sex dimension as expected; years within 1990-2024; every value numeric and in range (percentages 0-100, alcohol 0-30 litres); no duplicate country-year-measure; every country code in the COUNTRY dimension; obesity and tobacco always come as a full both/men/women set; at least 190 countries have obesity and alcohol in 2024 and 150 have tobacco; a world row for 2024; the latest year for each indicator is not before 2024. On 2026-12-04 all checks passed.

## Licence

Quoted from https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions (full text in `who-data-terms.txt`):

> WHO grants to you the royalty-free, worldwide, non-exclusive right to use, reproduce, extract, download, copy, distribute, display or include the Datasets and data contained therein in other products for public health purposes.

> By using the Datasets, you agree to appropriately acknowledge and provide attribution to WHO and the country or countries having provided the underlying data (as indicated in the Datasets) in the following format: WHO, title of dataset, year, date of access, acknowledgement of the country or countries having provided the underlying data.

> As part of the Licensed Use, you may minimally alter or adapt figures and tables in the Datasets to match the style of your publication. Any other alteration or modification of the Datasets (including abbreviations, additions, or deletions) may be made only with the prior written authorization of WHO.

> You will not sell or otherwise transfer the Datasets and/or data contained therein to any third party, except within the Licensed Use. [...] Datasets shall not be used for or in conjunction with the promotion of a commercial enterprise and/or its product(s) or service(s), and/or in any way that suggests that WHO endorses any specific company, products or services.

These are not open-licence terms (the DataPressr checker's allowlist flags them: datapressr-w6u.4). WHO's copyright page (`who-copyright-licensing.html`) applies CC BY-NC-SA 3.0 IGO to WHO publications; whether GHO datasets also fall under it is not stated on the pages read, and Our World in Data cites that licence for the same series. This dataset records the stricter dataset terms. The build selects, labels and reshapes and does not change any value. Rufus decided on 4 Dec 2026 that semi-closed sources are fine to publish on what their terms allow.

## Upkeep

Living, annual. `.github/workflows/update.yml` re-fetches on the 12th of each month and rebuilds; changed data goes to a branch `refresh/<date>` with an issue, because the README and views quote dated figures.
