---
title: SCD Masterclass · All Types (0–7)
sidebar_label: SCD Masterclass
description: The production masterclass on Slowly Changing Dimensions (SCD Types 0 through 7) on Databricks & Delta Lake, using industry gold-standard examples and Kimball architectural patterns.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import {ScdGraph, ScdLink, ScdTables} from '@site/src/components/ScdExplorer';

Slowly Changing Dimensions (SCDs) define how a data warehouse tracks changes to descriptive entity attributes over time. When a customer relocates, an employee is promoted, or a sales territory is restructured, the data engineer must decide: **do you overwrite the record, track every version with timestamps, or combine approaches?**

This masterclass presents the **industry gold-standard real-world examples** for all eight SCD patterns (Types 0 through 7) implemented on **Databricks and Delta Lake**.

---

## SCD Types & Gold Standard Examples

Pick a type to open it below.

<ScdTables>

| Type | Strategy | Gold Standard Real-Life Example | Why This Pattern Fits |
|---|---|---|---|
| <ScdLink type={0} /> | Retain Original (Fixed) | Customer First-Touch Acquisition Channel & Date of Birth | Truly immutable; marketing attribution must never be overwritten |
| <ScdLink type={1} /> | Overwrite In-Place | Customer Name Typo Correction, Phone Number, Email | Latest contact value wins; historical typos have zero analytical value |
| <ScdLink type={2} /> | Full Version History | Customer Relocation across Tax/Shipping Jurisdictions | Historical orders must forever link to the address valid at order time |
| <ScdLink type={3} /> | Previous Value Column | Sales Representative Territory Realignment | Side-by-side comparison of quota performance (Current vs Previous) |
| <ScdLink type={4} /> | Mini-Dimension | Rapidly Changing Credit Score Bands & Risk Tiers | Prevents 10M-customer dimensions from exploding into 120M rows/year |
| <ScdLink type={5} /> | Outrigger (4 + 1) | Customer Profile with Current Risk Tier Outrigger | Fact links to historical profile; dimension links to current profile |
| <ScdLink type={6} /> | Hybrid (1 + 2 + 3) | Corporate Sales District Restructuring | Allows restating all historical sales under today's new territories |
| <ScdLink type={7} /> | Dual Dimension | High-Volume Retail Mart with Dual Surrogate Keys in Facts | High-speed current rollup without temporal joins, preserving tax audit |

</ScdTables>

---

## Architectural Decision Framework

Follow the questions, then select a type to open it.

<ScdGraph>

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

</ScdGraph>

---

## Explore Each Type {#explore}

<details>
<summary>How to read the Before → After tables</summary>

The **Before → After** view of each type shows three snapshots:
**① Target before load** → **② Source (incoming batch)** → **③ Target after load**.
The **Action** column in the after-table shows what the MERGE did to each row:
🆕 inserted · ✏️ updated in place · 🔒 expired (closed out) · 🗑️ deleted · ⏭️ change ignored · ➖ unchanged.
Changed values are in **bold**.

</details>

<Tabs queryString="type">
<TabItem value="type-0" label="Type 0">

<h3>Type 0: Keep the Original</h3>

:::info[Why Type 0 exists]
Some facts are only true once, like the channel that first brought a customer in. If a later load overwrites it, the original is gone and marketing credits the wrong campaign. Type 0 protects that first value.
:::

In **SCD Type 0**, dimension records retain their initial values permanently. Incoming changes to existing business keys are explicitly ignored.

* **Gold Standard Example:** **Customer First-Touch Acquisition Channel & Registration Attribution**.
  When a customer signs up via an organic search or a paid partner campaign (`SEO_ORGANIC`, `PARTNER_Q1_PROMO`), that acquisition source is an immutable historical fact. Even if marketing later reclassifies campaigns or the user re-engages via email or paid social, the original acquisition attribution must never be modified.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

Only customers who are not in the dimension yet get in. Customer 101 comes back through paid social, and the original `SEO_ORGANIC` stays.

![Type 0: only customer 103 is inserted](resources/scd-type0-insert-only.png)

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**① Target before load:** `sandbox.bronze.dim_customer_acquisition`

| c_custkey | acquisition_channel | campaign_id | registration_date | country_of_origin |
|---|---|---|---|---|
| 101 | SEO_ORGANIC | NULL | 2024-03-12 | US |
| 102 | PARTNER_Q1_PROMO | CMP-Q1-07 | 2024-02-01 | CA |

