#!/usr/bin/env bash
# Product names belong in runtime configuration (DL-51).
set -euo pipefail
words='lalo|caravan'
files=(. ':!docs' ':!AGENTS.md' ':!.gitignore' ':!public/config.json' ':!scripts/check-names.sh')
found=0
if git grep -nIiE "$words" -- "${files[@]}"; then found=1; else
  status=$?
  if [ "$status" -ne 1 ]; then exit "$status"; fi
fi
if git ls-files -- "${files[@]}" | grep -iE "$words"; then found=1; fi
if [ "$found" -eq 1 ]; then echo "Remove the product name from the lines above." >&2; exit 1; fi
echo "No product name in the code."
