@echo off
setlocal
set ROOT=%~dp0
cd /d "%ROOT%"
if not exist .venv python -m venv .venv
call .venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
