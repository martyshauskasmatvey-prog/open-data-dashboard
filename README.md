# Open Data Dashboard — аналитика открытых данных

[![CI](https://github.com/martyshauskasmatvey-prog/open-data-dashboard/actions/workflows/ci.yml/badge.svg)](.github/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)

![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

Веб-дашборд для анализа и визуализации открытых метеоданных из публичного **Open-Meteo API**
с автоматическим оффлайн-фолбэком, расчётом скользящего среднего, детектором аномалий (z-score)
и экспортом в CSV.

## Возможности

- 🌐 **Публичный API** Open-Meteo (Москва, СПб, Берлин, Токио, Нью-Йорк) — без API-ключа.
- 🔄 **Оффлайн-режим**: при отсутствии сети автоматически отдаётся демонстрационный набор данных.
- 📈 **SVG-графики** без сторонних JS-бандлов: макс/мин температура, скользящее среднее, осадки.
- 🚨 **Детектор аномалий** (|z-score| ≥ 2) с отметками прямо на графике и таблицей.
- ⬇ **Экспорт CSV** одним кликом (`/api/weather/export.csv`).

## Скриншот

![Open Data Dashboard — графики, KPI и детектор аномалий](docs/screenshot.png)

**🌐 Онлайн-демо (автономный режим):** https://martyshauskasmatvey-prog.github.io/open-data-dashboard/

## Запуск

**Windows (one command):** `start-dev.cmd`

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Откройте http://localhost:8000 (Swagger API: http://localhost:8000/docs).

## Тесты

```bash
python -m unittest discover -s tests -v
```

## Roadmap

- [ ] Второй источник открытых данных (качество воздуха / городской транспорт).
- [ ] Сравнение двух городов на одном графике.
- [ ] Кэширование ответов Open-Meteo в Redis/SQLite.

## Лицензия

[MIT](LICENSE).
