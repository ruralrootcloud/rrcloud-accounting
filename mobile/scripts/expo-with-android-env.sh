#!/usr/bin/env bash
# Ensures ANDROID_HOME and PATH are set when Expo is started from a GUI/IDE terminal
# that does not load ~/.bashrc (fixes "Failed to resolve the Android SDK path").
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
cd "$ROOT"
exec npx expo "$@"
