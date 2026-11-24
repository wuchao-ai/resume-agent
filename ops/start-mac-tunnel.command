#!/bin/bash
set -eu

domain="gui/$(id -u)"
for job in local.resume-agent.model-relay local.resume-agent.model-tunnel; do
  if ! launchctl print "$domain/$job" >/dev/null 2>&1; then
    launchctl bootstrap "$domain" "$HOME/.config/resume-agent/$job.plist"
  fi
  launchctl kickstart "$domain/$job"
  launchctl print "$domain/$job" | awk '/^[[:space:]]*state =/ {print job ": " $0; exit}' job="$job"
done
