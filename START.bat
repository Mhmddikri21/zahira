@echo off
cd /d "%~dp0"
title Virtual Outfit Studio
if not exist client\node_modules call npm install --prefix client
if not exist server\node_modules call npm install --prefix server
call npm run build
start "" http://localhost:4000
call npm start
pause
