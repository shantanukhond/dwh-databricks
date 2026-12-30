---
title: SCD Masterclass · All Types (0–7)
sidebar_label: SCD Masterclass
description: The production masterclass on Slowly Changing Dimensions (SCD Types 0 through 7) on Databricks & Delta Lake, using industry gold-standard examples and Kimball architectural patterns.
---

Slowly Changing Dimensions (SCDs) define how a data warehouse tracks changes to descriptive entity attributes over time. When a customer relocates, an employee is promoted, or a sales territory is restructured, the data engineer must decide: **do you overwrite the record, track every version with timestamps, or combine approaches?**

This masterclass presents the **industry gold-standard real-world examples** for all eight SCD patterns (Types 0 through 7) implemented on **Databricks and Delta Lake**.

---

## SCD Types & Gold Standard Examples

| Type | Strategy | Gold Standard Real-Life Example | Why This Pattern Fits |
|---|---|---|---|
| **Type 0** | Retain Original (Fixed) | Customer First-Touch Acquisition Channel & Date of Birth | Truly immutable; marketing attribution must never be overwritten |
| **Type 1** | Overwrite In-Place | Customer Name Typo Correction, Phone Number, Email | Latest contact value wins; historical typos have zero analytical value |
| **Type 2** | Full Version History | Customer Relocation across Tax/Shipping Jurisdictions | Historical orders must forever link to the address valid at order time |
| **Type 3** | Previous Value Column | Sales Representative Territory Realignment | Side-by-side comparison of quota performance (Current vs Previous) |
| **Type 4** | Mini-Dimension | Rapidly Changing Credit Score Bands & Risk Tiers | Prevents 10M-customer dimensions from exploding into 120M rows/year |
| **Type 5** | Outrigger ($4 + 1$) | Customer Profile with Current Risk Tier Outrigger | Fact links to historical profile; dimension links to current profile |
| **Type 6** | Hybrid ($1 + 2 + 3$) | Corporate Sales District Restructuring | Allows restating all historical sales under today's new territories |
| **Type 7** | Dual Dimension | High-Volume Retail Mart with Dual Surrogate Keys in Facts | High-speed current rollup without temporal joins, preserving tax audit |

---

## Architectural Decision Framework

```mermaid
flowchart TD
    Start["Attribute Value Changes"] --> Q1{"Is the attribute immutable<br/>by business definition?"}
    Q1 -- Yes --> T0["Type 0: Fixed / Retain Original<br/>(e.g., Acquisition Channel, Birth Date)"]
    Q1 -- No --> Q2{"Do you need historical tracking<br/>for audits or point-in-time joins?"}
    
    Q2 -- No --> T1["Type 1: Overwrite In-Place<br/>(e.g., Name typos, Phone number)"]
    Q2 -- Yes --> Q3{"How many historical<br/>states do you need?"}
    
    Q3 -- "Only the immediately previous value" --> T3["Type 3: Previous Value Column<br/>(e.g., Territory Realignment)"]
    Q3 -- "Complete historical audit trail" --> Q4{"Are the changing attributes<br/>highly volatile or multi-million row?"}
    
    Q4 -- Yes --> Q5{"Do you need fast current-state<br/>slicing without scanning facts?"}
    Q5 -- No --> T4["Type 4: Mini-Dimension Table<br/>(e.g., Binned Credit Score Bands)"]
    Q5 -- Yes --> T5["Type 5: Mini-Dim + Type 1 Outrigger (4 + 1)<br/>(Base dim points to current mini-dim)"]
    
    Q4 -- No --> Q6{"Do you need to restate history under<br/>current attributes without complex joins?"}
    Q6 -- Yes --> T6["Type 6: Hybrid (1 + 2 + 3)<br/>(e.g., Sales District Restructuring)"]
    Q6 -- No --> Q7{"High-volume BI requiring both current rollup<br/>and historical point-in-time joins?"}
    Q7 -- Yes --> T7["Type 7: Dual Dimension / Dual Keys<br/>(Facts have both Historical SK & Current Key)"]
    Q7 -- No --> T2["Type 2: Full Version History<br/>(e.g., Customer Address for Tax)"]
```

---

## 1. SCD Type 0: Fixed / Retain Original

