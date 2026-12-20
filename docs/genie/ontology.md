---
title: Ontology
sidebar_label: Ontology
---

The ontology is the business model Genie reads before it writes SQL:
which entities exist, how they relate, and which metrics are the approved
way to answer a question.

If you have ever seen an Obsidian graph, picture the ontology the same way:
a map of connected meanings. Unity Catalog governs that map.

## Two kinds of knowledge

### 1. Modeled knowledge

Context you define, govern, and certify. In Unity Catalog that is metric
views, domains, pages, and certification, together with the curated Genie
agents you choose to trust.

### 2. Learned knowledge

A map of snippets Genie builds and keeps current from assets you already
have, and from how people use them. The sources are metric views, dashboards,
and SQL queries. Queries that external tools such as dbt run on Databricks
show up in query history and feed the same map. Learned knowledge can also
take business definitions from external sources, such as BI tools.
