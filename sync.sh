#!/usr/bin/env bash

set -euo pipefail

# This script assumes the target directory is the cwd it was called from.
TARGET_DIR=$(pwd)
SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)

cd "$SCRIPT_DIR"
git checkout main
git pull

cd "$TARGET_DIR"
mkdir -p .claude/rules
cp -R $SCRIPT_DIR/.claude/rules/* .claude/rules
mkdir -p .claude/agents
cp -R $SCRIPT_DIR/.claude/agents/* .claude/agents
mkdir -p .claude/skills
cp -R $SCRIPT_DIR/.claude/skills/* .claude/skills
mkdir -p .claude/scripts
cp -R $SCRIPT_DIR/.claude/scripts/* .claude/scripts
mkdir -p .claude/hooks
cp -R $SCRIPT_DIR/.claude/hooks/* .claude/hooks
cp $SCRIPT_DIR/.claude/settings.json .claude/settings.json
