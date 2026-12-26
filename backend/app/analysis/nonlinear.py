"""非線性動態模型：S-map、非線性檢定與樣本外預測。

S-map 對每個狀態做局部加權線性迴歸，theta 控制局部程度：
theta=0 等於一般線性自迴歸；theta>0 較準，才表示動態可能隨狀態改變。
與 pyEDM 的一致性見 tests/test_nonlinear.py。
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from scipy.signal import detrend

from .baseline import MIN_TRAIN_MONTHS
from .edm import SEED, WEATHER, calendar_month, phase_surrogates

THETAS = [0.0, 0.1, 0.3, 0.5, 1.0, 2.0, 3.0, 4.0, 6.0, 8.0]
MAX_E = 6
TEST_E = (2, 3, 4, 5)
MULTIVARIATE_LAGS = 2
NONLINEARITY_SURROGATES = 500
MODELS = {
    "linear_ar": "線性對照（S-map θ=0）",
    "simplex": "Simplex",
    "smap": "S-map",
    "smap_weather": "多變量 S-map＋氣象",
}


def embed(values: np.ndarray, E: int) -> np.ndarray:
    """(時間, E)：目前值與前 E-1 期；不足處為 NaN。"""
    result = np.full((len(values), E), np.nan)
    for lag in range(E):
        result[lag:, lag] = values[: len(values) - lag]
    return result


def distances(points: np.ndarray, library: np.ndarray) -> np.ndarray:
    return np.sqrt(((points[:, None] - library[None]) ** 2).sum(axis=2))


def exclude_neighbors(distance: np.ndarray, radius: int) -> np.ndarray:
    """leave-one-out：排除自身與時間相鄰（座標重疊）的狀態。"""
    row, column = np.indices(distance.shape)
    return np.where(np.abs(row - column) <= radius, np.inf, distance)


def smap_predict(
    library: np.ndarray, target: np.ndarray, points: np.ndarray, distance: np.ndarray, theta: float
) -> np.ndarray:
    """distance 為 inf 的 library 點不參與迴歸。"""
    usable = np.isfinite(distance)
    mean = np.where(usable, distance, 0).sum(axis=1) / usable.sum(axis=1)
    scaled = np.where(usable, distance, 0) / mean[:, None]
    weight = np.where(usable, np.exp(-theta * scaled), 0) ** 2
    design = np.column_stack([np.ones(len(library)), library])
    k = design.shape[1]
    products = (design[:, :, None] * design[:, None, :]).reshape(len(design), -1)
    gram = (weight @ products).reshape(-1, k, k)
    moment = (weight * target) @ design
    # 極小的對角項只防止 theta 很大、有效鄰居太少時矩陣奇異。
    jitter = 1e-12 * np.trace(gram, axis1=1, axis2=2)[:, None, None] * np.eye(k)
    coefficients = np.linalg.solve(gram + jitter, moment[:, :, None])[:, :, 0]
    return coefficients[:, 0] + (coefficients[:, 1:] * points).sum(axis=1)


def simplex_predict(target: np.ndarray, distance: np.ndarray, E: int) -> np.ndarray:
    """最近 E+1 個狀態的指數加權平均。"""
    neighbor = np.argsort(distance, axis=1)[:, : E + 1]
    near = np.take_along_axis(distance, neighbor, axis=1)
    weight = np.exp(-near / np.maximum(near[:, :1], 1e-12))
    return (weight * target[neighbor]).sum(axis=1) / weight.sum(axis=1)


def correlation(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.corrcoef(a, b)[0, 1])


def theta_scan(values: np.ndarray, E: int) -> list[float]:
    """每個 theta 的 leave-one-out 一步預測 rho。"""
    states, target = embed(values, E)[E - 1 : -1], values[E:]
    distance = exclude_neighbors(distances(states, states), E)
    return [
        correlation(smap_predict(states, target, states, distance, theta), target)
        for theta in THETAS
    ]


def nonlinearity_test(values: np.ndarray, E: int) -> dict:
    """delta_rho = 最佳 theta 的 rho 減 theta=0 的 rho，與線性替代序列比較（單尾）。"""
    rho = theta_scan(values, E)
    observed = max(rho) - rho[0]
    surrogates = phase_surrogates(values, NONLINEARITY_SURROGATES, np.random.default_rng(SEED))
    scans = np.array([theta_scan(column, E) for column in surrogates.T])
    null = scans.max(axis=1) - scans[:, 0]
    return {
        "E": E,
        "rho": rho,
        "best_theta": THETAS[int(np.argmax(rho))],
        "delta_rho": observed,
        "p_value": (1 + int((null >= observed).sum())) / (NONLINEARITY_SURROGATES + 1),
        "null_95": float(np.quantile(null, 0.95)),
    }


def nonlinearity_report(anomaly: pd.Series) -> dict:
    """需要連續序列，因此只用缺月之後的區段；另以線性去趨勢檢查穩健性。"""
    start = int(np.flatnonzero(anomaly.isna())[-1]) + 1 if anomaly.isna().any() else 0
    values = anomaly.iloc[start:].to_numpy()
    return {
        "thetas": THETAS,
        "start_index": start,
        "n": len(values),
        "surrogates": NONLINEARITY_SURROGATES,
        "tests": [
            {"detrended": detrended, **nonlinearity_test(series, E)}
            for detrended, series in ((False, values), (True, detrend(values)))
            for E in TEST_E
        ],
    }


def select_E(values: np.ndarray) -> int:
    """訓練期內以 Simplex 的 leave-one-out MAE 選 E。"""
    errors = []
    for E in range(1, MAX_E + 1):
        states, target = training_pairs(embed(values, E), values)
        distance = exclude_neighbors(distances(states, states), E)
        errors.append(np.abs(simplex_predict(target, distance, E) - target).mean())
    return int(np.argmin(errors)) + 1


def select_theta(states: np.ndarray, target: np.ndarray, radius: int) -> float:
    distance = exclude_neighbors(distances(states, states), radius)
    errors = [
        np.abs(smap_predict(states, target, states, distance, theta) - target).mean()
        for theta in THETAS
    ]
    return THETAS[int(np.argmin(errors))]


def training_pairs(states: np.ndarray, values: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(t 的狀態, t+1 的值)，去除含缺值的配對。"""
    current, following = states[:-1], values[1:]
    complete = ~np.isnan(current).any(axis=1) & ~np.isnan(following)
    return current[complete], following[complete]


