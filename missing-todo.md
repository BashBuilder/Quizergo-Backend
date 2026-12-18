# WAEC Dataset Remaining Missing Questions TODO

Last updated: `2026-12-15`  
Current validated dataset in `fetched_data/`: **11,600 authentic WAEC questions** across 11 subjects (`0` schema errors, `0` missing solutions, `601` original diagrams).

---

## 0. Completed 2026 Papers
- [x] **Mathematics 2026** (`50/50` Objective, `13/13` Theory = **63 questions**, 8 diagrams) — merged in `fetched_data/math.json` (`1,044` total)
- [x] **Biology 2026** (`50/50` Objective, `5/5` Theory, `3/3` Practical = **58 questions**, 7 diagrams) — merged in `fetched_data/biology.json` (`999` total). *(Minor follow-up: check diagram URLs for 2026 Biology OBJ Q47 & Q48 which had empty lazy-load `src`.)*
- [x] **Chemistry 2026** (`50/50` Objective, `5/5` Theory, `3/3` Practical = **58 questions**) — merged in `fetched_data/chemistry.json` (`954` total)

---

## 1. Missing 2026 Papers (8 Remaining Subjects)
*Note: `studentfirst.ng` enforces a ~60-question/day free view limit per account (~1 subject per account per day).*

- [ ] `fetched_data/physics.json` — **2026**: OBJ `0/50`, Theory `0/12`, Practical `0/3` *(next up)*
- [ ] `fetched_data/accounting.json` — **2026**: OBJ `0/50`, Theory `0/9`
- [ ] `fetched_data/commerce.json` — **2026**: OBJ `0/50`, Theory `0/8`
- [ ] `fetched_data/crs.json` — **2026**: OBJ `0/50`, Theory `0/9`
- [ ] `fetched_data/economics.json` — **2026**: OBJ `0/50`, Theory `0/8`
- [ ] `fetched_data/english.json` — **2026**: OBJ `0/80+`, Theory `0/7`
- [ ] `fetched_data/government.json` — **2026**: OBJ `0/50`, Theory `0/10`
- [ ] `fetched_data/literature.json` — **2026**: OBJ `0/50`, Theory `0/12`

---

## 2. Missing 2025 Papers (4 Subjects)
- [ ] `fetched_data/accounting.json` — **2025**: OBJ `0/50`, Theory `0/9`
- [ ] `fetched_data/biology.json` — **2025**: Theory `0/5`, Practical `0/3`
- [ ] `fetched_data/chemistry.json` — **2025**: Theory `0/5`, Practical `0/3`
- [ ] `fetched_data/physics.json` — **2025**: Theory `4/12` (missing 8)

---

## 3. Partial Theory & Practical Gaps (2010–2024)
- [ ] `fetched_data/accounting.json` — `2023` Theory (`8/9`), `2021` Theory (`4/9`), `2020` Theory (`8/9`), `2016` Theory (`8/9`)
- [ ] `fetched_data/biology.json` — `2018` Practical (`1/3`, missing 2)
- [ ] `fetched_data/commerce.json` — `2022` Theory (`7/8`)
- [ ] `fetched_data/crs.json` — `2021` Theory (`7/9`)
- [ ] `fetched_data/english.json` — `2021` Theory (`5/7`)
- [ ] `fetched_data/literature.json` — `2025` Theory (`8/12`), `2024` Theory (`8/12`), `2020` Theory (`10/12`)
- [ ] `fetched_data/math.json` — `2025` Theory (`12/13`), `2020` Theory (`12/13`), `2010` Theory (`12/13`)
- [ ] `fetched_data/physics.json` — `2021` Theory (`11/12`)

---

## 4. Minor Objective Shortfalls (2010–2024, Source Gaps on `myschool.ng`)
- [ ] `fetched_data/accounting.json` — `2024`(49/50), `2020`(40/50), `2019`(45/50), `2014`(45/50), `2013`(46/50), `2012`(47/50), `2011`(47/50), `2010`(44/50)
- [ ] `fetched_data/biology.json` — `2022`(46/50), `2018`(49/50), `2017`(49/50), `2016`(47/50), `2015`(45/50), `2014`(44/50)
- [ ] `fetched_data/chemistry.json` — `2020`(49/50), `2014`(45/50), `2013`(47/50), `2012`(44/50), `2011`(46/50), `2010`(38/50)
- [ ] `fetched_data/commerce.json` — `2024`(48/50), `2023`(48/50), `2021`(48/50), `2020`(49/50), `2018`(49/50), `2017`(49/50), `2014`(48/50), `2013`(48/50), `2011`(46/50)
- [ ] `fetched_data/crs.json` — `2024`(48/50), `2018`(49/50), `2016`(49/50), `2015`(49/50), `2013`(48/50)
- [ ] `fetched_data/economics.json` — `2020`(49/50), `2018`(49/50), `2017`(47/50), `2016`(49/50), `2015`(48/50), `2014`(47/50), `2013`(46/50), `2012`(49/50), `2011`(44/50), `2010`(48/50)
- [ ] `fetched_data/english.json` — `2016`(69/80), `2015`(76/80), `2010`(75/80)
- [ ] `fetched_data/government.json` — `2024`(49/50), `2016`(49/50), `2015`(48/50), `2014`(49/50), `2013`(49/50), `2012`(48/50), `2011`(49/50), `2010`(47/50)
- [ ] `fetched_data/literature.json` — `2025`(47/50), `2024`(47/50), `2023`(46/50), `2022`(49/50), `2021`(48/50), `2020`(48/50), `2019`(49/50), `2017`(49/50), `2016`(43/50), `2015`(48/50), `2014`(49/50), `2013`(44/50), `2012`(48/50), `2011`(44/50), `2010`(45/50)
- [ ] `fetched_data/math.json` — `2023`(49/50), `2022`(47/50), `2021`(49/50), `2020`(49/50), `2017`(49/50), `2016`(49/50), `2015`(45/50), `2014`(49/50), `2013`(48/50), `2012`(48/50), `2011`(45/50), `2010`(49/50)
- [ ] `fetched_data/physics.json` — `2023`(49/50), `2019`(49/50), `2016`(46/50), `2015`(49/50), `2014`(48/50), `2013`(46/50), `2012`(47/50), `2011`(49/50)

---

## 5. Pending Database Import
- [ ] Import all 11 validated WAEC subject files into PostgreSQL when ready:
  ```bash
  pnpm import:questions fetched_data/accounting.json accounting
  pnpm import:questions fetched_data/biology.json biology
  pnpm import:questions fetched_data/chemistry.json chemistry
  pnpm import:questions fetched_data/commerce.json commerce
  pnpm import:questions fetched_data/crs.json crs
  pnpm import:questions fetched_data/economics.json economics
  pnpm import:questions fetched_data/english.json english
  pnpm import:questions fetched_data/government.json government
  pnpm import:questions fetched_data/literature.json literature
  pnpm import:questions fetched_data/math.json mathematics
  pnpm import:questions fetched_data/physics.json physics
  ```