### Concept & Gold Standard Example
In **SCD Type 0**, dimension records retain their initial values permanently. Incoming changes to existing business keys are explicitly ignored.

* **Gold Standard Example:** **Customer First-Touch Acquisition Channel & Registration Attribution**.
  When a customer signs up via an organic search or a paid partner campaign (`SEO_ORGANIC`, `PARTNER_Q1_PROMO`), that acquisition source is an immutable historical fact. Even if marketing later reclassifies campaigns or the user re-engages via email or paid social, the original acquisition attribution must never be modified.

Only customers who are not in the dimension yet get in. Customer 101 comes back through paid social, and the original `SEO_ORGANIC` stays:

![Type 0: only customer 103 is inserted](resources/scd-type0-insert-only.png)

### Target Schema (Delta Lake SQL)
```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_acquisition (
    c_custkey BIGINT,
    acquisition_channel STRING,
    campaign_id STRING,
    registration_date DATE,
    country_of_origin STRING,
    created_at TIMESTAMP
) USING DELTA;
```

### Production PySpark Code (Insert-Only MERGE)
```python
from delta.tables import DeltaTable
from pyspark.sql.functions import col, current_timestamp

source_df = spark.read.table("sandbox.ingress.customer_acquisition")
target_table = DeltaTable.forName(spark, "sandbox.bronze.dim_customer_acquisition")

# Type 0: Insert unmatched keys only; never update matched keys
target_table.alias("target").merge(
    source_df.alias("source"),
    "target.c_custkey = source.c_custkey"
).whenNotMatchedInsert(
    values={
        "c_custkey": "source.c_custkey",
        "acquisition_channel": "source.acquisition_channel",
        "campaign_id": "source.campaign_id",
        "registration_date": "source.registration_date",
        "country_of_origin": "source.country_of_origin",
        "created_at": "current_timestamp()"
    }
).execute()
```

---

## 2. SCD Type 1: Overwrite (Latest Value Wins)

### Concept & Gold Standard Example
In **SCD Type 1**, changes overwrite existing data in-place. The table always reflects the **latest current state**, with zero history retained.

* **Gold Standard Example:** **Contact Information & Typo Corrections**.
  A customer corrects the spelling of their name from `Smyth` to `Smith`, updates their mobile phone number, or modifies their email address. Operational notification systems and marketing messaging only care about reaching the customer **today**.

Left is inserted, the middle is overwritten when something changed, right is deleted:

![Type 1: 104 inserted, 101 overwritten, 103 deleted](resources/scd-type1-overwrite.png)

### Target Schema (Delta Lake SQL)
```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_contact (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    c_custkey BIGINT,
    c_name STRING,
    c_email STRING,
    c_phone STRING,
    marketing_opt_in BOOLEAN,
    last_updated_at TIMESTAMP
) USING DELTA;
```

### Production PySpark Code
```python
from delta import DeltaTable
from pyspark.sql.functions import col

ing_df = DeltaTable.forName(spark, "sandbox.ingress.customer_contact").toDF()
brnz = DeltaTable.forName(spark, "sandbox.bronze.dim_customer_contact").alias("brz")

brnz.merge(
    ing_df.alias("ing"),
    col("brz.c_custkey") == col("ing.c_custkey"),
).whenMatchedUpdate(
    condition=(
        (col("brz.c_name") != col("ing.c_name")) |
        (col("brz.c_email") != col("ing.c_email")) |
        (col("brz.c_phone") != col("ing.c_phone")) |
        (col("brz.marketing_opt_in") != col("ing.marketing_opt_in"))
    ),
    set={
        "c_name": "ing.c_name",
        "c_email": "ing.c_email",
        "c_phone": "ing.c_phone",
        "marketing_opt_in": "ing.marketing_opt_in",
        "last_updated_at": "current_timestamp()"
    },
).whenNotMatchedInsertAll(
).whenNotMatchedBySourceDelete(
).execute()
```

---

## 3. SCD Type 2: Full Version History (The Workhorse)

### Concept & Gold Standard Example
In **SCD Type 2**, every change creates a **new version row**. The previous version row is closed by setting `is_current = false` and recording the `effective_end_date`. A new row is inserted with `is_current = true` and `effective_end_date = 2999-01-01`.

