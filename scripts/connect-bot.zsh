#!/bin/zsh
# Secrets are read locally with echo off, never as command-line arguments.
set -eu
cd "${0:A:h}/.."
if [[ ! -t 0 ]]; then
  print -u2 "Запустите установку в интерактивном Терминале."
  exit 1
fi
read -rs 'tg_token?Токен @VstoreXBot из BotFather (ввод скрыт) → '
print
read -rs 'sb_pat?Временный Supabase Access Token (ввод скрыт) → '
print
printf '%s\n%s\n' "$tg_token" "$sb_pat" | node scripts/connect-bot.mjs