**② Source (incoming batch):** `sandbox.ingress.customer_acquisition`

| c_custkey | acquisition_channel | campaign_id | registration_date | country_of_origin |
|---|---|---|---|---|
| 101 | **PAID_SOCIAL** | **CMP-FB-22** | 2024-03-12 | US |
| 102 | PARTNER_Q1_PROMO | CMP-Q1-07 | 2024-02-01 | CA |
| 103 | **EMAIL_REFERRAL** | **CMP-REF-01** | **2025-06-20** | **GB** |

**③ Target after load:**

| c_custkey | acquisition_channel | campaign_id | registration_date | country_of_origin | Action |
|---|---|---|---|---|---|
| 101 | SEO_ORGANIC | NULL | 2024-03-12 | US | ⏭️ change ignored, original kept |
| 102 | PARTNER_Q1_PROMO | CMP-Q1-07 | 2024-02-01 | CA | ➖ unchanged |
| 103 | **EMAIL_REFERRAL** | **CMP-REF-01** | **2025-06-20** | **GB** | 🆕 inserted |

> Customer `101` re-engaged through paid social, but the first-touch attribution `SEO_ORGANIC` stays. Only brand-new keys get in.

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schema (Delta Lake SQL)</h4>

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

<h4>Production PySpark Code (Insert-Only MERGE)</h4>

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

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-1" label="Type 1">

<h3>Type 1: Overwrite</h3>

:::info[Why Type 1 exists]
Not every change is worth remembering. Nobody needs a report on a misspelled name. Type 1 keeps the table small and simple by storing only the latest value.
:::

In **SCD Type 1**, changes overwrite existing data in-place. The table always reflects the **latest current state**, with zero history retained.

* **Gold Standard Example:** **Contact Information & Typo Corrections**.
  A customer corrects the spelling of their name from `Smyth` to `Smith`, updates their mobile phone number, or modifies their email address. Operational notification systems and marketing messaging only care about reaching the customer **today**.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

Left is inserted, the middle is overwritten when something changed, right is deleted.

![Type 1: 104 inserted, 101 overwritten, 103 deleted](resources/scd-type1-overwrite.png)

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**① Target before load:** `sandbox.bronze.dim_customer_contact`

| id | c_custkey | c_name | c_email | c_phone | marketing_opt_in | last_updated_at |
|---|---|---|---|---|---|---|
| 1 | 101 | Smyth | j.smyth@mail.com | 555-0101 | true | 2025-01-10 |
| 2 | 102 | Patel | r.patel@mail.com | 555-0102 | false | 2025-01-10 |
| 3 | 103 | Garcia | m.garcia@mail.com | 555-0103 | true | 2025-01-10 |

**② Source (incoming batch):** `sandbox.ingress.customer_contact`

| c_custkey | c_name | c_email | c_phone | marketing_opt_in |
|---|---|---|---|---|
| 101 | **Smith** | **j.smith@mail.com** | 555-0101 | true |
| 102 | Patel | r.patel@mail.com | 555-0102 | false |
| 104 | **Okafor** | **c.okafor@mail.com** | **555-0104** | **true** |

*(Customer `103` is absent from the source.)*

**③ Target after load:**

| id | c_custkey | c_name | c_email | c_phone | marketing_opt_in | last_updated_at | Action |
|---|---|---|---|---|---|---|---|
| 1 | 101 | **Smith** | **j.smith@mail.com** | 555-0101 | true | **2025-07-01** | ✏️ overwritten in place |
| 2 | 102 | Patel | r.patel@mail.com | 555-0102 | false | 2025-01-10 | ➖ unchanged (condition false) |
| ~~3~~ | ~~103~~ | ~~Garcia~~ | ~~m.garcia@mail.com~~ | ~~555-0103~~ | ~~true~~ | ~~2025-01-10~~ | 🗑️ deleted (`whenNotMatchedBySourceDelete`) |
| 4 | 104 | **Okafor** | **c.okafor@mail.com** | **555-0104** | **true** | **2025-07-01** | 🆕 inserted |

> Still one row per customer. The old spelling `Smyth` is gone for good: no history is kept.

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schema (Delta Lake SQL)</h4>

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

<h4>Production PySpark Code</h4>

