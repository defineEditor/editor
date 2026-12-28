#!/bin/bash
# Starts the built application on macOS as a user does: from Finder, with a file, and quits it.
# usage: macos-smoke.sh <application.app> <define.xml> <folder for the screenshots>
set -euo pipefail
app=$1 xml=$2 shots=$3
name=$(basename "$app" .app)
data="$HOME/Library/Application Support/org.nogi.defineeditor"
mkdir -p "$shots"

running () { pgrep -x define-editor > /dev/null; }
wait_for () { # <seconds> <what> <command...>
    local seconds=$1 what=$2; shift 2
    for _ in $(seq "$((seconds * 2))"); do
        if "$@"; then echo "ok: $what"; return; fi
        sleep .5
    done
    echo "FAILED: $what"; screencapture -x "$shots/failed.png" || true
    exit 1
}
stopped () { ! running; }

codesign --verify --deep --strict "$app"
plutil -lint "$app/Contents/Info.plist"

open "$app"
wait_for 20 "the application starts" running
sleep 10
screencapture -x "$shots/start.png"
running || { echo "FAILED: the application ended by itself"; exit 1; }

open -a "$PWD/$app" "$xml"
sleep 8
screencapture -x "$shots/preview.png"
[ "$(pgrep -x define-editor | wc -l)" -eq 1 ] || { echo "FAILED: not one process"; exit 1; }

# The main window saves the state when it is closed, which Quit has to lead to
rm -f "$data/state.json"
osascript -e "tell application \"$name\" to quit" || echo "quit was answered with a cancellation, as intended"
wait_for 20 "the application quits" stopped
[ -s "$data/state.json" ] || { echo "FAILED: the state was not saved on quitting"; exit 1; }
echo "ok: the state was saved"
