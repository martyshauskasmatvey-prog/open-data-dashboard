from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from app.analytics import detect_anomalies, moving_average, summarize, to_csv
from app.data_client import CITIES, fetch_weather

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

app = FastAPI(
    title="Open Data Analytics Dashboard",
    description="Аналитика открытых данных (Open-Meteo API): тренды, скользящее среднее, аномалии, экспорт CSV",
    version="0.1.0",
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "version": "0.1.0"}


@app.get("/api/cities")
def list_cities() -> list[dict]:
    return [{"id": key, "name": info["name"]} for key, info in CITIES.items()]


@app.get("/api/weather")
def weather(
    city: str = Query(default="moscow"),
    days: int = Query(default=14, ge=3, le=30),
    window: int = Query(default=3, ge=1, le=7),
) -> dict:
    if city not in CITIES:
        raise HTTPException(status_code=404, detail="City not found")
    data = fetch_weather(city, days)
    return {
        **data,
        "temp_max_ma": moving_average(data["temp_max"], window),
        "stats": {
            "temp_max": summarize(data["temp_max"]),
            "temp_min": summarize(data["temp_min"]),
            "precipitation": summarize(data["precipitation"]),
            "wind_max": summarize(data["wind_max"]),
        },
        "anomalies": detect_anomalies(data["dates"], data["temp_max"]),
    }


@app.get("/api/weather/export.csv")
def export_csv(
    city: str = Query(default="moscow"),
    days: int = Query(default=14, ge=3, le=30),
) -> PlainTextResponse:
    if city not in CITIES:
        raise HTTPException(status_code=404, detail="City not found")
    data = fetch_weather(city, days)
    csv_text = to_csv(
        data["dates"],
        {
            "temp_max_c": data["temp_max"],
            "temp_min_c": data["temp_min"],
            "precipitation_mm": data["precipitation"],
            "wind_max_kmh": data["wind_max"],
        },
    )
    return PlainTextResponse(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{city}-{days}d.csv"'},
    )


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
