In 2024, about 16% of the world's adults were obese, up from about 7% in 1990; about 20% used tobacco, down from about 33% in 2000. This dataset puts WHO's estimates of obesity, tobacco use and alcohol consumption side by side for about 200 countries, 1990 to 2024.

## What stands out

- **Obesity is higher than in 1990 in every country.** Of 199 countries with data, none had a lower adult obesity rate in 2024 than in 1990, and in 140 the rate at least doubled. The world rate went from 6.7% to 16.2%. In 18 countries it has come down from an earlier peak: in Spain from 21% in 2008 to 15%, in Russia from 20% in 2012 to 18%, in France from 13% in 2010 to 11%.
- **Obesity is highest on Pacific islands.** In eight of them (American Samoa, Tonga, the Cook Islands, Naoero, Tokelau, Niue, Tuvalu and Samoa) more than 60% of adults are obese, against 41% in the United States and 9% in China. Countries above 30% went from 13 in 1990 to 66 in 2024.
- **Women are obese more often than men** (18.4% against 13.8% worldwide in 2024, and in 159 of 199 countries).
- **Tobacco use is falling.** The world rate went from 33.1% in 2000 to 19.5% in 2024. Men: 32.5%. Women: 6.6%.
- **Alcohol peaked in 2013.** The world average was 4.7 litres of pure alcohol per adult in 2000, 5.9 in 2013 and 4.9 in 2023.

## Data

- `data/risk-factors-by-country.csv`: one row per country and year, 1990-2024 (7,315 rows, 213 countries and territories). Columns: `iso3`, `country`, `who_region`, `year`, then `obesity_pct_both|men|women`, `tobacco_pct_both|men|women`, `tobacco_measure`, `tobacco_projected` and `alcohol_litres_per_capita`. Blank means WHO publishes no value: obesity covers 199 countries, tobacco 167 (only in 2000, 2005, 2007, 2010, 2015, 2020 and 2022-2024), alcohol 207 (from 2000).
- `data/risk-factors-aggregates.csv`: the same columns for the world, the six WHO regions and four World Bank income groups (385 rows). Income groups have obesity only.

Definitions (WHO): obesity is the share of adults 18 and over with a body mass index of 30 or more, age-standardised. Tobacco use is the share of adults currently using any tobacco product, smoked or smokeless, age-standardised. Alcohol is recorded plus unrecorded consumption per person aged 15 and over, in litres of pure alcohol, as a three-year average. Values are WHO's, unrounded and unchanged. `tobacco_measure` and `tobacco_projected` come from WHO's own comment on each tobacco value (see Caveats).

## Caveats

- **These are WHO estimates, not counts.** WHO publishes uncertainty intervals through its API; they are archived in `archive/` but not in the CSVs.
- **For 63 of the 167 countries with tobacco data, the tobacco figure is smoking, not tobacco use.** WHO's comment on these values reads "Tobacco use estimates are not available. Tobacco smoking estimates are substituted for missing tobacco use estimates." `tobacco_measure` marks them. The world and region rows are WHO's own.
- **Most recent tobacco values are projections.** In 2024, 162 of the 167 values carry WHO's note that the country's latest national survey was earlier and the value "is a projection" (`tobacco_projected`). Tobacco is also published only for some years and is missing for 46 countries, so read 2022-2024 as the trend continued, not as new surveys.
- **Names are WHO's** (Naoero is Nauru; the United States of America).
- **The 2024 alcohol figures repeat 2023.** For the world and all 207 countries, WHO's value for 2024 is the same as for 2023 (and 2001 the same as 2000), so they show no change either way.
- **The series stop at 2024.** Later years are not included.
- **Not a measure of weight-loss drug use.** The data show how many adults are above BMI 30, not who is treated for it.

## Source and licence

World Health Organization, Global Health Observatory (GHO), via the GHO OData API, retrieved 2026-12-04: indicators `NCD_BMI_30A`, `M_Est_tob_curr_std` and `SA_0000001688`. See `archive/PROVENANCE.md`.

Terms: WHO's [Data Policy, Terms and conditions](https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) for datasets. They allow use of the data "for public health purposes", require attribution, allow only minimal alteration of tables and figures, and do not allow sale, transfer to third parties outside that use, use "in conjunction with the promotion of a commercial enterprise", or implying WHO endorsement. The full text is in `archive/who-data-terms.txt`. WHO's separate open-access page applies CC BY-NC-SA 3.0 IGO to WHO publications. This is not an open licence: check the terms before reuse, and ask WHO for permission for uses they do not cover. This is DataHub's reshaping of WHO data, not a WHO product, and WHO does not endorse it.

Please cite: WHO, Global Health Observatory: obesity among adults (NCD_BMI_30A), current tobacco use (M_Est_tob_curr_std) and total alcohol per capita (SA_0000001688), accessed 4 December 2026, with thanks to the countries that provided the underlying data.

## Upkeep

This dataset is updated annually; WHO updates these series periodically (the check is monthly, the expected change about annual). A GitHub Actions job fetches the GHO data on the 12th of each month. If it changed, the job commits the rebuilt data to the main branch and opens an issue asking for the dated figures above to be updated and checked. The job fails, and publishes nothing, if the download is broken, truncated or changes shape. The view titles and descriptions in `datapackage.json` are hand-written, so update them on each refresh.
