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
  for doc in README.md LICENSE NOTICE THIRD_PARTY_NOTICES.md; do
    if [[ -f "${src_dir}/${doc}" ]]; then
      cp -f "${src_dir}/${doc}" "${dst_dir}/"
    fi
  done
  for sub in themes assets sidecars; do
    if [[ -d "${src_dir}/${sub}" ]]; then
      rm -rf "${dst_dir}/${sub}"
      cp -R "${src_dir}/${sub}" "${dst_dir}/${sub}"
    fi
  done
  if [[ -d "${src_dir}/runtime" ]]; then
    backup_cfg=""
    if [[ -f "${dst_dir}/runtime/config.json" ]]; then
      backup_cfg="$(mktemp)"
      cp -f "${dst_dir}/runtime/config.json" "${backup_cfg}"
    fi
    rm -rf "${dst_dir}/runtime"
    cp -R "${src_dir}/runtime" "${dst_dir}/runtime"
    if [[ -n "${backup_cfg}" ]]; then
      mv -f "${backup_cfg}" "${dst_dir}/runtime/config.json"
    elif [[ -f "${dst_dir}/runtime/config.example.json" ]]; then
      cp -f "${dst_dir}/runtime/config.example.json" "${dst_dir}/runtime/config.json"
    fi
  fi
  echo "Installed: ${dir_name} -> ${dst_dir}"
  FOUND=1
done < <(find "${THEMES_ROOT}" -type f -name "plugin.json" | sort)

if [[ "${FOUND}" -eq 0 ]]; then
  echo "No matching theme plugin found (theme='${THEME_FILTER}')." >&2
  exit 1
fi

echo ""
echo "Open Antigravity -> Settings > Appearance > Preset (or Customizations) to apply."
