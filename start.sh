#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -f node_modules/.installed ]; then
 npm ci
 touch node_modules/.installed
fi
npm run setup
echo 'Open http://localhost:3000 in Chrome or Edge. Keep this terminal open.'
exec npm start