def training_anomaly(values: pd.Series, month: pd.Series) -> tuple[np.ndarray, pd.Series]:
    """只用訓練期的曆月平均去季節化，避免未來資訊滲入。"""
    means = values.groupby(calendar_month(month)).mean()
    return (values - calendar_month(month).map(means)).to_numpy(), means


def forecast_next(train: pd.DataFrame, next_month: int) -> dict[str, float]:
    anomaly, means = training_anomaly(train["y"], train["month"])
    E = select_E(anomaly)
    states = embed(anomaly, E)
    library, target = training_pairs(states, anomaly)
    point = states[-1:]
    distance = distances(point, library)
    theta = select_theta(library, target, E)

    weather = np.column_stack(
        [training_anomaly(train[c], train["month"])[0] / train[c].std() for c in WEATHER.values()]
    )
    lags = embed(anomaly, MULTIVARIATE_LAGS) / np.nanstd(anomaly)
    joint = np.hstack([lags, weather])
    joint_library, joint_target = training_pairs(joint, anomaly)
    joint_theta = select_theta(joint_library, joint_target, MULTIVARIATE_LAGS)
    predicted = {
        "linear_ar": smap_predict(library, target, point, distance, 0.0)[0],
        "simplex": simplex_predict(target, distance, E)[0],
        "smap": smap_predict(library, target, point, distance, theta)[0],
        "smap_weather": smap_predict(
            joint_library, joint_target, joint[-1:], distances(joint[-1:], joint_library), joint_theta
        )[0],
    }
    # log1p(BI) 不可能為負；各模型使用同一下限。
    seasonal = float(means[next_month])
    return {name: max(0.0, float(value) + seasonal) for name, value in predicted.items()} | {
        "E": E,
        "theta": theta,
        "theta_weather": joint_theta,
    }


def rolling_predictions(monthly: pd.DataFrame) -> pd.DataFrame:
    """與基準模型相同的測試月；E 與 theta 每次只在訓練期內選擇。"""
    data = monthly.assign(y=np.log1p(monthly["BI"])).reset_index(drop=True)
    rows = [
        {
            "month": data["month"].iloc[index],
            **forecast_next(data.iloc[:index], int(calendar_month(data["month"]).iloc[index])),
        }
        for index in range(MIN_TRAIN_MONTHS, len(data))
    ]
    return pd.DataFrame(rows)