* **Gold Standard Example:** **Customer Relocation across Tax Jurisdictions**.
  If Customer `101` lived in California (7.25% sales tax) during 2024 and moves to Texas (6.25% sales tax) on July 1, 2025:
  - All orders placed prior to July 1, 2025 must forever join to the California record for state tax filings.
  - All orders placed on or after July 1, 2025 join to the Texas record.

### Target Schema (Delta Lake SQL)
```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_address (
    customer_sk BIGINT GENERATED ALWAYS AS IDENTITY,
    c_custkey BIGINT,
    c_name STRING,
    c_address STRING,
    c_city STRING,
    c_state STRING,
    tax_jurisdiction_code STRING,
    effective_start_date TIMESTAMP,
    effective_end_date TIMESTAMP,
    is_current BOOLEAN
) USING DELTA;
```

### How the Changes Are Found
Three joins sort every customer into new, updated or deleted.

**1. New:** in the batch, but not in the dimension.

![Left anti join: customer 104 is only in the batch, so it is new](resources/scd-type2-step1-new.png)

**2. Updated:** in both, and at least one value is different.

![Inner join: 101 and 102 are in both, but only 101 changed](resources/scd-type2-step2-updated.png)

**3. Deleted:** in the dimension, but no longer in the batch. This works only when the source sends every customer, every time.

![Left anti join the other way: customer 103 is only in the dimension, so it was deleted](resources/scd-type2-step3-deleted.png)

### Production PySpark Code (The 4-Phase Detection Pattern)
```python
from datetime import datetime
from delta.tables import DeltaTable
from pyspark.sql.functions import col, lit

ing_df = spark.read.table("sandbox.ingress.customer_address").alias("ing")
brz_df = spark.read.table("sandbox.bronze.dim_customer_address").alias("brz")

# 1. Identify New Records (Left-Anti Join)
new_df = ing_df.join(
    brz_df,
    col("ing.c_custkey") == col("brz.c_custkey"),
    "leftanti"
).withColumns({
    "effective_start_date": lit(datetime.now()),
    "effective_end_date": lit(datetime(2999, 1, 1)),
    "is_current": lit(True)
})

# 2. Identify Updated Records (New versions to insert vs. old versions to expire)
insert_updated_df = ing_df.join(
    brz_df,
    col("ing.c_custkey") == col("brz.c_custkey"),
    "inner"
).filter(
    (col("ing.c_address") != col("brz.c_address")) |
    (col("ing.c_city") != col("brz.c_city")) |
    (col("ing.c_state") != col("brz.c_state"))
).select("ing.*").withColumns({
    "effective_start_date": lit(datetime.now()),
    "effective_end_date": lit(datetime(2999, 1, 1)),
    "is_current": lit(True)    
})

update_old_df = ing_df.join(
    brz_df,
    col("ing.c_custkey") == col("brz.c_custkey"),
    "inner"
).filter(
    (col("ing.c_address") != col("brz.c_address")) |
    (col("ing.c_city") != col("brz.c_city")) |
    (col("ing.c_state") != col("brz.c_state"))
).select("brz.*").withColumns({
    "effective_end_date": lit(datetime.now()),
    "is_current": lit(False)
})

# 3. Identify Deleted Records (Left-Anti Join)
delete_df = brz_df.join(
    ing_df,
    col("brz.c_custkey") == col("ing.c_custkey"),
    "left_anti"         
).withColumns({
    "effective_end_date": lit(datetime.now()),
    "is_current": lit(False)
})

# 4. Merge to close old/deleted rows, then append new active rows
delta_tbl = DeltaTable.forName(spark, "sandbox.bronze.dim_customer_address")

delta_tbl.alias("brz").merge(
    update_old_df.alias("upd"),
    "brz.c_custkey = upd.c_custkey AND brz.is_current = true"
).whenMatchedUpdate(set={
    "is_current": "false",
    "effective_end_date": "current_timestamp()"
}).execute()

delta_tbl.alias("brz").merge(
    delete_df.alias("del"),
    "brz.c_custkey = del.c_custkey AND brz.is_current = true"
).whenMatchedUpdate(set={
    "is_current": "false",
    "effective_end_date": "current_timestamp()"
}).execute()

new_df.write.mode("append").saveAsTable("sandbox.bronze.dim_customer_address")
insert_updated_df.write.mode("append").saveAsTable("sandbox.bronze.dim_customer_address")
```

