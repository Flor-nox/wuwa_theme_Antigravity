#!/usr/bin/env bash
set -euo pipefail

THEME_FILTER=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --theme)
      THEME_FILTER="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      echo "Usage: $0 [--theme <plugin-dir-name>]" >&2
      exit 1
      ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
THEMES_ROOT="${REPO_ROOT}/themes"
PLUGINS_ROOT="${HOME}/.gemini/config/plugins"

mkdir -p "${PLUGINS_ROOT}"

FOUND=0
while IFS= read -r manifest; do
  src_dir="$(dirname "${manifest}")"
  if [[ ! -d "${src_dir}/themes" ]]; then
    continue
  fi
  dir_name="$(basename "${src_dir}")"
  if [[ -n "${THEME_FILTER}" && "${dir_name}" != "${THEME_FILTER}" ]]; then
    continue
  fi
  dst_dir="${PLUGINS_ROOT}/${dir_name}"
  mkdir -p "${dst_dir}"
  cp -f "${manifest}" "${dst_dir}/"
  if [[ -f "${src_dir}/README.md" ]]; then
    cp -f "${src_dir}/README.md" "${dst_dir}/"
  fi
  for sub in themes assets; do
    if [[ -d "${src_dir}/${sub}" ]]; then
      rm -rf "${dst_dir}/${sub}"
      cp -R "${src_dir}/${sub}" "${dst_dir}/${sub}"
    fi
  done
  echo "Installed: ${dir_name} -> ${dst_dir}"
  FOUND=1
done < <(find "${THEMES_ROOT}" -type f -name "plugin.json" | sort)

if [[ "${FOUND}" -eq 0 ]]; then
  echo "No matching theme plugin found (theme='${THEME_FILTER}')." >&2
  exit 1
fi

echo ""
echo "Open Antigravity -> Settings > Appearance > Preset (or Customizations) to apply."
