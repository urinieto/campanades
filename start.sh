#!/bin/sh
# Serves the page on this computer only and keeps the screen awake until you press Ctrl+C.
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-2027}"
(sleep 1 && open "http://localhost:$PORT") &
exec caffeinate -di python3 -m http.server "$PORT" --bind 127.0.0.1
