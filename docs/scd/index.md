---
title: 02 · SCD
---

Dimensions change over time — a customer moves, a product is renamed.
SCDs define *how much history* your warehouse keeps when that happens.

:::warning 🚧 Module in progress
Lessons are outlined; content lands as videos are recorded.
:::

## Masterclass & Deep Dive

🚀 **Start here:** **[SCD Masterclass · All Types (0–7)](/docs/scd/scd-masterclass)** — A comprehensive architectural guide and practical reference covering every SCD type (0, 1, 2, 3, 4, 5, 6, and 7) with industry scenarios, Delta Lake schemas, PySpark implementations, and decision trees.

## Lessons

| # | Lesson | What it covers |
|---|--------|----------------|
| ★ | [SCD Masterclass](/docs/scd/scd-masterclass) | Complete architectural guide to all SCD Types (0 through 7) |
| 1 | [Type 0 — Fixed](/docs/scd/scd-type-0) | Attributes that never change |
| 2 | [Type 1 — Overwrite](/docs/scd/scd-type-1) | Latest value wins, no history |
| 3 | [Type 2 — Full History](/docs/scd/scd-type-2) | One row per change — the workhorse |
| 4 | [Type 3 — Previous Value](/docs/scd/scd-type-3) | One step back in extra columns |
| 5 | [Early-Arriving Facts](/docs/scd/early-arriving-facts) | Facts before dimensions & inferred members |

## Prerequisites

- [Module 01 — Data Loading Types](/docs/data-loading),
  especially [MERGE & SCD](/docs/data-loading/merge-scd)
