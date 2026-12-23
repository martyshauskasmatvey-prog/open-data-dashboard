"""Клиент публичного API Open-Meteo с автоматическим оффлайн-фолбэком."""

from __future__ import annotations

import math
from datetime import date, timedelta

import httpx

CITIES: dict[str, dict] = {
    "moscow": {"name": "Москва", "lat": 55.7558, "lon": 37.6173, "base_temp": 4.0},
    "spb": {"name": "Санкт-Петербург", "lat": 59.9311, "lon": 30.3609, "base_temp": 2.5},
    "berlin": {"name": "Берлин", "lat": 52.52, "lon": 13.405, "base_temp": 7.5},
    "tokyo": {"name": "Токио", "lat": 35.6762, "lon": 139.6503, "base_temp": 14.0},
    "nyc": {"name": "Нью-Йорк", "lat": 40.7128, "lon": -74.006, "base_temp": 11.0},
}


def _fallback_weather(city_key: str, days: int) -> dict:
    info = CITIES[city_key]
    today = date.today()
    labels: list[str] = []
    temp_max: list[float] = []
    temp_min: list[float] = []
    precip: list[float] = []
    wind: list[float] = []
    for i in range(days):
        d = today - timedelta(days=days - 1 - i)
        wave = math.sin(i * 0.7) * 4.5 + math.cos(i * 0.35) * 2.0
        labels.append(d.isoformat())
        tmax = round(info["base_temp"] + wave + 3.0, 1)
        tmin = round(info["base_temp"] + wave - 3.5, 1)
        # Добавляем лёгкий выброс для демонстрации детектора аномалий
        if i == days // 2:
            tmax = round(tmax + 9.5, 1)
        temp_max.append(tmax)
        temp_min.append(tmin)
        precip.append(round(max(0.0, math.sin(i * 1.1) * 6.0), 1))
        wind.append(round(8.0 + abs(math.cos(i * 0.6)) * 18.0, 1))
    return {
        "city": city_key,
        "city_name": info["name"],
        "source": "sample-offline",
        "dates": labels,
        "temp_max": temp_max,
        "temp_min": temp_min,
        "precipitation": precip,
        "wind_max": wind,
    }


def fetch_weather(city_key: str, days: int = 14) -> dict:
    if city_key not in CITIES:
        raise KeyError(f"Unknown city: {city_key}")
    days = max(3, min(30, int(days)))
    info = CITIES[city_key]
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": info["lat"],
        "longitude": info["lon"],
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max",
        "past_days": max(0, days - 7),
        "forecast_days": 7,
        "timezone": "auto",
    }
    try:
        resp = httpx.get(url, params=params, timeout=4.0)
        resp.raise_for_status()
        daily = resp.json()["daily"]
        return {
            "city": city_key,
            "city_name": info["name"],
            "source": "open-meteo-live",
            "dates": daily["time"][-days:],
            "temp_max": [float(v) for v in daily["temperature_2m_max"][-days:]],
            "temp_min": [float(v) for v in daily["temperature_2m_min"][-days:]],
            "precipitation": [float(v) for v in daily["precipitation_sum"][-days:]],
            "wind_max": [float(v) for v in daily["windspeed_10m_max"][-days:]],
        }
    except Exception:
        return _fallback_weather(city_key, days)