```python
from delta.tables import DeltaTable
from pyspark.sql.functions import col, current_timestamp, lit


def differs(left, right, columns):
    """True when any column changed. Unlike !=, eqNullSafe also notices a change from or to NULL."""
    changed = lit(False)
    for c in columns:
        changed = changed | ~col(f"{left}.{c}").eqNullSafe(col(f"{right}.{c}"))
    return changed


ing_df = spark.read.table("sandbox.ingress.customer_contact")
brnz = DeltaTable.forName(spark, "sandbox.bronze.dim_customer_contact")

tracked = ["c_name", "c_email", "c_phone", "marketing_opt_in"]
values = {c: f"ing.{c}" for c in tracked} | {"last_updated_at": current_timestamp()}

brnz.alias("brz").merge(
    ing_df.alias("ing"),
    "brz.c_custkey = ing.c_custkey",
).whenMatchedUpdate(
    condition=differs("brz", "ing", tracked),
    set=values,
).whenNotMatchedInsert(
    values={"c_custkey": "ing.c_custkey"} | values,
).whenNotMatchedBySourceDelete(    # only when the source sends every customer, every time
).execute()
```

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-2" label="Type 2">

<h3>Type 2: Full Version History</h3>

:::info[Why Type 2 exists]
Type 1 forgets. After a customer moves from California to Texas, their old orders would look like Texas orders too, and the tax report would be wrong. Type 2 keeps every version, so each order finds the address that was true on its date.
:::

In **SCD Type 2**, every change creates a **new version row**. The previous version row is closed by setting `is_current = false` and recording the `effective_end_date`. A new row is inserted with `is_current = true` and `effective_end_date = 2999-01-01`.

* **Gold Standard Example:** **Customer Relocation across Tax Jurisdictions**.
  If Customer `101` lived in California (7.25% sales tax) during 2024 and moves to Texas (6.25% sales tax) on July 1, 2025:
  - All orders placed prior to July 1, 2025 must forever join to the California record for state tax filings.
  - All orders placed on or after July 1, 2025 join to the Texas record.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

Three joins sort every customer into new, updated or deleted.

**1. New:** in the batch, but not in the dimension.

![Left anti join: customer 104 is only in the batch, so it is new](resources/scd-type2-step1-new.png)

**2. Updated:** in both, and at least one value is different.

![Inner join: 101 and 102 are in both, but only 101 changed](resources/scd-type2-step2-updated.png)

**3. Deleted:** in the dimension, but no longer in the batch. This works only when the source sends every customer, every time.

![Left anti join the other way: customer 103 is only in the dimension, so it was deleted](resources/scd-type2-step3-deleted.png)

**4. Load:** one MERGE does all three. A changed customer goes in twice: once with its key to close the old row, once with a NULL key to insert the new one.

![Each staged row, the row it matches, and what MERGE does](resources/scd-type2-step4-merge.png)

**The payoff:** each order finds the version that was valid on its own date.

![Customer 101: two orders fall in the California version, one in the Texas version](resources/scd-type2-order-timeline.png)

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**① Target before load:** `sandbox.bronze.dim_customer_address`

| customer_sk | c_custkey | c_name | c_city | c_state | effective_start_date | effective_end_date | is_current |
|---|---|---|---|---|---|---|---|
| 1 | 101 | Smith | San Jose | CA | 2024-01-01 | 2999-01-01 | true |
| 2 | 102 | Patel | Albany | NY | 2024-01-01 | 2999-01-01 | true |
| 3 | 103 | Garcia | Seattle | WA | 2024-01-01 | 2999-01-01 | true |

**② Source (incoming batch on 2025-07-01):** `sandbox.ingress.customer_address`

| c_custkey | c_name | c_city | c_state |
|---|---|---|---|
| 101 | Smith | **Austin** | **TX** |
| 102 | Patel | Albany | NY |
| 104 | **Okafor** | **Denver** | **CO** |

*(Customer `103` is absent from the source.)*

**③ Target after load:**

| customer_sk | c_custkey | c_name | c_city | c_state | effective_start_date | effective_end_date | is_current | Action |
|---|---|---|---|---|---|---|---|---|
| 1 | 101 | Smith | San Jose | CA | 2024-01-01 | **2025-07-01** | **false** | 🔒 expired (old version) |
| 2 | 102 | Patel | Albany | NY | 2024-01-01 | 2999-01-01 | true | ➖ unchanged |
| 3 | 103 | Garcia | Seattle | WA | 2024-01-01 | **2025-07-01** | **false** | 🔒 expired (soft delete) |
| **4** | 101 | Smith | **Austin** | **TX** | **2025-07-01** | 2999-01-01 | true | 🆕 inserted (new version) |
| **5** | 104 | Okafor | Denver | CO | **2025-07-01** | 2999-01-01 | true | 🆕 inserted (new key) |

