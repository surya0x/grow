# PRD — Tryout TKA SMP

**Status:** Draft · **Release:** MVP · **Product language:** Bahasa Indonesia

## 1. Product goal

Help Grade 9 SMP/MTs students rehearse the TKA under timed conditions and identify what to study next. The core loop is **pick a subject → take a tryout → review mistakes → practice a weak area → try again**. The website is independent preparation material, not an official TKA service or score predictor.

**Primary user:** A Grade 9 student preparing on a phone or laptop, sometimes on an unstable connection. **Operational user:** A content author or reviewer who prepares and publishes question packages.

## 2. MVP scope

- **Only SMP/MTs Grade 9.** No grade or education-level picker. Subjects: **Matematika** and **Bahasa Indonesia**; no electives.
- **Tryout:** Separate subject sessions. Start with **30 questions in 75 minutes per subject**, matching the published SMP 2026 schedule. Store count, duration, and reference year in each published package; verify the current guidance before making any claim about a later exam cycle. Official survey sessions and exam-day scheduling are not simulated.
- **Latihan:** Untimed practice by subject and topic or competency, with immediate feedback after a student checks an answer. Use a separate practice pool so students can prepare without seeing tryout answers early.
- **Access:** Public landing shows general benefits and entry points only. No real questions, catalog, package statistics, keys, or results on the landing. Sign-in is required for tryouts and saved results. Free pilot; no pricing copied from the reference.
- **Out of scope:** SD/SMA, grades 7–8 as separate products, payments, parent and school dashboards, rankings, certificates, live proctoring, and fully offline exams.PRD.md:34-51,101-114

## 3. Student experience and acceptance criteria

| Feature | Requirement and acceptance criteria |
| --- | --- |
| Landing and catalog | Public landing introduces Tryout TKA SMP with sign-in and registration. Each published tryout is visible only after sign-in and shows subject, package name, question count, and duration. An unfinished attempt offers **Lanjutkan** instead of starting a second timer for the same package. |
| Start and navigation | Tell students the timer continues after leaving the page. Start it only when they confirm **Mulai Tryout**. Support previous/next, direct question jumps, and **Ragu-ragu**. The palette distinguishes empty, partially answered, and answered questions; the flag is independent of answer status and does not affect scoring. |
| Question formats | Support Pilihan Ganda (one selected option), PG Kompleks/MCMA (multiple selected options), and PG Kompleks Kategori (one category per statement). Labels are set per question, such as **Benar/Salah** or **Setuju/Tidak Setuju**. Do not hard-code five answer options. Support formulas, diagrams, tables, and shared reading passages; every linked question must let students reopen its passage without losing their answer. |
| Save and resume | Automatically save answers and flags. Show **Menyimpan**, **Tersimpan**, or a retry/reconnect state; never mark an unacknowledged change saved. Restore saved answers, flags, and the original deadline on reload or sign-in from another device. On temporary network loss, retain pending edits on the current device and retry before the deadline; warn that only answers received before the deadline can count. |
| Submit and expire | Before manual submission, show counts of fully answered, incomplete/empty, and flagged questions. Let students return or confirm submission. At the deadline, lock editing and finalize the latest server-accepted answers without requiring the student to be online or keep the tab open. Repeated submits or a submit/expiry race produce one immutable result. No tryout keys or explanations are accessible before finalization. |
| Score and review | Show **correct / total**, percentage, and counts for wrong and unanswered. A blank or only partly categorized answer is incomplete and earns zero; a nonempty MCMA selection is submitted as selected. Award one point for an exact match (all and only correct MCMA options; every category statement correct). No partial credit or penalty. Label this as a **practice score**, not official TKA scoring. Show each response, correct answer, explanation, and topic accuracy with its question count. Link to related practice where available; no competency diagnosis from topics that were not tested. |
| History and retakes | Show date, subject, package, and score for each completed attempt. A retake starts a new attempt and keeps prior results; label packages already reviewed so students can choose the other package for a fresh attempt. |
| Practice feedback | After **Periksa Jawaban**, show the outcome, key, and explanation before the next item. For category items, require a selection for every row before checking. Practice does not create a timed tryout result. |

The student dashboard shows only that student's attempts and completed results. A completed result can be downloaded as a private PDF with the practice score, answer counts, and scores by tested subtopic. An admin-only dashboard reports verified student count, package count, and attempt activity, including completion and expiry, without showing student emails or individual responses.

### Monthly assessment cycle and admin charts — planned

