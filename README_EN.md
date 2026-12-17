# PRISMA Screening & Audit Workbench

Search the databases first, then bring their exported records into one project. Check duplicates, document exclusions, exchange independent full-text decisions and trace the numbers in your flow diagram. Free, local-first and no account required.

**First visit?** [Open the workspace](https://quzhiii.github.io/-PRISMA-/app/) → **Load public demo dataset** → check the rules in Step 2 → **Start Screening**. [Public demo guide and synthetic exercise](./docs/demo/README.md) · [Receive a review assignment](./docs/templates/dual-review-sop.md) · [Recover an older project](./docs/PRISMA_M1_MAINTENANCE.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/Version-V2.5%20Dual%20Review-brightgreen.svg)](https://quzhiii.github.io/-PRISMA-/)
[![Audit trail](https://img.shields.io/badge/Audit%20trail-events%20%2B%20decision%20ledger-0969da.svg)](./app/)
[![Local first](https://img.shields.io/badge/Local%20first-browser--based-2ea44f.svg)](https://quzhiii.github.io/-PRISMA-/)

English | [简体中文](./README.md)

[Live site](https://quzhiii.github.io/-PRISMA-/) · [Start or resume a project](https://quzhiii.github.io/-PRISMA-/start/) · [Dual-review guide](https://quzhiii.github.io/-PRISMA-/dual-review/) · [Resources](https://quzhiii.github.io/-PRISMA-/resources/) · [Start page source](./start/) · [Issues](https://github.com/quzhiii/-PRISMA-/issues)

> Independent-project notice: this is an independent open-source project. It is not affiliated with, authorized by, or endorsed by the PRISMA Statement. The PRISMA name describes the intended workflow context; researchers must still verify reporting requirements against official materials.

## December 17, 2026 | M1 maintenance update

- **Import and deduplication:** Preserve source text, line breaks and statistical symbols. Flag conflicting identifiers or metadata for review instead of silently merging records. An empty or failed import does not overwrite the current project.
- **Screening, dual review and appraisal:** Pending decisions are not counted as included. Changing a review decision invalidates its previous adjudication. Rule-based suggestions, human decisions and unassessed states are recorded separately.
- **Counts and exports:** Records, reports and studies are counted separately. Without a report-to-study mapping, the study count is left unknown. Each audit ZIP shares one snapshot timestamp and includes a checksum manifest.
- **Before upgrading:** Export a full project JSON backup and keep the original source files. [Full maintenance notes](./docs/PRISMA_M1_MAINTENANCE.md)

## Which file do you have?

| Goal | Next action |
|---|---|
| Start from a search | Search each database or register yourself. Keep the original files, exact queries, dates and hit counts. Choose **Create project and choose files**. Check imported counts, field mappings and failures by source. |
| Review full texts independently | Open your assigned `Collaboration Seed` in a separate browser profile. Return only your `Reviewer Decision Bundle` after recording your decisions. Neither file is a backup. |
| Resume or change devices | Back up the current project first. Choose **Show recovery options** → **Choose full-project JSON**. Snapshots and autosave depend on the site and browser profile and cannot replace a separate backup. |
| Share results | Check completion, counts and permissions. Share only the necessary figures or redacted tables. Never publish an archive containing the full project by default. |

Import formats include `CSV / TSV / RIS / ENW / BibTeX / RDF / TXT / NBIB`. Available fields depend on the database and export settings. The [Search Strategy Assistant](./docs/design/SEARCH_STRATEGY_ASSISTANT.md) is a design document, not a live search tool. The workbench does not sign into databases, retrieve full texts for you or run meta-analyses automatically.

## From screening to reporting

```text
Import records -> Conservative deduplication -> Screening rules -> Title/abstract screening -> Full-text review -> Quality assessment -> PRISMA and audit exports
```

1. **Reconcile the inputs.** Compare removed duplicates with the original exports. Do not subtract suspected duplicates. Check conflicting titles or years even when DOIs match. Missing years, truncated abstracts and import errors need follow-up, not silent exclusions.
2. **Identify the decision maker.** Rules and local suggestions remain advisory and humans make final decisions. Review titles and abstracts, then seek reports according to the protocol. A report not retrieved is not an exclusion after full-text assessment. Record reasons for exclusions. Report single review as such. Dual full-text review does not imply independent dual title/abstract screening.
3. **Check readiness.** Missing decisions, one reviewer only in dual mode, open disagreements and unchecked revisions mean work in progress. In dual mode verify both current decisions and any adjudication. An old resolution, an agreement score or an enabled export button cannot establish completion.
4. **Count reports and studies separately.** Two databases indexing the same paper yield two records for one report. The main and follow-up papers of one trial are two reports of one study only after linkage is verified. If linkage is incomplete, report the study count as unconfirmed, not the number of rows. [Counting examples](https://pmc.ncbi.nlm.nih.gov/articles/PMC9014944/)
5. **Verify appraisals.** Check suggested designs and document risk-of-bias judgements with supporting evidence. [GRADE](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-14) concerns a body of evidence for a specific outcome and comparison. Unassessed is neither high nor low. If not applicable, explain why. Evidence tables and GRADE templates do not replace these judgements.

## Dual-review boundary

In Step 4 the owner selects **Dual Review** and exports separate A and B Seeds from the same project. Each reviewer imports their own Seed in a separate browser profile or device, works independently and returns a decision bundle. The owner uses a merge import for both bundles in the **original project**, checks for missing decisions and refers disagreements to the resolver. Never use a full backup containing someone else's decisions as an assignment. See the [handoff, revision and error checklist](./docs/templates/dual-review-sop.md).

The workbench relies on browser-local state and file handoff. It does not provide accounts, online project lookup, or real-time sync. Full-project save/load remains a separate backup path. Switching roles on one page offers neither server-enforced isolation nor proof of independent review.

## Backups, exports and network access

- **For recovery:** Step 3 → **Project Session** → **Save Project**. Keep the full-project JSON, original source exports and separate older copies. Back up before changing devices or rules, merging decisions, rolling back or clearing site data. Test recovery on a copy first.
- **For exchange:** CSV, RIS and BibTeX carry only supported fields. They may omit identifiers, text, provenance, decisions and history. Audit manifests are not backups. Compare the diagram, counts, decisions and reasons from the same export.
- **For privacy:** Processing is browser-local by default. The page may load `js-yaml` from `cdnjs.cloudflare.com`. Record translation sends the title and abstract to Google Translate. Opening a report visits the supplied URL, DOI resolver or PubMed. Do not use external actions without permission. Recording AI provider settings does not enable live model calls.
- Use static HTTP rather than `file://` to avoid Worker and file limitations. Local-first does not guarantee full offline operation. Seeds, bundles, project files and audit materials may disclose abstracts, notes, filenames and reviewer identifiers. Check recipients and permissions before sharing.

## Main exports

| Files | What to check |
|---|---|
| `project_manifest.json`, `events.jsonl` | Project metadata, event timeline and provenance |
| `screening_decisions.csv`, `exclusion_reasons.csv` | Stage, source, reviewer and reason. Rule output is not a human decision. |
| `prisma_counts.json`, `audit_summary.md` | Stage totals, pending items and the units used for reports and studies |
| `dual_review_conflicts.csv`, `dual_review_agreement.json` | Paired judgements, disagreements and resolutions. Adjudication does not imply initial agreement. |
| `quality_appraisal.csv`, `evidence_table.csv`, `grade_summary.csv` | Appraisal records, extracted evidence and a GRADE summary for human verification |
| `DEFENSE_AUDIT_PACK.md` | Methods appendix / review evidence package with source warnings. Requires researcher verification; not a quality certificate. |

## Current public release line

| Release line | Route | Status |
|---|---|---|
| V2.5 dual-review closeout | `/app/` | Current public line with file handoff and conflict review. |
| V2.5.1 project history rollback | `/app/` | Current patch-line capability with local snapshots and rollback. |

HTML files under `literature-screening-v2.2/` are [compatibility routes](./legacy/). The [M1 maintenance and recovery notes](./docs/PRISMA_M1_MAINTENANCE.md) describe a candidate, not a deployment.

[PRISMA 2020 reporting guidance](https://www.prisma-statement.org/prisma-2020) · [PRISMA-S for searches](https://www.prisma-statement.org/prisma-search) · [Team templates](./docs/templates/README.md) · [Reproducibility benchmark guide](./docs/benchmarks/README.md)

## Technical layout

```text
index.html                          -> Current V2.5 homepage
start/index.html                    -> Demo, new-import, and project-recovery entry
app/index.html                      -> Canonical workspace
dual-review/index.html              -> Dual-review and file-handoff boundary
resources/index.html                -> Public resources hub
literature-screening-v2.2/app.js   -> Workflow, review, export, and state management
literature-screening-v2.2/audit-engine.js
                                    -> Audit models, serializers, and report builders
literature-screening-v2.2/reviewer-bundle-engine.js
                                    -> Reviewer Bundle protocol helpers
literature-screening-v2.2/project-package-engine.js
                                    -> Full-project package diagnostics and recovery contract
scripts/build-public-site.mjs       -> Explicit-allowlist static build
```

## Tests and build

```powershell
node --test tests\public\public-site-alignment.test.mjs
node tests\run-all-regressions.js
node scripts\build-public-site.mjs
```

Current full regression entry: `node tests\run-all-regressions.js`.

`dist/` is an ignored build artifact. Public deployment should upload that directory only, not the repository root.

## License

[MIT License](./LICENSE)