> Customer `101` now has **two rows**: the CA row covers 2024-01-01 → 2025-07-01, the TX row covers 2025-07-01 → open-ended. The point-in-time join below uses these windows.

**Which state taxes each order?** Each order picks up the address that was valid on its order date

| orderkey | totalprice | orderdate | tax_state | Matched customer_sk |
|---|---|---|---|---|
| 9001 | 120.00 | 2025-03-15 | **CA** | 1 (CA version) |
| 9002 | 85.50 | 2025-06-30 | **CA** | 1 (CA version) |
| 9003 | 240.00 | 2025-08-02 | **TX** | 4 (TX version) |

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schema (Delta Lake SQL)</h4>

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

<h4>Production PySpark Code (The 4-Phase Detection Pattern)</h4>

```python
from datetime import datetime
from delta.tables import DeltaTable
from pyspark.sql.functions import col, lit

OPEN_END = datetime(2999, 1, 1)
batch_ts = datetime.now()    # one value for the whole load, so old and new versions meet exactly
tracked = ["c_name", "c_address", "c_city", "c_state", "tax_jurisdiction_code"]


def differs(left, right, columns):
    """True when any column changed. Unlike !=, eqNullSafe also notices a change from or to NULL."""
    changed = lit(False)
    for c in columns:
        changed = changed | ~col(f"{left}.{c}").eqNullSafe(col(f"{right}.{c}"))
    return changed


ing_df = spark.read.table("sandbox.ingress.customer_address").alias("ing")
# Compare with the current versions only, or a second run would find old versions "changed" again
brz_df = spark.read.table("sandbox.bronze.dim_customer_address").where("is_current").alias("brz")

# 1. New records (left anti join)
new_df = ing_df.join(brz_df, "c_custkey", "left_anti")
new_df.display()

# 2. Updated records (inner join, and a value differs)
changed_df = (ing_df.join(brz_df, "c_custkey")
                    .where(differs("ing", "brz", tracked))
                    .select("ing.*"))
changed_df.display()

# 3. Deleted records (left anti join, sides swapped)
deleted_df = brz_df.join(ing_df, "c_custkey", "left_anti")
deleted_df.display()

# 4. Load all three with one MERGE. A changed customer goes in twice: with its key, to close
#    the old row, and with a NULL key, which matches nothing and so inserts the new row.
staged_df = (ing_df.withColumn("merge_key", col("c_custkey"))
                   .unionByName(changed_df.withColumn("merge_key", lit(None).cast("bigint"))))

(DeltaTable.forName(spark, "sandbox.bronze.dim_customer_address").alias("brz")
    .merge(staged_df.alias("ing"), "brz.c_custkey = ing.merge_key AND brz.is_current")
    # Close the old version
    .whenMatchedUpdate(
        condition=differs("brz", "ing", tracked),
        set={"is_current": lit(False), "effective_end_date": lit(batch_ts)})
    # Add the new version, and customers never seen before
    .whenNotMatchedInsert(values={c: f"ing.{c}" for c in ["c_custkey"] + tracked} | {
        "effective_start_date": lit(batch_ts),
        "effective_end_date": lit(OPEN_END),
        "is_current": lit(True)})
    # Gone from the source: close it, never delete it
    .whenNotMatchedBySourceUpdate(
        condition="brz.is_current",
        set={"is_current": lit(False), "effective_end_date": lit(batch_ts)})
    .execute())
```

<h4>Fact Table Point-in-Time Join</h4>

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

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-3" label="Type 3">

<h3>Type 3: Previous Value</h3>

:::info[Why Type 3 exists]
Sometimes you only need to compare now with just before, such as a sales rep's new territory against the old one. With Type 2 those values sit in different rows. Type 3 puts them side by side in one row.
:::

In **SCD Type 3**, the dimension maintains one row per business key and adds dedicated columns to store previous values (e.g., `current_territory` and `previous_territory`).

* **Gold Standard Example:** **Sales Representative Territory Realignment**.
  Sales Rep Bob is transferred from `Midwest` to `Great Lakes`. Executive leadership wants to compare Bob's Q3 performance under his **current territory** against his performance under his **previous territory** side-by-side.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

The current value moves to the previous column, then the new value takes its place.

![Type 3: Midwest moves to the previous column and Plains is lost](resources/scd-type3-shift.png)

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**① Target before load:** `sandbox.bronze.dim_sales_rep`