### Fact Table Point-in-Time Join
Each order finds the version that was valid on its own date:

![Customer 101: two orders fall in the California version, one in the Texas version](resources/scd-type2-order-timeline.png)

```sql
SELECT 
    f.orderkey,
    f.totalprice,
    f.orderdate,
    c.c_state AS tax_state,
    c.c_address
FROM sandbox.bronze.orders f
JOIN sandbox.bronze.dim_customer_address c
  ON f.c_custkey = c.c_custkey
 AND f.orderdate >= c.effective_start_date 
 AND f.orderdate < c.effective_end_date;
```

---

## 4. SCD Type 3: Previous Value (Columnar Tracking)

### Concept & Gold Standard Example
In **SCD Type 3**, the dimension maintains one row per business key and adds dedicated columns to store previous values (e.g., `current_territory` and `previous_territory`).

* **Gold Standard Example:** **Sales Representative Territory Realignment**.
  Sales Rep Bob is transferred from `Midwest` to `Great Lakes`. Executive leadership wants to compare Bob's Q3 performance under his **current territory** against his performance under his **previous territory** side-by-side.

The current value moves to the previous column, then the new value takes its place:

![Type 3: Midwest moves to the previous column and Plains is lost](resources/scd-type3-shift.png)

### Target Schema (Delta Lake SQL)
```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_sales_rep (
    rep_id BIGINT,
    rep_name STRING,
    current_territory STRING,
    previous_territory STRING,
    territory_effective_date TIMESTAMP,
    last_updated_at TIMESTAMP
) USING DELTA;
```

### Production PySpark Code
```python
from delta.tables import DeltaTable

source_df = spark.read.table("sandbox.ingress.rep_realignments")
target_table = DeltaTable.forName(spark, "sandbox.bronze.dim_sales_rep")

target_table.alias("tgt").merge(
    source_df.alias("src"),
    "tgt.rep_id = src.rep_id"
).whenMatchedUpdate(
    condition="tgt.current_territory != src.territory",
    set={
        "previous_territory": "tgt.current_territory",
        "current_territory": "src.territory",
        "territory_effective_date": "src.effective_date",
        "last_updated_at": "current_timestamp()"
    }
).whenNotMatchedInsert(
    values={
        "rep_id": "src.rep_id",
        "rep_name": "src.rep_name",
        "current_territory": "src.territory",
        "previous_territory": "lit(None).cast('string')",
        "territory_effective_date": "src.effective_date",
        "last_updated_at": "current_timestamp()"
    }
).execute()
```

---

## 5. SCD Type 4: Mini-Dimension Table

### Concept & Gold Standard Example
When entity attributes change at high velocity (e.g., weekly or monthly), tracking them via Type 2 causes **catastrophic row explosion**.

* **Gold Standard Example:** **Customer Credit Score Bands & Risk Tiers**.
  In a retail bank with 10 million customers, credit scores fluctuate every month. Using Type 2 would add **120 million rows per year** to the customer dimension.
  **SCD Type 4** splits the entity into two physical tables:
  1. **Base Dimension** (`dim_customer_stable`): Holds stable attributes (Name, Date of Birth, National ID).
  2. **Mini-Dimension** (`dim_credit_profile`): Holds bounded discrete combinations of volatile attributes (`credit_score_band`, `income_bracket`, `risk_tier`) with only ~200 total rows.
  3. The fact table captures foreign keys to **both** tables.

```mermaid
erDiagram
    DIM_CUSTOMER_STABLE ||--o{ FACT_LOANS : originates
    DIM_CREDIT_PROFILE ||--o{ FACT_LOANS : classifies
    
    DIM_CUSTOMER_STABLE {
        bigint c_custkey PK
        string c_name
        date birth_date
    }
    
    DIM_CREDIT_PROFILE {
        bigint profile_sk PK
        string credit_score_band
        string income_bracket
        string risk_tier
    }
    
    FACT_LOANS {
        bigint loan_id PK
        bigint c_custkey FK
        bigint profile_sk FK
        date loan_date
        decimal loan_amount
    }
```

