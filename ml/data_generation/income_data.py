"""Synthetic hourly gig-income rows for forecasting experiments."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd

INCOME_FEATURES = [
    "hour",
    "dow",
    "platform_code",
    "zone_code",
    "demand_index",
    "prev_hourly_net",
    "active_ratio",
    "deadhead_miles",
    "fuel_price",
    "weather_code",
    "is_holiday",
]
PLATFORMS = ["uber", "lyft", "doordash", "instacart", "amazon_flex"]
ZONES = ["downtown", "airport", "suburb", "campus"]
BASE = {"uber": 22.0, "lyft": 20.0, "doordash": 16.5, "instacart": 15.5, "amazon_flex": 18.0}


def generate_income(n_rows: int = 8000, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    start = datetime(2025, 1, 1, tzinfo=timezone.utc)
    rows = []
    prev = {name: base for name, base in BASE.items()}
    for index in range(n_rows):
        when = start + timedelta(hours=int(index * 1.7))
        platform = PLATFORMS[int(rng.integers(0, len(PLATFORMS)))]
        code = PLATFORMS.index(platform)
        zone = int(rng.integers(0, len(ZONES)))
        hour = int(when.hour)
        dow = int(when.weekday())
        demand = float(rng.uniform(0.2, 1.0))
        if hour in {7, 8, 11, 17, 18, 19}:
            demand = min(1.0, demand + 0.25)
        active = float(np.clip(rng.normal(0.72, 0.08), 0.35, 0.95))
        deadhead = float(np.clip(rng.normal(6, 2.5), 0.5, 18))
        fuel = float(np.clip(rng.normal(3.6, 0.25), 2.8, 4.6))
        weather = int(rng.choice([0, 1, 2], p=[0.72, 0.22, 0.06]))
        holiday = 1 if dow in {5, 6} and rng.random() < 0.08 else 0
        rush = 5.5 if hour in {7, 8, 17, 18, 19} else 0.0
        weekend = 3.0 if dow >= 5 and platform in {"uber", "lyft"} else 0.0
        rain_delivery = -4.5 if weather == 2 and platform == "doordash" else (-1.2 if weather == 1 else 0.0)
        net = (
            BASE[platform]
            + rush
            + weekend
            + 7.0 * demand
            + 4.0 * (active - 0.7)
            - 0.35 * deadhead
            - 1.8 * (fuel - 3.5)
            + rain_delivery
            + (2.0 if holiday else 0.0)
            + float(rng.normal(0, 3.8))
        )
        rows.append(
            {
                "occurred_at": when.isoformat(),
                "platform": platform,
                "zone": ZONES[zone],
                "hour": hour,
                "dow": dow,
                "platform_code": code,
                "zone_code": zone,
                "demand_index": demand,
                "prev_hourly_net": prev[platform],
                "active_ratio": active,
                "deadhead_miles": deadhead,
                "fuel_price": fuel,
                "weather_code": weather,
                "is_holiday": holiday,
                "hourly_net": net,
            }
        )
        prev[platform] = net
    return pd.DataFrame(rows)