| rep_id | rep_name | current_territory | previous_territory | territory_effective_date |
|---|---|---|---|---|
| 7 | Bob | Midwest | Plains | 2024-01-01 |
| 8 | Alice | Northeast | NULL | 2023-06-01 |

**② Source (incoming batch):** `sandbox.ingress.rep_realignments`

| rep_id | rep_name | territory | effective_date |
|---|---|---|---|
| 7 | Bob | **Great Lakes** | **2025-07-01** |
| 8 | Alice | Northeast | 2023-06-01 |
| 9 | **Carol** | **Pacific NW** | **2025-07-01** |

**③ Target after load:**

| rep_id | rep_name | current_territory | previous_territory | territory_effective_date | Action |
|---|---|---|---|---|---|
| 7 | Bob | **Great Lakes** | **Midwest** | **2025-07-01** | ✏️ current shifted to previous |
| 8 | Alice | Northeast | NULL | 2023-06-01 | ➖ unchanged |
| 9 | **Carol** | **Pacific NW** | **NULL** | **2025-07-01** | 🆕 inserted |

> Still one row per rep. Bob's older territory `Plains` falls off: Type 3 keeps only **one step back**.

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schema (Delta Lake SQL)</h4>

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

<h4>Production PySpark Code</h4>

```python
from delta.tables import DeltaTable

source_df = spark.read.table("sandbox.ingress.rep_realignments")
target_table = DeltaTable.forName(spark, "sandbox.bronze.dim_sales_rep")

target_table.alias("tgt").merge(
    source_df.alias("src"),
    "tgt.rep_id = src.rep_id"
).whenMatchedUpdate(
    condition="NOT (tgt.current_territory <=> src.territory)",  # <=> is the NULL-safe equals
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
        "previous_territory": "CAST(NULL AS STRING)",
        "territory_effective_date": "src.effective_date",
        "last_updated_at": "current_timestamp()"
    }
).execute()
```

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-4" label="Type 4">

<h3>Type 4: Mini-Dimension</h3>

:::info[Why Type 4 exists]
Type 2 adds a row for every change. That is fine for an address, but a credit score changes every month: 10 million customers × 12 months can add 120 million rows a year. Type 4 moves the fast-changing part into its own small table, so the customer table stops growing.
:::

When entity attributes change at high velocity (e.g., weekly or monthly), tracking them via Type 2 causes **catastrophic row explosion**.

* **Gold Standard Example:** **Customer Credit Score Bands & Risk Tiers**.
  In a retail bank with 10 million customers, credit scores fluctuate every month. Using Type 2 would add **120 million rows per year** to the customer dimension.
  **SCD Type 4** splits the entity into two physical tables:
  1. **Base Dimension** (`dim_customer_stable`): Holds stable attributes (Name, Date of Birth, National ID).
  2. **Mini-Dimension** (`dim_credit_profile`): Holds bounded discrete combinations of volatile attributes (`credit_score_band`, `income_bracket`, `risk_tier`) with only ~200 total rows.
  3. The fact table captures foreign keys to **both** tables.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

Each loan is turned into bands, and stores only the key of the matching profile.

![Type 4: from loan to bands to profile](resources/scd-type4-mini-dimension.png)

**How the tables connect**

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

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**Mini-dimension (static lookup, loaded once):** `sandbox.bronze.dim_credit_profile`

| profile_sk | credit_score_band | income_bracket | risk_tier |
|---|---|---|---|
| 1 | 750+ | $100k+ | LOW |
| 2 | 700-749 | $50k-$99k | LOW |
| 3 | 650-699 | $50k-$99k | MEDIUM |
| 4 | &lt;650 | &lt;$50k | HIGH |
| … | … | … | … |

**Base dimension (stable, one row per customer):** `sandbox.bronze.dim_customer_stable`

| c_custkey | c_name | birth_date |
|---|---|---|
| 101 | Smith | 1988-04-02 |
| 102 | Patel | 1979-11-19 |

**② Source (monthly credit bureau feed + new loans):**

| c_custkey | as_of_month | credit_score | income | loan_id | loan_amount |
|---|---|---|---|---|---|
| 101 | 2025-01 | 762 | 120,000 | L-1 | 25,000.00 |
| 101 | 2025-04 | **688** | **85,000** | L-2 | 10,000.00 |
| 102 | 2025-04 | 712 | 70,000 | L-3 | 40,000.00 |

The ETL bins each raw score/income into bands and looks up the matching `profile_sk`.

**③ Fact table after load:** `sandbox.bronze.fact_loans`