- Assign each student one **Tryout Awal** before instruction and one **Tryout Akhir** after the planned material is taught. Use different packages matched by subject, topic coverage, question count, time limit, and intended difficulty. A late enrollee starts a cycle before their first lesson rather than being forced into an end-of-month comparison after only a few days.
- Admin chooses the published package and the opening and closing date/time (**WIB**) separately for each phase of each cycle, including dates that cross calendar months. The cycle's reporting month is separate from these dates. Validate opening before closing and require the early-phase start window to close before the final-phase window opens. Changes to a published schedule apply only to starts that have not occurred; never change an active attempt's deadline or a finished result.
- The student dashboard shows the assigned schedule as **Belum dibuka**, **Terbuka**, or **Ditutup**. New starts are allowed from opening time up to but not including closing time, enforced server-side. Closing ends the window for new starts only; an existing attempt can still be resumed until its original exam timer expires.
- Allow one official attempt per phase; resuming an active attempt does not use another slot. Optional retakes do not replace official results or enter progress charts. The student dashboard and private PDF show both scores, score change in percentage points, and correct/total per comparable topic. Missing results are shown as **Belum lengkap**, not zero.
- **Admin dashboard:** Filter by cycle month and subject. Show two side-by-side bars for mean baseline and final scores on the same 0–100 scale, and grouped horizontal bars by tested topic. Use sky blue for **Awal** and navy for **Akhir**, with direct labels, values, and a text table for accessibility.
- Both bars in each comparison use the same students: include only official attempts that have finished with at least one fully answered question in both phases. Display the paired student count and show baseline-only, final-only, and neither counts separately. For topic comparisons require matched topic coverage and show question counts; show **Belum ada pasangan hasil** rather than plotting zeros if no eligible pairs exist. No student names, emails, or individual responses in aggregate charts.

### Hasil Tryout — screenshot UI reference

Use the supplied screenshot as the visual reference for the results screen only. Use the Grow Learning Center brand, navy and sky blue, and Plus Jakarta Sans across the app. On the result screen, keep the light canvas and centered white cards with rounded corners, **Kembali ke Dasbor**, and a dominant score.

1. **Score summary.** Show **SMP/MTs Kelas 9 · [Mata Pelajaran]**, the package name, and a large dark-navy practice score such as **87**, labeled **Skor latihan / 100**. Round `100 × correct / total` to the nearest whole number for this display; show the exact correct/total count alongside it. On desktop, place **Benar**, **Salah**, and **Kosong** counts to the right of the score. Count incomplete category responses under **Kosong** and explain that label in the legend.
2. **Question map.** Below the score, show one numbered circle per question in exam order. Use green for correct, red for wrong, and neutral gray for blank or incomplete. Add a text legend and non-color status cues; each button's accessible name includes its number and status (e.g., **Soal 6, Salah**). Selecting a number opens that question's response, key, and explanation. Show question count, elapsed time, and a brief scoring note beneath the map.
3. **Breakdown cards.** On desktop, put **Per bentuk soal** on the left and **Topik yang perlu diulang** on the right. The left card shows a horizontal accuracy bar and a visible `correct / total` count for each question format. The right card shows only tested topics or reading competencies with at least one non-correct response, ordered by lowest accuracy first, with counts and a related practice link where available. If all answers are correct, show a short empty state rather than an empty list.
4. **Mobile layout.** At 360 px, keep the order score → counts → question map → format breakdown → weak topics. Let circles wrap, stack the breakdown cards, and keep the numbered buttons keyboard accessible with visible focus.

## 4. Question bank and curriculum mapping

### Matematika

Use the supplied **Siaga TKA Erlangga** mapping PDF as a blueprint for content tagging and coverage review, not as a question bank or a requirement to reproduce its books. Each math question has one primary element and sub-element plus a competency tag for understanding, application, or reasoning. Use the primary element for score breakdowns so each question counts once.

| Element | Sub-elements in the supplied mapping | Example question numbers visible in the PDF |
| --- | --- | --- |
| Bilangan | Bilangan real: number properties and operations, estimation, prime factorization, ratios and proportions | 1, 2, 13, 14, 19 |
| Aljabar | Persamaan dan pertidaksamaan linear; bentuk aljabar; fungsi; barisan dan deret | 3, 6, 7, 11 |
| Geometri dan Pengukuran | Objek geometri; transformasi geometri; pengukuran | 12, 17, 20 |
| Data dan Peluang | Data and descriptive statistics; single-event probability and relative frequency | 27, 29, 30 |

These are sample mappings, not quotas or a complete 30-question allocation. A blank example-number cell does not exclude a subtopic. Authors set package distributions against the official framework and record coverage by element, competency, and format before publishing.

For [Matematika Paket 01](soal/tryout-matematika-smp-01.md), preserve the question-number mapping from the Erlangga PDF. Fill unlisted slots using the topic sequence in its corresponding Paket 1 exam. If the two references disagree (e.g. question 3), follow the mapping PDF. Preserve package order in the exam palette and results review.

### Bahasa Indonesia

Use the official reading framework: **Pemahaman Tekstual**, **Pemahaman Inferensial**, and **Evaluasi dan Apresiasi**. Cover informational and fictional texts, including shared stimuli across question groups. Tag each question with one primary competency and its subcompetency. Do not reuse the math blueprint for this subject.

