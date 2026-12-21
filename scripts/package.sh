#!/bin/sh
# Builds dist/feed-focus-<version>.zip with only the files the extension needs.
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "require('./manifest.json').version")
out="dist/feed-focus-$version.zip"
mkdir -p dist
rm -f "$out"
zip -rqX "$out" manifest.json icons popup instagram reddit espn youtube -x '*.DS_Store'
echo "$out"