| loan_id | c_custkey | profile_sk | loan_date | loan_amount | Profile at loan date |
|---|---|---|---|---|---|
| L-1 | 101 | 1 | 2025-01-15 | 25,000.00 | 750+ / $100k+ / LOW |
| L-2 | 101 | **3** | 2025-04-09 | 10,000.00 | **650-699 / $50k-$99k / MEDIUM** |
| L-3 | 102 | 2 | 2025-04-21 | 40,000.00 | 700-749 / $50k-$99k / LOW |

> Customer `101`'s credit change added **zero rows** to either dimension. The history sits in the fact table's `profile_sk`.

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schemas (Delta Lake SQL)</h4>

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

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-5" label="Type 5">

<h3>Type 5: Mini-Dimension + Pointer to Today (4 + 1)</h3>

:::info[Why Type 5 exists]
Type 4 knows a customer's profile on the day of each loan, but not their profile today: you would have to search the loans for the latest one. Type 5 adds one pointer on the customer row that always shows today's profile.
:::

In standard Type 4, querying a customer's **current** profile requires joining through the fact table or scanning the latest transaction.

* **Gold Standard Example:** **Customer Risk Profile with Outrigger BI Slicing**.
  **SCD Type 5** (4 + 1 = 5) embeds a **Type 1 foreign key** directly inside the base customer table: `current_profile_sk`.
  - Facts capture `profile_sk` valid at loan origination (historical audit).
  - Direct BI queries on `dim_customer_type5` join `current_profile_sk` to `dim_credit_profile` for instantaneous slicing without scanning billions of fact rows.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

The loans keep the profile from their own date. Only the pointer on the customer moves.

![Type 5: the loans point to the profile on the loan date, the customer to the profile today](resources/scd-type5-two-paths.png)

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

Same mini-dimension and fact table as Type 4. The new piece is the outrigger pointer on the customer row.

**① Target before load:** `sandbox.bronze.dim_customer_type5`

| c_custkey | c_name | birth_date | current_profile_sk | last_profile_assessment |
|---|---|---|---|---|
| 101 | Smith | 1988-04-02 | 3 | 2025-04-01 |
| 102 | Patel | 1979-11-19 | 2 | 2025-04-01 |

**② Source (2025-07 credit bureau feed, already binned):**

| c_custkey | as_of_month | profile_sk |
|---|---|---|
| 101 | 2025-07 | **4** |
| 102 | 2025-07 | 2 |

**③ Target after load:**

| c_custkey | c_name | birth_date | current_profile_sk | last_profile_assessment | Action |
|---|---|---|---|---|---|
| 101 | Smith | 1988-04-02 | **4** | **2025-07-01** | ✏️ outrigger overwritten (Type 1) |
| 102 | Patel | 1979-11-19 | 2 | 2025-04-01 | ➖ unchanged |

**What the two queries below return for customer 101's loans (L-1, L-2):**

| Perspective | Join path | L-1 (25,000) bucketed as | L-2 (10,000) bucketed as |
|---|---|---|---|
| Historical | `fact.profile_sk` → profile | LOW | MEDIUM |
| Current | `fact.c_custkey` → `customer.current_profile_sk` → profile | **HIGH** | **HIGH** |

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schema (Delta Lake SQL)</h4>

```sql
CREATE OR REPLACE TABLE sandbox.bronze.dim_customer_type5 (
    c_custkey BIGINT,
    c_name STRING,
    birth_date DATE,
    current_profile_sk BIGINT, -- Type 1 outrigger pointer to dim_credit_profile
    last_profile_assessment TIMESTAMP
) USING DELTA;
```

<h4>Dual-Perspective Analytical Queries</h4>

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

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-6" label="Type 6">

<h3>Type 6: Hybrid (1 + 2 + 3)</h3>

:::info[Why Type 6 exists]
When sales districts are redrawn, managers ask two questions: what did each district sell back then, and what would those sales look like under the new districts? Type 2 answers only the first one easily. Type 6 keeps both answers in the same table.
:::

**SCD Type 6** combines all three foundational patterns (1 + 2 + 3 = 6):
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

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

Three district columns, one job each.

![Type 6: a closed row, a new row, and current_district overwritten on every row](resources/scd-type6-hybrid.png)

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**① Target before load:** `sandbox.bronze.dim_sales_rep_type6`. Sarah has already moved once, from Mid-Atlantic to Northeast.

