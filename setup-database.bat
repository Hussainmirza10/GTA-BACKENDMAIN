@echo off
REM Setup Database Script for Windows
REM This script runs the complete database schema

echo ========================================
echo GTA AUTOS Database Setup
echo ========================================
echo.

REM Database connection details
set DB_HOST=localhost
set DB_PORT=5432
set DB_NAME=GTA
set DB_USER=postgres
set DB_PASSWORD=hussain@123
set SQL_FILE=migrations\complete_schema.sql

echo Connecting to database: %DB_NAME%
echo User: %DB_USER%
echo.

REM Run the SQL file
psql -h %DB_HOST% -p %DB_PORT% -U %DB_USER% -d %DB_NAME% -f %SQL_FILE%

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo Database setup completed successfully!
    echo ========================================
) else (
    echo.
    echo ========================================
    echo Database setup failed!
    echo Please check the error messages above.
    echo ========================================
)

pause

