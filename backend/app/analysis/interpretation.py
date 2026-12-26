"""依 CCM 數值產生保守的解讀文字。"""
from __future__ import annotations

import pandas as pd

LABELS = {"precip": "雨量", "temp": "溫度", "rh": "相對濕度"}
ALPHA = 0.05


def strength(rho: float) -> str:
    if rho < 0.1:
        return "極弱"
    if rho < 0.2:
        return "弱"
    if rho < 0.4:
        return "modest"
    return "中等"


def interpret(
    variable: str, curve: pd.DataFrame, deseasonalized: bool, p_value: float | None
) -> dict[str, str]:
    """回傳 level（warning / neutral / supportive）、title、text。"""
    label = LABELS[variable]
    first, last = curve.iloc[0], curve.iloc[-1]
    correct, reverse = float(last["correct"]), float(last["reverse"])
    shown_correct, shown_reverse = (round(rho, 2) + 0.0 for rho in (correct, reverse))
    values = (
        f"LibSize={int(last['lib_size'])} 時，"
        f"正確方向 ρ={shown_correct:.2f}，反方向 ρ={shown_reverse:.2f}。"
    )

    if not deseasonalized:
        if reverse > correct:
            return {
                "level": "warning",
                "title": "方向反轉，疑似季節同步",
                "text": f"{values}蚊群不可能影響{label}，反方向卻比較高。兩者共享年週期時，"
                "CCM 會把同步誤認為耦合，因此這個結果不能當成因果方向的證據。",
            }
        return {
            "level": "warning",
            "title": "原始資料含共同季節，不宜解讀方向",
            "text": f"{values}雖然正確方向較高，共同年週期仍會同時抬高兩個方向，請改看去季節化結果。",
        }

    if correct <= reverse or correct <= 0:
        return {
            "level": "neutral",
            "title": "方向未獲支持",
            "text": f"{values}正確方向沒有高於反方向，這組設定不提供{label}影響蚊群的證據。",
        }
    converges = correct > float(first["correct"])
    trend = "ρ 隨 LibSize 上升" if converges else "ρ 沒有隨 LibSize 上升，不符合收斂特徵"
    if p_value is None or p_value >= ALPHA or not converges:
        detail = "" if p_value is None else f"替代資料檢定 p={p_value:.3f}。"
        return {
            "level": "neutral",
            "title": "方向與生態預期一致，但訊號不足",
            "text": f"{values}{trend}；訊號強度：{strength(correct)}。{detail}"
            "目前無法與隨機序列清楚區分，不作為因果方向的證據。",
        }
    return {
        "level": "supportive",
        "title": f"方向與生態預期一致，訊號強度：{strength(correct)}",
        "text": f"{values}{trend}，替代資料檢定 p={p_value:.3f}（未做多重比較校正）。"
        "這是因果方向的證據之一，不構成因果證明。",
    }
