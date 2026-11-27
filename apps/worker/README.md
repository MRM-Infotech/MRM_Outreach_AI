# MRM Outreach AI — Python Worker

## Overview
This service handles:
- Asynchronous website audits using Playwright and BeautifulSoup4
- AI analysis and personalized draft creation via Google Gemini API
- Cross-service background job consumption via Redis Streams

## Setup
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
playwright install chromium
```

## Running the Service
```powershell
uvicorn app.main:app --reload --port 8001
```