Each loan is turned into bands, and stores only the key of the matching profile:

![Type 4: from loan to bands to profile](resources/scd-type4-mini-dimension.png)

### Target Schemas (Delta Lake SQL)
```sql
-- Base stable customer dimension
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_stable (
    c_custkey BIGINT,
    c_name STRING,
    birth_date DATE,
    created_at TIMESTAMP
) USING DELTA;

-- Mini-dimension with bounded combinations (~200 static rows)
CREATE OR REPLACE TABLE sandbox.bronze.dim_credit_profile (
    profile_sk BIGINT GENERATED ALWAYS AS IDENTITY,
    credit_score_band STRING, -- '750+', '700-749', '650-699', '<650'
    income_bracket STRING,    -- '<$50k', '$50k-$99k', '$100k+'
    risk_tier STRING          -- 'LOW', 'MEDIUM', 'HIGH'
) USING DELTA;

-- Fact table references both
CREATE OR REPLACE TABLE sandbox.bronze.fact_loans (
    loan_id BIGINT,
    c_custkey BIGINT,
    profile_sk BIGINT,
    loan_date DATE,
    loan_amount DECIMAL(18, 2)
) USING DELTA;
```

---

## 6. SCD Type 5: Mini-Dimension + Type 1 Outrigger ($4 + 1$)

### Concept & Gold Standard Example
In standard Type 4, querying a customer's **current** profile requires joining through the fact table or scanning the latest transaction.

* **Gold Standard Example:** **Customer Risk Profile with Outrigger BI Slicing**.
  **SCD Type 5** ($4 + 1 = 5$) embeds a **Type 1 foreign key** directly inside the base customer table: `current_profile_sk`.
  - Facts capture `profile_sk` valid at loan origination (historical audit).
  - Direct BI queries on `dim_customer_type5` join `current_profile_sk` to `dim_credit_profile` for instantaneous slicing without scanning billions of fact rows.

The loans keep the profile from their own date. Only the pointer on the customer moves:

![Type 5: the loans point to the profile on the loan date, the customer to the profile today](resources/scd-type5-two-paths.png)

### Target Schema (Delta Lake SQL)
```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_type5 (
    c_custkey BIGINT,
    c_name STRING,
    birth_date DATE,
    current_profile_sk BIGINT, -- Type 1 outrigger pointer to dim_credit_profile
    last_profile_assessment TIMESTAMP
) USING DELTA;
```

### Dual-Perspective Analytical Queries
```sql
-- Historical Perspective: Originated loans grouped by customer risk at loan date
SELECT 
    p.risk_tier AS historical_risk,
    SUM(f.loan_amount) AS total_originated
FROM sandbox.bronze.fact_loans f
JOIN sandbox.bronze.dim_credit_profile p
  ON f.profile_sk = p.profile_sk
GROUP BY p.risk_tier;

-- Current Perspective: Historical loans restated by customer's CURRENT risk tier
SELECT 
    p.risk_tier AS current_risk,
    SUM(f.loan_amount) AS total_originated
FROM sandbox.bronze.fact_loans f
JOIN sandbox.bronze.dim_customer_type5 c
  ON f.c_custkey = c.c_custkey
JOIN sandbox.bronze.dim_credit_profile p
  ON c.current_profile_sk = p.profile_sk
GROUP BY p.risk_tier;
```

---

## 7. SCD Type 6: Hybrid ($1 + 2 + 3$)

### Concept & Gold Standard Example
**SCD Type 6** combines all three foundational patterns ($1 + 2 + 3 = 6$):
- **Type 2**: When a territory changes, a new row is inserted with `effective_start_date` and `effective_end_date`.
- **Type 3**: The row records `previous_district`.
- **Type 1**: The new `current_district` is overwritten **across all historical rows** for that representative.

* **Gold Standard Example:** **Corporate Sales District Restructuring**.
  When Sales Rep Sarah transfers from `Northeast` to `Southwest`:
  1. A new version row preserves historical sales for past commissions (Type 2).
  2. The previous district column records `Northeast` (Type 3).
  3. `current_district` is updated to `Southwest` across **every historical row** for Sarah (Type 1).
  
  **The Superpower:** Executives can run:
  - *"Show commissions by territory at the time of sale"* (`GROUP BY historical_district`)
  - *"Restate all 5-year sales under our new 2026 territory boundaries"* (`GROUP BY current_district`) in the exact same table without complex joins.

