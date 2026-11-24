#!/bin/bash
set -eu

domain="gui/$(id -u)"
for job in local.resume-agent.model-tunnel local.resume-agent.model-relay; do
  if launchctl print "$domain/$job" >/dev/null 2>&1; then
    launchctl bootout "$domain/$job"
  fi
  echo "$job 已关闭"
done