| rep_sk | rep_id | rep_name | historical_district | current_district | previous_district | effective_start_date | effective_end_date | is_current |
|---|---|---|---|---|---|---|---|---|
| 1 | 42 | Sarah | Mid-Atlantic | Northeast | NULL | 2022-01-01 | 2024-03-01 | false |
| 2 | 42 | Sarah | Northeast | Northeast | Mid-Atlantic | 2024-03-01 | 2999-01-01 | true |

**② Source (incoming batch on 2026-01-01):** `sandbox.ingress.rep_realignments`

| rep_id | rep_name | district |
|---|---|---|
| 42 | Sarah | **Southwest** |

**③ Target after load:**

| rep_sk | rep_id | rep_name | historical_district | current_district | previous_district | effective_start_date | effective_end_date | is_current | Action |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 42 | Sarah | Mid-Atlantic | **Southwest** | NULL | 2022-01-01 | 2024-03-01 | false | ✏️ Type 1 overwrite |
| 2 | 42 | Sarah | Northeast | **Southwest** | Mid-Atlantic | 2024-03-01 | **2026-01-01** | **false** | ✏️ Type 1 overwrite + 🔒 expired (Type 2) |
| **3** | 42 | Sarah | **Southwest** | **Southwest** | **Northeast** | **2026-01-01** | 2999-01-01 | true | 🆕 inserted (Type 2 + Type 3) |

> `historical_district` never changes once written (Type 2). `current_district` is identical on **every** row (Type 1). `previous_district` holds one step back (Type 3).

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schema (Delta Lake SQL)</h4>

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

<h4>PySpark Two-Phase MERGE</h4>

```python
from datetime import datetime
from delta.tables import DeltaTable
from pyspark.sql.functions import col, lit

OPEN_END = datetime(2999, 1, 1)
batch_ts = datetime.now()

ing_df = spark.read.table("sandbox.ingress.rep_realignments")
t6_tbl = DeltaTable.forName(spark, "sandbox.bronze.dim_sales_rep_type6")

# Phase 1: Types 2 and 3 - close the current row, add a new one that remembers the previous district.
# As in Type 2, a changed rep goes in twice: with its key to close, with a NULL key to insert.
current_df = t6_tbl.toDF().where("is_current")
changed_df = (ing_df.alias("src").join(current_df.alias("cur"), "rep_id")
                    .where("NOT (src.district <=> cur.historical_district)")
                    .select("src.*", col("cur.historical_district").alias("previous_district")))

staged_df = (ing_df.withColumn("previous_district", lit(None).cast("string"))
                   .withColumn("merge_key", col("rep_id"))
                   .unionByName(changed_df.withColumn("merge_key", lit(None).cast("bigint"))))

(t6_tbl.alias("tgt")
    .merge(staged_df.alias("src"), "tgt.rep_id = src.merge_key AND tgt.is_current")
    .whenMatchedUpdate(
        condition="NOT (tgt.historical_district <=> src.district)",
        set={"is_current": lit(False), "effective_end_date": lit(batch_ts)})
    .whenNotMatchedInsert(values={
        "rep_id": "src.rep_id",
        "rep_name": "src.rep_name",
        "historical_district": "src.district",
        "current_district": "src.district",
        "previous_district": "src.previous_district",
        "effective_start_date": lit(batch_ts),
        "effective_end_date": lit(OPEN_END),
        "is_current": lit(True)})
    .execute())

# Phase 2: Type 1 - overwrite current_district on every row of the rep
(t6_tbl.alias("tgt")
    .merge(ing_df.alias("src"), "tgt.rep_id = src.rep_id")
    .whenMatchedUpdate(
        condition="NOT (tgt.current_district <=> src.district)",
        set={"current_district": "src.district"})
    .execute())
```

</TabItem>
</Tabs>

</TabItem>
<TabItem value="type-7" label="Type 7">

<h3>Type 7: Two Keys in the Fact Table</h3>

:::info[Why Type 7 exists]
Type 2 needs a date-range join every time someone runs a report, and that is slow on billions of orders. Type 7 does that work once, when the order is loaded, and stores two keys: one for the version back then, one for the customer today.
:::

At petabyte scale (billions of fact records), joining fact tables to Type 2 dimensions with temporal filters (`f.orderdate >= c.effective_start_date AND f.orderdate < c.effective_end_date`) causes massive query latency.

