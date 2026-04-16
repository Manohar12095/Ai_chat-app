# Infinix AI Assistant - Unified Startup Script
Write-Host "--- Initializing Infinix AI Assistant ---" -ForegroundColor Cyan

# 1. Check for Python
if (!(Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR]: Python not found. Please install Python to run the backend." -ForegroundColor Red
    exit
}

# 2. Install Backend Dependencies
Write-Host "[1/3] Installing dependencies..." -ForegroundColor Yellow
cd backend
python -m pip install -r requirements.txt --quiet
cd ..

# 3. Start Backend in a new window
Write-Host "[2/3] Starting Backend Server (FastAPI)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; python main.py" -WindowStyle Normal

# 4. Launch Frontend
Write-Host "[3/3] Opening Frontend Interface..." -ForegroundColor Yellow
Start-Process "frontend/index.html"

Write-Host "--- Infinix is now online! ---" -ForegroundColor Green
Write-Host "The backend is running in a separate window. You can interact with Infinix in your browser." -ForegroundColor Gray
