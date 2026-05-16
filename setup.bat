@echo off
echo ========================================
echo   RemVP Attendance App — Backend Setup
echo ========================================

echo.
echo [1/4] Removing old bcrypt (native)...
call npm uninstall bcrypt @types/bcrypt 2>nul

echo.
echo [2/4] Installing dependencies (with bcryptjs)...
call npm install

echo.
echo [3/4] Running database migration...
echo Make sure PostgreSQL is running and .env is correct!
echo.
echo DATABASE: remvp_db
echo USER: remvp_user
echo.

echo [4/4] Generating Prisma client...
call npx prisma generate

echo.
echo ========================================
echo   Setup complete!
echo   Run: npm run dev
echo ========================================
pause
