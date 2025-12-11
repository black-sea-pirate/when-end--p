# Quick Start Script для when-end
Write-Host "🚀 Запуск when-end проекта..." -ForegroundColor Cyan

# Запуск Docker контейнеров
Write-Host "📦 Запуск Docker контейнеров..." -ForegroundColor Yellow
docker compose up -d

Write-Host "✅ Проект запущен!" -ForegroundColor Green
Write-Host ""
Write-Host "Доступ:" -ForegroundColor Cyan
Write-Host "  Локальный: http://localhost:3000" -ForegroundColor White
Write-Host "  Публичный: https://when-end.forzone.uk" -ForegroundColor White
Write-Host ""
Write-Host "Для остановки: docker compose down" -ForegroundColor Yellow