Three district columns, one job each:

![Type 6: a closed row, a new row, and current_district overwritten on every row](resources/scd-type6-hybrid.png)

### Target Schema (Delta Lake SQL)
```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_sales_rep_type6 (
    rep_sk BIGINT GENERATED ALWAYS AS IDENTITY,
    rep_id BIGINT,
    rep_name STRING,
    historical_district STRING, -- Type 2: value during this row's validity window
    current_district STRING,    -- Type 1: overwritten across ALL rows for this rep
    previous_district STRING,   -- Type 3: immediately preceding district
    effective_start_date TIMESTAMP,
    effective_end_date TIMESTAMP,
    is_current BOOLEAN
) USING DELTA;
```

### PySpark Two-Phase MERGE
```python
from datetime import datetime
from delta.tables import DeltaTable
from pyspark.sql.functions import col, lit

ing_df = spark.read.table("sandbox.ingress.rep_realignments").alias("ing")
t6_tbl = DeltaTable.forName(spark, "sandbox.bronze.dim_sales_rep_type6")

# Phase 1: Type 1 Update - Overwrite current_district across ALL rows for changed reps
t6_tbl.alias("tgt").merge(
    ing_df.alias("src"),
    "tgt.rep_id = src.rep_id"
).whenMatchedUpdate(
    condition="tgt.current_district != src.district",
    set={"current_district": "src.district"}
).execute()

# Phase 2: Type 2 & 3 - Close current active row and insert new row
curr_rows = t6_tbl.toDF().filter("is_current = true")
changed = ing_df.join(
    curr_rows.alias("tgt"),
    col("ing.rep_id") == col("tgt.rep_id"),
    "inner"
).filter(col("ing.district") != col("tgt.historical_district"))

# Close current active version
t6_tbl.alias("tgt").merge(
    changed.select("ing.rep_id").alias("chg"),
    "tgt.rep_id = chg.rep_id AND tgt.is_current = true"
).whenMatchedUpdate(
    set={
        "effective_end_date": "current_timestamp()",
        "is_current": "false"
    }
).execute()

# Append new active version
new_versions = changed.select(
    col("ing.rep_id"),
    col("ing.rep_name"),
    col("ing.district").alias("historical_district"),
    col("ing.district").alias("current_district"),
    col("tgt.historical_district").alias("previous_district"),
    lit(datetime.now()).alias("effective_start_date"),
    lit(datetime(2999, 1, 1)).alias("effective_end_date"),
    lit(True).alias("is_current")
)

new_versions.write.mode("append").saveAsTable("sandbox.bronze.dim_sales_rep_type6")
```

---

## 8. SCD Type 7: Dual Representation (Dual Keys in Fact Table)

### Concept & Gold Standard Example
At petabyte scale (billions of fact records), joining fact tables to Type 2 dimensions with temporal filters (`f.orderdate BETWEEN c.start_date AND c.end_date`) causes massive query latency.

* **Gold Standard Example:** **Omnichannel E-Commerce Fact Mart**.
  The fact table stores **two keys** for the customer dimension:
  1. `customer_historical_sk`: Foreign key joining to the physical Type 2 version row valid at order timestamp (for financial and tax audits).
  2. `c_custkey`: Durable natural key joining directly to a materialized Type 1 current view (`vw_dim_customer_current`) for sub-second executive dashboards.

```mermaid
flowchart TD
    subgraph Orders Fact Table
        F["sandbox.bronze.orders_type7<br/>------------------<br/>orderkey<br/><b>customer_historical_sk (Type 2 SK)</b><br/><b>c_custkey (Type 1 Durable Key)</b><br/>totalprice"]
    end
    
    subgraph Dimension Views
        D2["sandbox.bronze.dim_customer_address (Type 2 Table)<br/>------------------<br/>customer_sk (PK)<br/>c_custkey<br/>c_address<br/>effective dates"]
        D1["sandbox.bronze.vw_dim_customer_current (Type 1 View)<br/>------------------<br/>c_custkey (PK)<br/>current c_address"]
    end
    
    F -- "Point-in-Time Tax Audit" --> D2
    F -- "Instant Current-State Rollup" --> D1
```

