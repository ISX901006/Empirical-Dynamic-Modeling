# Databricks notebook source
# MAGIC %md
# MAGIC # EDM Pilot：bronze → silver → gold → CCM
# MAGIC 骨架，尚未在 Databricks 執行過。欄位以 `schema_contract.md` 為準。

# COMMAND ----------

# MAGIC %pip install pyEDM==2.6.0

# COMMAND ----------

dbutils.library.restartPython()

# COMMAND ----------

dbutils.widgets.text("catalog", "edm_pilot")
dbutils.widgets.text("schema", "tainan")
CATALOG = dbutils.widgets.get("catalog")
SCHEMA = dbutils.widgets.get("schema")
RAW = f"/Volumes/{CATALOG}/{SCHEMA}/raw"
SEED, E, LIB_SIZES = 42, 3, [20, 40, 60, 80, 100, 120]


def table(name: str) -> str:
    return f"`{CATALOG}`.`{SCHEMA}`.`{name}`"


# COMMAND ----------

# MAGIC %md
# MAGIC ## Bronze：逐檔讀取，依欄名合併

# COMMAND ----------

from functools import reduce

from pyspark.sql import functions as F

# TODO: 將 repo 的 backend/ 加入 sys.path，直接重用同一份欄位對照，避免兩邊不一致。
from app.analysis.preprocessing import COLUMN_ALIASES


def read_year(year: int):
    name = f"tainan_mosquito_{year}.csv"
    frame = spark.read.csv(f"{RAW}/{name}", header=True, inferSchema=False)
    clean = [column.replace("\ufeff", "").strip() for column in frame.columns]
    return frame.toDF(*[COLUMN_ALIASES[column] for column in clean]).withColumn(
        "source_file", F.lit(name)
    )


bronze = reduce(
    lambda left, right: left.unionByName(right, allowMissingColumns=True),
    [read_year(year) for year in range(2015, 2026)],
)
bronze.write.format("delta").mode("overwrite").saveAsTable(table("bronze_surveys"))
assert spark.table(table("bronze_surveys")).count() == 110_250, "bronze 筆數與驗收值不符"

# COMMAND ----------

# MAGIC %md
# MAGIC ## Silver 與 Gold

# COMMAND ----------

# TODO(silver): 篩選 survey_type = '住宅'，計數欄轉 BIGINT，日期用 try_to_date(…, 'yyyyMMdd')；
#   2015 年 containers_total、positive_total 以戶內加戶外補算；寫入 silver_surveys。
#   驗收值：106,053 筆。
# TODO(gold): 由 silver 加總後計算 pooled BI／HI／CI，右接連續月曆 2015-02 至 2025-11，
#   無調查月份保留 NULL；合併 ERA5 月資料；寫入 gold_monthly。驗收值：130 列。

# COMMAND ----------

# MAGIC %md
# MAGIC ## CCM 與結果寫回

# COMMAND ----------

from app.analysis import edm

monthly = spark.table(table("gold_monthly")).orderBy("month").toPandas()
frame = edm.prepare_frame(monthly, deseasonalized=True)

# TODO(mlflow): with mlflow.start_run(): log_params({"E": E, "seed": SEED, "pyEDM": "2.6.0"})
for variable, column in edm.WEATHER.items():
    curve = edm.cross_map(frame, edm.TARGET, column, E, LIB_SIZES, edm.CCM_SAMPLES)
    test = edm.surrogate_test(frame, column, E)
    display(curve)
    # TODO(delta): 補上 variable、E、deseasonalized、p_value、seed、data_version、computed_at，
    #   寫入 ccm_results。
    # TODO(mlflow): log_metric(f"{variable}_rho", ...)、log_metric(f"{variable}_p", test.p_value)

# TODO(baseline): 執行 app.analysis 的 baseline.rolling_predictions 與 evaluation.score，寫入 baseline_scores。
