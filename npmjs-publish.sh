#!/usr/bin/env bash
# 按内部依赖拓扑构建并发布 Vamis 包到 npmjs。
# 用法：
#   NPM_TOKEN=... ./npmjs-publish.sh                  # 全量发布
#   NPM_TOKEN=... ./npmjs-publish.sh sdk              # 自动补未发布的内部依赖
#   NPM_TOKEN=... ./npmjs-publish.sh vamis-sdk @maxid-open/vamis-editor
# 版本以根 package.json 为唯一真源，发布前用 scripts/version.mjs --check 校验固定版本组；
# prerelease 使用首个标识作为 tag（alpha/beta/rc 等），稳定版使用 latest。
# 不要把 token 写进本文件。

set -euo pipefail

INIT_PATH="$(cd "$(dirname "$0")" && pwd)"
PACKAGES_DIR="$INIT_PATH/packages"
NPMJS="https://registry.npmjs.org/"

# 固定顺序就是六个发布包的拓扑序；选择子集时仍按此顺序构建和发布。
ALL_MODULES=(formula core ui vamis sdk editor)
PUBLISH_MODULES=("${ALL_MODULES[@]}")
FULL_PUBLISH=1

usage() {
  cat <<'EOF'
用法：
  NPM_TOKEN=... ./npmjs-publish.sh [模块 ...]
  ./npmjs-publish.sh --help

无参数发布全部六个包。指定模块时，自动补入目标版本尚未发布的内部依赖，
最终顺序固定为：formula -> core -> ui -> vamis -> sdk / editor。

模块名（目录短名、完整包名和简短别名均可）：
  formula       vamis-formula       @maxid-open/vamis-formula
  core          vamis-core          @maxid-open/vamis-core
  ui            vamis-ui            @maxid-open/vamis-ui
  vamis         vamis              @maxid-open/vamis
  sdk           vamis-sdk           @maxid-open/vamis-sdk
  editor        vamis-editor        @maxid-open/vamis-editor

版本与 dist-tag：
  - 根 package.json 的 version 是唯一真源，只接受完整 SemVer 2.0.0。
  - 使用 pnpm version:set <SemVer> 统一根与所有 workspace；发布脚本不修改
    任何 manifest。发布前执行 version.mjs --check，任一版本漂移都会停止。
  - x.y.z-alpha.1 / beta.1 / rc.1 等分别使用 alpha / beta / rc tag（取首个
    prerelease 标识，须为字母开头的合法 npm tag）；稳定版使用 latest。
  - prerelease 不得推导为 latest tag；判断前先移除 build metadata。
  - 当前固定版本组建议按 alpha.N -> beta.N -> rc.N -> 稳定版递进。
  - workspace:* 不改写，由 pnpm publish 转成实际版本。

执行流程：version.mjs --check -> npm whoami -> 依赖闭包与拓扑排序 -> pnpm install ->
pnpm test -> pnpm typecheck -> 选中包已有的 build -> npm pack --dry-run ->
逐包 pnpm publish -> registry 可见性等待 -> dist-tag 设置与校验 -> 最终确认。
已发布版本会跳过重复发布，但仍会补设/修复并校验本次 dist-tag；部分发布后可重入。
npm staged 冲突会打印审批提示。

NPM_TOKEN 使用 maxid-open 组织的 Granular Access Token（Read and write + Bypass 2FA）。
token 只写入 mktemp 创建的临时 npmrc，退出时由 trap 删除，不会打印。
pack 的 --dry-run 只预览产物；脚本其余步骤会执行真实发布。
当前除 @maxid-open/vamis-sdk 外，包入口仍指向 src/*.ts；发布前必须人工核对 pack
输出，发布后按 docs/marketing/05-npm-release.md 做空目录 consumer 验证。
EOF
}

module_dir() {
  case "$1" in
    formula) printf '%s' "vamis-formula" ;;
    core) printf '%s' "vamis-core" ;;
    ui) printf '%s' "vamis-ui" ;;
    vamis) printf '%s' "vamis" ;;
    sdk) printf '%s' "vamis-sdk" ;;
    editor) printf '%s' "vamis-editor" ;;
    *) return 1 ;;
  esac
}

package_name() {
  case "$1" in
    formula) printf '%s' "@maxid-open/vamis-formula" ;;
    core) printf '%s' "@maxid-open/vamis-core" ;;
    ui) printf '%s' "@maxid-open/vamis-ui" ;;
    vamis) printf '%s' "@maxid-open/vamis" ;;
    sdk) printf '%s' "@maxid-open/vamis-sdk" ;;
    editor) printf '%s' "@maxid-open/vamis-editor" ;;
    *) return 1 ;;
  esac
}

package_file() {
  printf '%s/%s/package.json' "$PACKAGES_DIR" "$(module_dir "$1")"
}

package_version() {
  node -e 'process.stdout.write(require(process.argv[1]).version)' "$(package_file "$1")"
}

contains_module() {
  local needle="$1"
  shift
  local item
  for item in "$@"; do
    if [[ "$item" == "$needle" ]]; then
      return 0
    fi
  done
  return 1
}

if [[ $# -eq 1 && ( "$1" == "-h" || "$1" == "--help" ) ]]; then
  usage
  exit 0
fi

if [[ $# -gt 0 ]]; then
  FULL_PUBLISH=0
  PUBLISH_MODULES=()
  for arg in "$@"; do
    case "$arg" in
      formula|vamis-formula|@maxid-open/vamis-formula) name="formula" ;;
      core|vamis-core|@maxid-open/vamis-core) name="core" ;;
      ui|vamis-ui|@maxid-open/vamis-ui) name="ui" ;;
      vamis|@maxid-open/vamis) name="vamis" ;;
      sdk|vamis-sdk|@maxid-open/vamis-sdk) name="sdk" ;;
      editor|vamis-editor|@maxid-open/vamis-editor) name="editor" ;;
      -h|--help)
        usage
        exit 0
        ;;
      *)
        echo "错误：未知模块：$arg" >&2
        echo "可用模块：formula core ui vamis sdk editor（也支持目录短名和完整包名）" >&2
        exit 1
        ;;
    esac
    if [[ "${#PUBLISH_MODULES[@]}" -eq 0 ]] || ! contains_module "$name" "${PUBLISH_MODULES[@]}"; then
      PUBLISH_MODULES+=("$name")
    fi
  done
fi
for command_name in node npm pnpm; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "错误：找不到命令 $command_name" >&2
    exit 1
  fi
done

cd "$INIT_PATH"
echo "==> 检查固定版本组"
node scripts/version.mjs --check
ROOT_VERSION="$(node -e 'process.stdout.write(require(process.argv[1]).version)' "$INIT_PATH/package.json")"
VERSION="$ROOT_VERSION"
VERSION_WITHOUT_BUILD="${ROOT_VERSION%%+*}"
if [[ "$VERSION_WITHOUT_BUILD" == *-* ]]; then
  PRERELEASE="${VERSION_WITHOUT_BUILD#*-}"
  PUBLISH_TAG="${PRERELEASE%%.*}"
  if [[ ! "$PUBLISH_TAG" =~ ^[A-Za-z][A-Za-z0-9-]*$ ]]; then
    echo "错误：无法从 prerelease $PRERELEASE 推导合法 dist-tag；请使用 alpha/beta/rc 等字母开头的标识。" >&2
    exit 1
  fi
  if [[ "$PUBLISH_TAG" == "latest" ]]; then
    echo "错误：prerelease $PRERELEASE 不得使用 latest dist-tag；请改用 alpha/beta/rc/dev 等标识。" >&2
    exit 1
  fi
else
  PUBLISH_TAG="latest"
fi

if [[ -z "${NPM_TOKEN:-}" ]]; then
  echo "请先导出 NPM_TOKEN（Granular Access Token，Read and write + Bypass 2FA，组织 maxid-open）。" >&2
  echo "不要把 token 写进脚本或仓库。" >&2
  exit 1
fi
for name in "${ALL_MODULES[@]}"; do
  if [[ ! -f "$(package_file "$name")" ]]; then
    echo "错误：找不到 $(package_file "$name")" >&2
    exit 1
  fi
done

NPM_USERCONFIG=""
cleanup() {
  if [[ -n "$NPM_USERCONFIG" && -f "$NPM_USERCONFIG" ]]; then
    rm -f "$NPM_USERCONFIG"
  fi
  unset NPM_CONFIG_USERCONFIG npm_config_userconfig npm_config_registry || true
}
trap cleanup EXIT

# 临时 npm 凭证，发完或失败退出均由 trap 删除。
umask 077
NPM_USERCONFIG="$(mktemp "${TMPDIR:-/tmp}/vamis-npmrc.XXXXXX")"
printf '//registry.npmjs.org/:_authToken=%s\nregistry=https://registry.npmjs.org/\n' "$NPM_TOKEN" > "$NPM_USERCONFIG"
export NPM_CONFIG_USERCONFIG="$NPM_USERCONFIG"
export npm_config_userconfig="$NPM_USERCONFIG"
export npm_config_registry="$NPMJS"
npm whoami --userconfig "$NPM_USERCONFIG" --registry "$NPMJS"

is_published() {
  local pkg="$1"
  local expected="$2"
  [[ "$(npm view "${pkg}@${expected}" version --registry "$NPMJS" 2>/dev/null || true)" == "$expected" ]]
}

workspace_dependencies() {
  node - "$(package_file "$1")" <<'NODE'
const fs = require('fs')
const file = process.argv[2]
const data = JSON.parse(fs.readFileSync(file, 'utf8'))
const internal = {
  '@maxid-open/vamis-formula': 'formula',
  '@maxid-open/vamis-core': 'core',
  '@maxid-open/vamis-ui': 'ui',
  '@maxid-open/vamis': 'vamis',
  '@maxid-open/vamis-sdk': 'sdk',
  '@maxid-open/vamis-editor': 'editor'
}
const out = new Set()
for (const section of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
  for (const key of Object.keys(data[section] || {})) {
    if (internal[key]) out.add(internal[key])
  }
}
process.stdout.write([...out].join('\n') + '\n')
NODE
}

# 显式选择的包始终保留；依赖只在目标版本尚未发布时补入，不扩散已发布依赖。
resolve_publish_modules() {
  local changed=1
  local name dep pkg
  while [[ "$changed" -eq 1 ]]; do
    changed=0
    local snapshot=("${PUBLISH_MODULES[@]}")
    for name in "${snapshot[@]}"; do
      while IFS= read -r dep; do
        [[ -n "$dep" ]] || continue
        if contains_module "$dep" "${PUBLISH_MODULES[@]}"; then
          continue
        fi
        pkg="$(package_name "$dep")"
        if ! is_published "$pkg" "$VERSION"; then
          PUBLISH_MODULES+=("$dep")
          changed=1
          echo "==> 依赖 ${pkg}@${VERSION} 尚未发布，自动加入发布集合"
        fi
      done < <(workspace_dependencies "$name")
    done
  done
}

order_publish_modules() {
  local ordered=()
  local name
  for name in "${ALL_MODULES[@]}"; do
    if contains_module "$name" "${PUBLISH_MODULES[@]}"; then
      ordered+=("$name")
    fi
  done
  PUBLISH_MODULES=("${ordered[@]}")
}

resolve_publish_modules
order_publish_modules

if [[ "$FULL_PUBLISH" -eq 1 ]]; then
  echo "==> 全量发布：${PUBLISH_MODULES[*]}"
else
  echo "==> 按指定模块及未发布依赖发布：${PUBLISH_MODULES[*]}"
fi
echo "==> 发布版本：${VERSION}（${PUBLISH_TAG} tag）"

cd "$INIT_PATH"
pnpm install --registry "$NPMJS"
pnpm test
pnpm typecheck

for name in "${PUBLISH_MODULES[@]}"; do
  pkg="$(package_name "$name")"
  if node -e 'const p = require(process.argv[1]); process.exit(p.scripts && p.scripts.build ? 0 : 1)' "$(package_file "$name")"; then
    echo "==> build $pkg"
    pnpm --filter "$pkg" build
  else
    echo "==> skip build ${pkg}（没有 build 脚本）"
  fi
done

# 展示本次实际 npm 产物；源码入口等缺口由发布者按发布文档人工确认。
for name in "${PUBLISH_MODULES[@]}"; do
  pkg="$(package_name "$name")"
  echo "==> npm pack --dry-run $pkg"
  (
    cd "$PACKAGES_DIR/$(module_dir "$name")"
    npm pack --dry-run --registry "$NPMJS"
  )
done

wait_published() {
  local pkg="$1"
  local expected="$2"
  local i=0
  while [[ "$i" -lt 36 ]]; do
    if is_published "$pkg" "$expected"; then
      return 0
    fi
    i=$((i + 1))
    sleep 5
  done
  return 1
}

print_staged_help() {
  local pkg="$1"
  local expected="$2"
  echo "错误：$pkg@$expected 在 npm staged 区，尚未公开。" >&2
  echo "  查看：npx --yes npm@11.15.0 stage list $pkg --registry $NPMJS" >&2
  echo "  批准：npx --yes npm@11.15.0 stage approve <stage-id> --registry $NPMJS" >&2
  echo "  或 npmjs.com → 包页面 → Staged Packages → Approve" >&2
  echo "  不要重复发布同一版本；若 stage list 为空，只能升版本后重发。" >&2
}

dist_tag_version() {
  npm view "$1" "dist-tags.$2" --registry "$NPMJS" 2>/dev/null || true
}

verify_dist_tag() {
  local pkg="$1"
  local expected="$2"
  local tag="$3"
  local actual
  actual="$(dist_tag_version "$pkg" "$tag")"
  if [[ "$actual" != "$expected" ]]; then
    echo "错误：${pkg} 的 ${tag} 标签为 ${actual:-<空>}，期望 ${expected}" >&2
    return 1
  fi
}

ensure_dist_tag() {
  local pkg="$1"
  local expected="$2"
  local tag="$3"
  local actual
  actual="$(dist_tag_version "$pkg" "$tag")"
  if [[ "$actual" != "$expected" ]]; then
    echo "==> 修复 ${pkg} 的 ${tag} 标签：${actual:-<空>} -> ${expected}"
    if ! npm dist-tag add "${pkg}@${expected}" "$tag" --registry "$NPMJS" >/dev/null 2>&1; then
      echo "错误：${pkg}@${expected} 的 ${tag} 标签设置失败" >&2
      return 1
    fi
  fi
  verify_dist_tag "$pkg" "$expected" "$tag"
}

for name in "${PUBLISH_MODULES[@]}"; do
  pkg="$(package_name "$name")"
  ver="$(package_version "$name")"

  if is_published "$pkg" "$ver"; then
    echo "==> skip ${pkg}@${ver}（已发布）"
    ensure_dist_tag "$pkg" "$ver" "$PUBLISH_TAG"
    continue
  fi

  echo "==> publish $pkg@$ver"
  set +e
  publish_out="$(pnpm --filter "$pkg" publish --access public --tag "$PUBLISH_TAG" --no-git-checks --registry "$NPMJS" 2>&1)"
  publish_rc=$?
  set -e
  printf '%s\n' "$publish_out"

  if [[ "$publish_rc" -ne 0 ]]; then
    case "$publish_out" in
      *"previously staged version"*)
        print_staged_help "$pkg" "$ver"
        exit 1
        ;;
    esac
    echo "错误：$pkg@$ver 发布失败（exit ${publish_rc}）" >&2
    exit 1
  fi

  if ! wait_published "$pkg" "$ver"; then
    echo "==> $pkg@$ver 未出现在 packument，使用 --force 重试"
    set +e
    publish_out="$(pnpm --filter "$pkg" publish --access public --tag "$PUBLISH_TAG" --no-git-checks --force --registry "$NPMJS" 2>&1)"
    publish_rc=$?
    set -e
    printf '%s\n' "$publish_out"

    case "$publish_out" in
      *"previously staged version"*)
        print_staged_help "$pkg" "$ver"
        exit 1
        ;;
    esac
    if [[ "$publish_rc" -ne 0 ]] || ! wait_published "$pkg" "$ver"; then
      echo "错误：$pkg@$ver 发布后仍不可见" >&2
      exit 1
    fi
  fi

  ensure_dist_tag "$pkg" "$ver" "$PUBLISH_TAG"
  echo "==> $pkg@$ver 已发布（tag ${PUBLISH_TAG}）"
done

# 最终确认所有选中版本在 npmjs 可见，且本次 dist-tag 均指向目标版本。
for name in "${PUBLISH_MODULES[@]}"; do
  pkg="$(package_name "$name")"
  ver="$(package_version "$name")"
  if ! is_published "$pkg" "$ver"; then
    echo "错误：$pkg@$ver 未出现在 npmjs packument" >&2
    exit 1
  fi
  verify_dist_tag "$pkg" "$ver" "$PUBLISH_TAG"
done

printf '发布完成：%s  version=%s tag=%s\n' "${PUBLISH_MODULES[*]}" "$VERSION" "$PUBLISH_TAG"
echo "后续：在空目录安装实际 npm 包，按 docs/marketing/05-npm-release.md 完成 consumer 验证。"
