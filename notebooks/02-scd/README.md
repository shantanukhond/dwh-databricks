# Module 02 — Slowly Changing Dimensions (SCD) Notebooks

Interactive, runnable Databricks notebooks demonstrating Slowly Changing Dimension patterns on Delta Lake.

## Available Notebooks

| Notebook | Description | Key Patterns |
|---|---|---|
| [**SCD Masterclass: All Types.ipynb**](./SCD%20Masterclass%3A%20All%20Types.ipynb) | **Comprehensive Masterclass** covering all SCD types (0, 1, 2, 3, 4, 5, 6, 7) end-to-end | Delta Lake `MERGE`, PySpark DataFrame joins, mini-dimensions, dual surrogate keys |
| [SCD Type 0: No Change.ipynb](./SCD%20Type%200%3A%20No%20Change.ipynb) | Type 0 immutable calendar & dimension loading | Identity columns, date sequences, insert-only pattern |
| [SCD Type 1: Update.ipynb](./SCD%20Type%201%3A%20Update.ipynb) | Type 1 overwrite pattern | `whenMatchedUpdate`, `whenNotMatchedInsertAll`, `whenNotMatchedBySourceDelete` |
| [SCD Type 2: Full History.ipynb](./SCD%20Type%202%3A%20Full%20History.ipynb) | Type 2 full history with effective dates and current flags | Left-anti joins, change detection, row expiration and insertion |
| [SCD Type 3: Previous Value.ipynb](./SCD%20Type%203%3A%20Previous%20Value.ipynb) | Type 3 current and previous value column updates | Columnar shifting, previous value preservation |
