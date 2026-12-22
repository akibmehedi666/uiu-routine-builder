# Spring 2027 Pre-Advising Extraction & Verification Audit

## Sources Inspected
- **Course Offerings & Prerequisites (BSCSE)**: `BSCSE-Course-Offering-Spring-27_Searchable.pdf` (5 pages, vector text + tables; visually verified across all 5 pages).
- **Authoritative Revised Exam Template (BSCSE & BSDS)**: `IMG_20261215_0001_compressed-1.pdf` (2 scanned image pages, 0-character text layer; visually verified across both pages).

## Summary Counts
- BSCSE Offering raw rows (incl. 8 placeholder rows `GED OPT1..3`, `CSE ****`): **85**
- Placeholder rows preserved separately (`placeholderSlots`): **8**
- Deduplicated BSCSE Offering courses: **73** (4 duplicate course-major appearances merged: CSE 4889 (Elective - AI and Data Science), CSE 4813 (Elective - AI and Data Science), CSE 4815 (Elective - AI and Data Science), CSE 4817 (Elective - Business System Engineering))
- Exam Template entries (course-level): **84** (57 BSCSE, 45 BSDS, 14 marked `(Only Final Exam)`)
- BSCSE courses on Exam Template absent from BSCSE Offering PDF: **3** (`CSE 4523, BDS 1201, CSE 4399`)
- BSDS-only courses on Exam Template (no offering/prerequisite source available): **27**
- Offering Day/Slot vs Template Day/Slot disagreements across matched courses: **0**

## Verified Source Discrepancies & Anomalies (Flagged, Not Silently Altered)

### 1. Final-Only Courses Omitted in BSCSE Offering PDF
The Revised Exam Template explicitly marks **10** BSCSE offering courses as `(Only Final Exam)`, whereas `BSCSE-Course-Offering-Spring-27_Searchable.pdf` prints their Day and Slot without a Final-only indicator:
- `CSE 4531`
- `EEE 4261`
- `GED 1005`
- `TEC 2499`
- `CSE 4125`
- `CSE 4587`
- `CSE 4451`
- `CSE 4181`
- `CSE 4495`
- `CSE 4811`

Plus 4 BSDS courses marked `(Only Final Exam)` on the template: `DS 4123`, `DS 4213`, `DS 3120`, `DS 4115`.
**Resolution**: The Revised Exam Template is authoritative; these courses are flagged `examApplicability: "final-only"` and excluded from Mid Exam clash detection.

### 2. Suspicious Self-Prerequisite in BSCSE Offering PDF
- `CSE 4327` (`VLSI Design`) lists `CSE 4327` as its own prerequisite in `BSCSE-Course-Offering-Spring-27_Searchable.pdf`.
**Resolution**: Preserved faithfully in `prerequisiteRaw` and flagged with `self-prerequisite-in-pdf` for UI warning instead of silently editing the curriculum.

### 3. Co-listed Trimester Prerequisite (`CSE 4531`)
- `CSE 4531` (*Computer Security*) is placed in **Trimester 10** while listing `CSE 4509` (*Operating Systems*, also in **Trimester 10**) and `CSE 3711` as prerequisites.

### 4. Alternative-Trimester Note vs Exam Template Presence
- `CSE 4813` carries the Offering PDF note *"It will be offered in Alternative Trimester"*, yet appears on the Revised Exam Template.
- `CSE 4949` carries the Offering PDF note *"It will be offered in Alternative Trimester"*, yet appears on the Revised Exam Template.
**Resolution**: Flagged with `alternativeTrimester: true` and `alternative-trimester-present-on-exam-template` warning in the UI.

### 5. Exam Template BSCSE Courses Missing from BSCSE Offering PDF
- `BDS 1201` (alias `BDS 1202` for BSCSE; Day 6 T1)
- `CSE 4523` (paired with `DS 4523`; Day 4 T3)
- `CSE 4399` (Day 7 T2)
**Resolution**: Included as `Template Only` entries with `credits: null` and `prerequisiteCoverage: "unavailable"` so exam clashes can still be checked without inventing credits or prerequisites.

### 6. BSDS Coverage Boundary
- The Revised Exam Template includes both `BSCSE` and `BSDS` courses (including shared slots such as `CSE 4509 (BSCSE) / CSE 4511 (BSDS)` and `CSE 4889 (BSCSE) / DS 4889 (BSDS)`), whereas `BSCSE-Course-Offering-Spring-27_Searchable.pdf` covers **BSCSE only**.
**Resolution**: BSDS-only courses are included for exam schedule visibility with `prerequisiteCoverage: "unavailable"` and an explicit notice that BSDS prerequisites/offerings are incomplete.

### 7. Title Truncations & Embedded OCR Text-Layer Defects
- Embedded text layer reads "Trimester 16" on page 3 (visually verified as "Trimester 10").
- Embedded text layer reads "CSE 4331" in CSE 4121 prerequisite cell (visually verified as "CSE 4531").
- Visually verified short/omitted lab titles in Offering PDF (`CSE 1112`, `CSE 2216`, `CSE 2218`, `CSE 2118`, `CSE 4326`, `MATH 2201`, `SOC 2101`, `IPE 3401`, `CSE 4495`) are kept faithful to the Offering PDF with discrepancy flags; `GED 1005` printed simply as `"Engineering"` in the Offering PDF and was corrected to `"AI Literacy and Prompt Engineering"`.

### 8. Exam Timing Note
- Friday exams adjust `T1` (`8:30 AM - 10:30 AM`) and `T2` (`11:00 AM - 1:00 PM`), leaving `T3` unchanged (`2:30 PM - 4:30 PM`). Actual calendar dates/weekdays are intentionally not assigned until the official Spring 2027 dated notice is published.

### 9. Historical Supplement (Not Officially in Spring 2027 Offering PDF)
- `CSE 4891` (*Data Mining*, 3 credits, Elective for `AI and Data Science` & `Business System Engineering`) is included from Fall 2026 offering records (pages 4-5) with historical major-specific prerequisites (`CSE 4889` for AI and Data Science; `CSE 3811` for Business System Engineering) and Fall 2026 exam slot (`Day 7`, `T1`). It is labeled `Not officially offered yet — based on Fall 2026 data` (`examScheduleConfirmed: false`), and any resulting exam overlaps are shown strictly as potential clashes.
