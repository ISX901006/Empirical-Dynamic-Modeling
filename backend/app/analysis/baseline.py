"""基準模型：擴張視窗、逐月向前的樣本外預測（預測下一個月）。

除 seasonal_regression 刻意使用當月實際天氣外，所有模型只使用預測當下已知的資料。
"""
from __future__ import annotations

import warnings

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.model_selection import GridSearchCV, TimeSeriesSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from statsmodels.tsa.statespace.sarimax import SARIMAX

from .edm import WEATHER, calendar_month

MIN_TRAIN_MONTHS = 60
SARIMA_ORDER = (1, 0, 0)
SARIMA_SEASONAL_ORDER = (0, 1, 1, 12)
SARIMA_REFIT_MONTHS = 12
RIDGE_ALPHAS = [0.1, 1.0, 10.0, 100.0]
MODELS = {
    "persistence": "Persistence（上個月）",
    "seasonal_naive": "季節 naive（去年同月）",
    "climatology": "氣候平均（歷年同月）",
    "sarima": "SARIMA",
    "ridge": "Ridge 自迴歸",
    "ridge_weather": "Ridge 自迴歸＋上月氣象",
    "seasonal_regression": "季節迴歸＋當月實際氣象",
}


def month_dummies(month: pd.Series) -> np.ndarray:
    return np.eye(12)[calendar_month(month).to_numpy() - 1]


def design_matrix(frame: pd.DataFrame, center: pd.Series, scale: pd.Series) -> np.ndarray:
    """12 個曆月 dummy（不另設截距）加標準化氣象變數。"""
    columns = list(WEATHER.values())
    return np.hstack(
        [month_dummies(frame["month"]), ((frame[columns] - center) / scale).to_numpy()]
    )


def predict_regression(train: pd.DataFrame, test: pd.DataFrame) -> float:
    columns = list(WEATHER.values())
    center, scale = train[columns].mean(), train[columns].std()
    coefficients, *_ = np.linalg.lstsq(
        design_matrix(train, center, scale), train["y"].to_numpy(), rcond=None
    )
    return float((design_matrix(test, center, scale) @ coefficients)[0])


def lagged_features(data: pd.DataFrame, weather: bool) -> pd.DataFrame:
    """曆月、上月與去年同月的值；可加上月氣象。全部在預測當下已知。"""
    angle = 2 * np.pi * calendar_month(data["month"]) / 12
    features = {
        "sin": np.sin(angle),
        "cos": np.cos(angle),
        "lag_1": data["y"].shift(1),
        "lag_12": data["y"].shift(12),
    }
    if weather:
        features |= {f"{c}_lag_1": data[c].shift(1) for c in WEATHER.values()}
    return pd.DataFrame(features)


def predict_ridge(data: pd.DataFrame, features: pd.DataFrame, index: int) -> float:
    """懲罰強度只在訓練期內以時間序列交叉驗證選擇。"""
    train = features.iloc[:index].assign(y=data["y"].iloc[:index]).dropna()
    row = features.iloc[[index]]
    if row.isna().any(axis=None):
        return float("nan")
    search = GridSearchCV(
        make_pipeline(StandardScaler(), Ridge()),
        {"ridge__alpha": RIDGE_ALPHAS},
        cv=TimeSeriesSplit(4),
        scoring="neg_mean_absolute_error",
    )
    search.fit(train[features.columns], train["y"])
    return float(search.predict(row)[0])


def sarima_predictions(y: pd.Series) -> np.ndarray:
    """參數每 12 個月重估一次，期間逐月更新狀態；缺月由 Kalman filter 處理。"""
    predicted = np.full(len(y), np.nan)
    values = y.to_numpy()
    for start in range(MIN_TRAIN_MONTHS, len(y), SARIMA_REFIT_MONTHS):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            fitted = SARIMAX(
                values[:start], order=SARIMA_ORDER, seasonal_order=SARIMA_SEASONAL_ORDER
            ).fit(disp=False)
            for index in range(start, min(start + SARIMA_REFIT_MONTHS, len(y))):
                predicted[index] = fitted.forecast(1)[0]
                fitted = fitted.append(values[index : index + 1], refit=False)
    return predicted


def rolling_predictions(monthly: pd.DataFrame) -> pd.DataFrame:
    """每個測試月只用更早的月份訓練。"""
    data = monthly.assign(y=np.log1p(monthly["BI"])).reset_index(drop=True)
    sarima = sarima_predictions(data["y"])
    plain, with_weather = lagged_features(data, False), lagged_features(data, True)
    last_observed = data["y"].ffill()
    rows = []
    for index in range(MIN_TRAIN_MONTHS, len(data)):
        test, train = data.iloc[[index]], data.iloc[:index].dropna(subset=["y"])
        same_month = train[calendar_month(train["month"]) == calendar_month(test["month"]).iloc[0]]
        rows.append(
            {
                "month": test["month"].iloc[0],
                "actual": test["y"].iloc[0],
                "persistence": last_observed.iloc[index - 1],
                "seasonal_naive": data["y"].iloc[index - 12],
                "climatology": same_month["y"].mean(),
                "sarima": sarima[index],
                "ridge": predict_ridge(data, plain, index),
                "ridge_weather": predict_ridge(data, with_weather, index),
                "seasonal_regression": predict_regression(train, test),
            }
        )
    return pd.DataFrame(rows).dropna()
