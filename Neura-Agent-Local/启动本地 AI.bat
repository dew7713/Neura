@echo off
cd /d "%~dp0"
if not defined NEURA_LOCAL_MODEL set "NEURA_LOCAL_MODEL=qwen2.5:3b"
echo Open http://127.0.0.1:8765 after the server starts.
python server.py
pause
