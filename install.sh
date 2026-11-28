#!/bin/sh
set -eu
umask 077

usage() {
  echo '用法：./install.sh [--password-file 私有密码文件] [aivis] [voicevox] [nemo] [kokoro]'
  echo '首次默认启动四个引擎。再次运行沿用上次选择。'
}

case ${1-} in --help|-h) usage; exit 0 ;; esac
password_file=
if [ "${1-}" = --password-file ]; then
  [ "$#" -ge 2 ] || { usage >&2; exit 2; }
  case $2 in /*) password_file=$2 ;; *) password_file=$PWD/$2 ;; esac
  shift 2
fi
cd "$(dirname "$0")"
mkdir -p config
for engine in "$@"; do
  case $engine in aivis|voicevox|nemo|kokoro) ;; *) usage >&2; exit 2 ;; esac
done
docker compose version >/dev/null
docker info >/dev/null
if [ ! -f config/site.env ]; then
  docker compose run --rm -T --no-deps --entrypoint sh setup -ec \
    'if test -e /existing/srt.sqlite; then echo "已有站点数据库。请先将备份的 config/site.env 放回原位。" >&2; exit 1; fi'
  if [ -z "${ADMIN_USERNAME:-}" ]; then
    [ -t 0 ] || { echo '自动安装请设置 ADMIN_USERNAME 并指定 --password-file。' >&2; exit 2; }
    printf '管理员用户名（2–32 个字符）：'
    IFS= read -r ADMIN_USERNAME
  fi
  export ADMIN_USERNAME
  initialize() {
    docker compose run --rm -T --no-deps --user "$(id -u):$(id -g)" -e ADMIN_USERNAME setup
  }
  if [ -n "$password_file" ]; then
    initialize < "$password_file"
  else
    [ -t 0 ] || { echo '自动安装请指定 --password-file。' >&2; exit 2; }
    tty_state=$(stty -g)
    trap 'stty "$tty_state"' EXIT
    trap 'exit 1' HUP INT TERM
    stty -echo
    printf '管理员密码（12–128 个字符）：'
    IFS= read -r entered
    printf '\n再次输入密码：'
    IFS= read -r repeated
    stty "$tty_state"
    trap - EXIT HUP INT TERM
    printf '\n'
    [ "$entered" = "$repeated" ] || { echo '两次密码不一致。' >&2; exit 2; }
    printf '%s\n' "$entered" | initialize
    unset entered repeated
  fi
fi

if [ "$#" -eq 0 ]; then
  if [ -s config/engines ]; then
    # Read only our space-separated service list, never execute configuration as shell.
    IFS=' ' read -r choices < config/engines
    set -f
    set -- $choices
  else
    set -- aivis voicevox nemo kokoro
  fi
fi
engine_config=$(mktemp config/.engines.XXXXXX)
selection=$(mktemp config/.selection.XXXXXX)
trap 'rm -f "$engine_config" "$selection"' EXIT
for engine in "$@"; do
  case $engine in
    aivis) printf '%s\n' 'AIVIS_URL=http://aivis:10101' 'AIVIS_CACHE_STATE=/data/aivis-cache' ;;
    voicevox) echo 'VOICEVOX_URL=http://voicevox:50021' ;;
    nemo) echo 'NEMO_URL=http://nemo:50121' ;;
    kokoro) echo 'KOKORO_URL=http://kokoro:10202' ;;
    *) usage >&2; exit 2 ;;
  esac
done > "$engine_config"
printf '%s\n' "$*" > "$selection"
mv "$engine_config" config/engines.env
mv "$selection" config/engines
if docker compose config --services | grep -qx caddy; then set -- "$@" caddy; fi
docker compose up --build --detach --wait web "$@"
docker compose exec -T web node -e 'console.log("网站地址：" + process.env.PUBLIC_ORIGIN)'
