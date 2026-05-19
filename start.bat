@echo off
chcp 65001 >nul
echo ========================================
echo   项目管理系统 - 一键启动
echo ========================================
echo.

cd /d "%~dp0"

echo [1/4] 检查后端依赖...
cd backend
pip install -r requirements.txt -q 2>nul
echo       后端依赖就绪

echo [2/4] 检查前端依赖...
cd ..\frontend
call npm install --silent 2>nul
echo       前端依赖就绪

echo [3/4] 构建前端...
call npm run build
echo       前端构建完成

echo [4/4] 启动服务...
cd ..\backend

echo.
echo ========================================
echo   服务已启动！
echo   后端 API: http://localhost:8001
echo   前端页面: http://localhost:3001
echo   默认账号: admin@test.com / admin123
echo ========================================
echo.
echo 按 Ctrl+C 停止服务
echo.

start "后端API" cmd /c "python -m uvicorn app.main:app --host 0.0.0.0 --port 8001"
cd ..\frontend
start "前端Dev" cmd /c "npm run dev -- --port 3001"
