@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>&1
title Guitar Chord Detection - Запуск

echo.
echo ============================================
echo   Guitar Chord Detection
echo   Распознавание гитарных аккордов
echo ============================================
echo.
echo Этот скрипт запустит приложение автоматически.
echo При первом запуске будут загружены Docker-образы
echo и ML-модель (~150 МБ) - это может занять 5-10 минут.
echo.

:: ========== Шаг 1: Проверка Docker ==========
echo [1/4] Проверка Docker Desktop...
docker --version >nul 2>&1
if %errorlevel% neq 0 goto DOCKER_NOT_FOUND
echo        Docker найден.
echo.
goto CHECK_DAEMON

:DOCKER_NOT_FOUND
echo.
echo [!] Docker Desktop не найден.
echo.
echo     Docker Desktop необходим для запуска приложения.
echo     Попытка автоматической установки через winget...
echo.
winget install Docker.DockerDesktop --accept-source-agreements --accept-package-agreements
if %errorlevel% equ 0 (
    echo.
    echo     Docker Desktop успешно установлен!
    echo     Пожалуйста, перезагрузите компьютер
    echo     и запустите этот скрипт снова.
    echo.
    goto EXIT_PAUSE
)
echo.
echo [!] Автоматическая установка не удалась.
echo     Сейчас откроется страница загрузки Docker Desktop.
echo     Установите Docker Desktop, перезагрузите компьютер
echo     и запустите этот скрипт снова.
echo.
start "" "https://www.docker.com/products/docker-desktop/"
goto EXIT_PAUSE

:: ========== Шаг 2: Проверка демона Docker ==========
:CHECK_DAEMON
echo [2/4] Проверка работы Docker...
docker info >nul 2>&1
if %errorlevel% equ 0 (
    echo        Docker работает.
    echo.
    goto CHECK_COMPOSE
)

echo        Docker установлен, но не запущен.
echo        Запускаю Docker Desktop...

set "DOCKER_EXE="
if exist "C:\Program Files\Docker\Docker\Docker Desktop.exe" (
    set "DOCKER_EXE=C:\Program Files\Docker\Docker\Docker Desktop.exe"
)
if not defined DOCKER_EXE (
    if exist "C:\Program Files\Docker\Docker Desktop\Docker Desktop.exe" (
        set "DOCKER_EXE=C:\Program Files\Docker\Docker Desktop\Docker Desktop.exe"
    )
)
if not defined DOCKER_EXE (
    echo.
    echo [!] Не удалось найти Docker Desktop.
    echo     Запустите Docker Desktop вручную и запустите скрипт снова.
    echo.
    goto EXIT_PAUSE
)

start "" "!DOCKER_EXE!"

echo        Ожидание запуска Docker (до 120 секунд)...
set /a TRIES=0

:WAIT_DOCKER
if !TRIES! geq 24 (
    echo.
    echo [!] Docker не запустился за 120 секунд.
    echo     Запустите Docker Desktop вручную, дождитесь
    echo     полной загрузки и запустите скрипт снова.
    echo.
    goto EXIT_PAUSE
)
timeout /t 5 /nobreak >nul
docker info >nul 2>&1
if %errorlevel% equ 0 (
    echo        Docker запущен и готов к работе!
    echo.
    goto CHECK_COMPOSE
)
set /a TRIES+=1
set /a ELAPSED=TRIES*5
echo        Ожидание... !ELAPSED! сек
goto WAIT_DOCKER

:: ========== Шаг 3: Проверка Docker Compose ==========
:CHECK_COMPOSE
echo [3/4] Проверка Docker Compose...

docker compose version >nul 2>&1
if %errorlevel% equ 0 (
    set "COMPOSE_CMD=docker compose"
    echo        Docker Compose найден.
    echo.
    goto RUN_COMPOSE
)

docker-compose version >nul 2>&1
if %errorlevel% equ 0 (
    set "COMPOSE_CMD=docker-compose"
    echo        Docker Compose найден.
    echo.
    goto RUN_COMPOSE
)

echo.
echo [!] Docker Compose не найден.
echo     Обновите Docker Desktop до последней версии:
echo     https://docs.docker.com/desktop/
echo.
goto EXIT_PAUSE

:: ========== Шаг 4: Запуск приложения ==========
:RUN_COMPOSE
echo [4/4] Запуск приложения...
echo.
echo ============================================
echo   Идёт сборка и запуск контейнеров...
echo   При первом запуске это может занять
echo   5-10 минут (загрузка образов и модели).
echo ============================================
echo.

%COMPOSE_CMD% up --build -d
if %errorlevel% neq 0 (
    echo.
    echo [!] Ошибка при запуске контейнеров.
    echo     Проверьте сообщения об ошибках выше.
    echo.
    goto EXIT_PAUSE
)

echo.
echo Ожидание готовности сервера...
echo (ML-модель загружается при первом запуске, это нормально)
echo.

set /a HEALTH_TRIES=0

:WAIT_HEALTH
if !HEALTH_TRIES! geq 40 (
    echo.
    echo [!] Сервер не стал доступен за 200 секунд.
    echo     Проверьте логи ниже для диагностики.
    echo.
    goto SHOW_LOGS
)
timeout /t 5 /nobreak >nul

%COMPOSE_CMD% ps 2>nul | findstr /i "nginx" | findstr /i "running" >nul 2>&1
if %errorlevel% equ 0 goto READY

set /a HEALTH_TRIES+=1
set /a H_ELAPSED=HEALTH_TRIES*5
echo        Ожидание... !H_ELAPSED! сек
goto WAIT_HEALTH

:READY
echo.
echo ============================================
echo   Приложение запущено!
echo   Открываю браузер: http://localhost
echo ============================================
echo.
start "" "http://localhost"

:SHOW_LOGS
echo Логи приложения (Ctrl+C для выхода):
echo --------------------------------------------
%COMPOSE_CMD% logs -f
goto EXIT_PAUSE

:EXIT_PAUSE
echo.
echo Нажмите любую клавишу для выхода...
pause >nul
exit /b
