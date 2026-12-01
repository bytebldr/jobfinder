@echo off
echo Starting JobScrap v0.5.0 Direct Career API on Port 8000...
cd /d "%~dp0jobscrap"
python -m uvicorn api:app --host 0.0.0.0 --port 8000 --reload
pause