* **Gold Standard Example:** **Omnichannel E-Commerce Fact Mart**.
  The fact table stores **two keys** for the customer dimension:
  1. `customer_historical_sk`: Foreign key joining to the physical Type 2 version row valid at order timestamp (for financial and tax audits).
  2. `c_custkey`: Durable natural key joining directly to a materialized Type 1 current view (`vw_dim_customer_current`) for sub-second executive dashboards.

<Tabs groupId="scd-view">
<TabItem value="how" label="How it works">

The same three orders answer both questions.

![Type 7: one key to all versions for the tax audit, one key to the current view for the dashboard](resources/scd-type7-two-keys.png)

**How the tables connect**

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

</TabItem>
<TabItem value="tables" label="Before → After">
<ScdTables>

**Type 2 dimension (state after customer 101 moved CA → TX on 2025-07-01):** `sandbox.bronze.dim_customer_address`

| customer_sk | c_custkey | c_name | c_state | effective_start_date | effective_end_date | is_current |
|---|---|---|---|---|---|---|
| 1 | 101 | Smith | CA | 2024-01-01 | 2025-07-01 | false |
| 4 | 101 | Smith | TX | 2025-07-01 | 2999-01-01 | true |

**② Source (incoming orders):** `sandbox.ingress.orders`

| orderkey | c_custkey | orderdate | totalprice |
|---|---|---|---|
| 9001 | 101 | 2025-03-15 | 120.00 |
| 9002 | 101 | 2025-06-30 | 85.50 |
| 9003 | 101 | 2025-08-02 | 240.00 |

**③ Fact table after load:** `sandbox.bronze.orders_type7`. The fact ETL resolves the historical SK once, at load time.

| orderkey | customer_historical_sk | c_custkey | orderdate | totalprice | Action |
|---|---|---|---|---|---|
| 9001 | **1** (CA version) | 101 | 2025-03-15 | 120.00 | 🆕 inserted |
| 9002 | **1** (CA version) | 101 | 2025-06-30 | 85.50 | 🆕 inserted |
| 9003 | **4** (TX version) | 101 | 2025-08-02 | 240.00 | 🆕 inserted |

**Type 1 view:** `sandbox.bronze.vw_dim_customer_current` (one row per customer)

| c_custkey | c_name | c_state |
|---|---|---|
| 101 | Smith | TX |

**Both perspectives as plain equi-joins, no date-range predicates:**

| orderkey | Join on `customer_historical_sk` (tax audit) | Join on `c_custkey` (current rollup) |
|---|---|---|
| 9001 | CA | TX |
| 9002 | CA | TX |
| 9003 | TX | TX |

</ScdTables>
</TabItem>
<TabItem value="code" label="Code">

<h4>Target Schemas & View</h4>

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

</TabItem>
</Tabs>

</TabItem>
</Tabs>

---

## Master Comparison Matrix

<ScdTables>

| SCD Type | Rows per Business Key | Storage Overhead | Implementation Complexity | BI Query Performance | Historical Fidelity |
|---|---|---|---|---|---|
| <ScdLink type={0} /> | Exactly 1 | Lowest | Very Low | Maximum | None (Retains initial acquisition snapshot only) |
| <ScdLink type={1} /> | Exactly 1 | Low | Low | Maximum | Zero (Overwrites history in-place) |
| <ScdLink type={2} /> | 1 per change | High | Medium | Medium (Requires date-bounded or `is_current` joins) | 100% Full Auditability |
| <ScdLink type={3} /> | Exactly 1 | Low | Low | High | 1 Step Back Only |
| <ScdLink type={4} /> | 1 in base dim; N in mini-dim | Very Low (Eliminates row explosion) | High (Requires binning logic) | High (Direct FK joins) | High for profiled volatile attributes |
| <ScdLink type={5} /> | 1 in base dim; N in mini-dim | Low | High | Maximum (Direct outrigger join) | Both Current & Historical |
| <ScdLink type={6} /> | 1 per change | High | High (Requires 2-phase merge) | Maximum (Both perspectives built into columns) | Both Current & Historical |
| <ScdLink type={7} /> | 1 per change in T2 | Moderate | High (Fact ETL populates two keys) | Maximum (Direct equi-joins for both perspectives) | Both Current & Historical |

</ScdTables>

---

## Databricks & Delta Lake Best Practices

1. **Deterministic Sentinel End Dates:** Use `2999-01-01` instead of `NULL` for open records. The date filter then needs no `NULL` check: `orderdate >= effective_start_date AND orderdate < effective_end_date`. Avoid `BETWEEN` here: it includes both ends, so an order placed on the day of a change matches two versions and is counted twice.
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
