#!/bin/sh
# Copy docs/multi-agent-contract.md into every skill that links to it.
# Skills are installed one directory at a time, so each needs its own copy.
# --check: change nothing, exit 1 if a copy is missing or stale.
cd "$(dirname "$0")/.." || exit 1
src=docs/multi-agent-contract.md
rc=0
for f in $(grep -l 'references/multi-agent-contract.md' skills/*/SKILL.md); do
  dst=$(dirname "$f")/references/multi-agent-contract.md
  if [ "$1" = --check ]; then
    cmp -s "$src" "$dst" || { echo "stale: $dst"; rc=1; }
  else
    mkdir -p "$(dirname "$dst")" && cp "$src" "$dst" || rc=1
  fi
done
exit $rc