### Publishing requirements

- Launch with **two 30-question tryout packages per subject**, with no duplicate items between packages, plus **at least 10 separate practice questions per subject**. Each tryout covers every top-level area for its subject and includes all three response formats. Across each subject's practice pool, cover every top-level area so each result breakdown has a destination.
- Authors can create and edit drafts, attach accessible stimuli, preview the student view, and assign subject, primary topic or competency, question format, key, explanation, and source/rights status. A reviewer approves before publication; students cannot see drafts.
- Block publication if any item lacks required tags, a valid key, a referenced stimulus, an explanation, or cleared content rights; also block packages with the wrong question count or missing required coverage. Use original or appropriately licensed content; do not reproduce Erlangga questions, figures, or passages without permission.
- Published attempts retain the version they started with, including the scoring key. Corrections publish a new version. Retiring a package prevents new starts without removing active attempts or past results.

### Selecting questions for a monthly cycle — planned

1. A tutor assembles fixed packages from the question bank. Each numbered slot follows the agreed mapping for the subject. For an Awal/Akhir pair, use original, different items while matching the subtopic, cognitive demand, response format, and intended difficulty at each slot. Preserve shared stimuli and their linked questions as a group. Reviewers inspect the two blueprints side by side before approval.
2. When creating a schedule, the admin selects one approved package for **Awal** and one for **Akhir**. Show a preview of topic counts, formats, and duration. Reject pairs from different subjects, mismatched blueprints, or pairs that share a question. The tutor reviews difficulty; the system does not infer equivalence from tags alone.
3. All students assigned to a phase receive its selected package in the same mapped order, with no random selection or shuffle. Lock the package pair for that cycle once the first official attempt starts. Build a new package version or cycle for changes rather than mixing different exams in the same comparison.

## 5. Quality and privacy

- Responsive exam and review at 360 px wide and on desktop; no page-level horizontal scrolling. Passage and diagram controls must remain usable without losing the question context. Support keyboard navigation, visible focus, descriptive labels for images and answer controls, and status indicators that do not rely on color alone.

- One monolith: Next.js App Router with Supabase Auth and PostgreSQL. Disable direct signup in Supabase; server-side invitations are rate-limited in the database by a hashed normalized email and a trusted IP bucket. Admin access is assigned server-side. The Supabase service key stays server-only.
- Use server-authoritative exam time and per-account access controls. Students see only their own attempts; author and reviewer permissions are restricted. Do not include unpublished items, keys, or explanations in student-facing pre-submit data.
- Most students are minors. Collect only data needed for account access and saved progress; do not require school name, phone number, or government ID. Provide a Bahasa Indonesia privacy notice and an account deletion path. Confirm age/consent, retention, and deletion requirements before opening beyond a private pilot. Analytics must not carry raw responses, student names, or credentials.

## 6. Pilot measures and launch gates

Proposed pilot targets, not observed baselines:

| Metric | Target |
| --- | --- |
| Tryout completion | ≥70% of attempts started in the pilot are finalized with at least one fully answered item; report manual submissions and expiries separately. |
| Review adoption | ≥60% of students with a completed attempt open its question review within 24 hours. |
| Result-to-practice | ≥25% of students who open a review start related practice from that result within seven days. |

Track attempt start, finalization reason, review open, and result-to-practice start without raw answers. Count unique attempt IDs for attempt metrics and unique student IDs for student metrics. Exclude staff/test accounts and wait for each measurement window to close before reporting.

**Release gate:** Content reviewer approves all four packages and the practice pools; product QA completes both subjects through result review on a phone and laptop, verifies the screenshot-based results layout at desktop and 360 px, opens reviews from correct, wrong, and blank question buttons, and checks all three scoring formats, shared passages, reconnect and resume, deadline while offline, duplicate submission, retired packages, and cross-account result isolation. The final published student copy names the exam reference year and does not claim official affiliation.

## 7. References

- [TKA Cerdas](https://tka-cerdas.vercel.app/) — public product reference for sample questions, practice vs. timed simulation, the question palette, and review. Branding, pricing, and multi-level scope are not requirements.
- [BBPMP Jawa Timur — TKA SD and SMP 2026 session schedule](https://bbpmpjatim.kemendikdasmen.go.id/main/ini-jadwal-lengkap-tka-sd-dan-smp-2026-dan-sesinya/) — two subjects, 30 questions and 75 minutes per subject.
- [Pusmendik — SMP/MTs assessment framework](https://pusmendik.kemendikdasmen.go.id/tka/kerangka/smp/) — official content and competency reference.
- `TO 2 PEMETAAN SIAGA ERLANGGA.pdf` — supplied Matematika mapping reference, pages 1–3.
- Supplied TKA Cerdas results screenshot — visual reference for the score summary, numbered question map, and breakdown cards.