The same three orders answer both questions:

![Type 7: one key to all versions for the tax audit, one key to the current view for the dashboard](resources/scd-type7-two-keys.png)

### Target Schemas & View
```sql
-- 1. Base Type 2 Table
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_address (
    customer_sk BIGINT GENERATED ALWAYS AS IDENTITY,
    c_custkey BIGINT,
    c_name STRING,
    c_address STRING,
    c_state STRING,
    effective_start_date TIMESTAMP,
    effective_end_date TIMESTAMP,
    is_current BOOLEAN
) USING DELTA;

-- 2. Materialized Type 1 Current View
CREATE OR REPLACE VIEW sandbox.bronze.vw_dim_customer_current AS
SELECT 
    c_custkey,
    c_name,
    c_address,
    c_state
FROM sandbox.bronze.dim_customer_address
WHERE is_current = true;

-- 3. Fact Table with Dual Keys
CREATE OR REPLACE TABLE sandbox.bronze.orders_type7 (
    orderkey BIGINT,
    customer_historical_sk BIGINT, -- Points to dim_customer_address.customer_sk
    c_custkey BIGINT,              -- Durable natural key for direct current join
    orderdate DATE,
    totalprice DECIMAL(18, 2)
) USING DELTA;
```

---

## Master Comparison Matrix

| SCD Type | Rows per Business Key | Storage Overhead | Implementation Complexity | BI Query Performance | Historical Fidelity |
|---|---|---|---|---|---|
| **Type 0** | Exactly 1 | Lowest | Very Low | Maximum | None (Retains initial acquisition snapshot only) |
| **Type 1** | Exactly 1 | Low | Low | Maximum | Zero (Overwrites history in-place) |
| **Type 2** | 1 per change | High | Medium | Medium (Requires date-bounded or `is_current` joins) | 100% Full Auditability |
| **Type 3** | Exactly 1 | Low | Low | High | 1 Step Back Only |
| **Type 4** | 1 in base dim; N in mini-dim | Very Low (Eliminates row explosion) | High (Requires binning logic) | High (Direct FK joins) | High for profiled volatile attributes |
| **Type 5** | 1 in base dim; N in mini-dim | Low | High | Maximum (Direct outrigger join) | Both Current & Historical |
| **Type 6** | 1 per change | High | High (Requires 2-phase merge) | Maximum (Both perspectives built into columns) | Both Current & Historical |
| **Type 7** | 1 per change in T2 | Moderate | High (Fact ETL populates two keys) | Maximum (Direct equi-joins for both perspectives) | Both Current & Historical |

---

## Databricks & Delta Lake Best Practices

1. **Deterministic Sentinel End Dates:** Use `2999-01-01` instead of `NULL` for open records. This enables simple `BETWEEN start_date AND end_date` predicates and avoids 3-valued boolean logic in Spark SQL.
2. **Liquid Clustering:** For large Type 2 and Type 6 tables, cluster on the business key and active flag:
   ```sql
   ALTER TABLE sandbox.bronze.dim_customer_address CLUSTER BY (c_custkey, is_current);
   ```
3. **Change Data Feed (CDF):** Enable CDF on bronze dimensions to feed downstream gold aggregations incrementally:
   ```sql
   ALTER TABLE sandbox.bronze.dim_customer_address SET TBLPROPERTIES (delta.enableChangeDataFeed = true);
   ```

---

## Next Steps & Hands-on Notebooks

- 📓 Open the runnable companion Databricks notebook: [`SCD Masterclass: All Types.ipynb`](https://github.com/shantanukhond/dwh/blob/main/notebooks/02-scd/SCD%20Masterclass%3A%20All%20Types.ipynb).
- ➡️ Detailed individual lessons: [Type 0 · Fixed](/docs/scd/scd-type-0) · [Type 1 · Overwrite](/docs/scd/scd-type-1) · [Type 2 · Full History](/docs/scd/scd-type-2) · [Type 3 · Previous Value](/docs/scd/scd-type-3) · [Early-Arriving Facts](/docs/scd/early-arriving-facts).
