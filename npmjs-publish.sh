#!/usr/bin/env bash
# 按内部依赖拓扑构建并发布 Vamis 包到 npmjs（默认）或 npm 私服。
# 用法：
#   NPM_TOKEN=... ./npmjs-publish.sh                  # 全量发布到 npmjs
#   NPM_TOKEN=... ./npmjs-publish.sh sdk              # 自动补未发布的内部依赖
#   NPM_TOKEN=... ./npmjs-publish.sh vamis-sdk @maxid-open/vamis-editor
#   ./npmjs-publish.sh --private                     # 发布到本地私服（默认 http://localhost:4873/）
#   ./npmjs-publish.sh --private --overwrite         # 私服同版本覆盖重发（本地验证迭代）
#   ./npmjs-publish.sh --registry http://localhost:4873/
# 版本以根 package.json 为唯一真源，发布前用 scripts/version.mjs --check 校验固定版本组；
# prerelease 使用首个标识作为 tag（alpha/beta/rc 等），稳定版使用 latest。
# 不要把 token 写进本文件。

set -euo pipefail

INIT_PATH="$(cd "$(dirname "$0")" && pwd)"
PACKAGES_DIR="$INIT_PATH/packages"
NPMJS="https://registry.npmjs.org/"
DEFAULT_PRIVATE_REGISTRY="http://localhost:4873/"

# 固定顺序就是六个发布包的拓扑序；选择子集时仍按此顺序构建和发布。
ALL_MODULES=(formula core ui vamis sdk editor)
PUBLISH_MODULES=("${ALL_MODULES[@]}")
FULL_PUBLISH=1

usage() {
  cat <<'EOF'
用法：
  NPM_TOKEN=... ./npmjs-publish.sh [选项] [模块 ...]
  ./npmjs-publish.sh --private [选项] [模块 ...]
  ./npmjs-publish.sh --help

无参数发布全部六个包。指定模块时，自动补入目标版本尚未发布的内部依赖，
最终顺序固定为：formula -> core -> ui -> vamis -> sdk / editor。

发布目标与选项：
  --private            发布到私服，地址取 PRIVATE_NPM_REGISTRY，默认 http://localhost:4873/
  --registry <URL>     发布到指定 registry（初始值也可取环境变量 NPM_REGISTRY；多个目标参数后指定者生效）
  --overwrite          目标版本已存在时先 unpublish 该版本再重发（仅限非 npmjs 私服）
  --skip-checks        跳过 pnpm test / pnpm typecheck（仅限非 npmjs 私服，version 检查仍执行）
  -h, --help           显示本帮助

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
pnpm test -> pnpm typecheck（私服可加 --skip-checks 跳过这两项）-> 选中包已有的 build ->
npm pack --dry-run -> 逐包 pnpm publish -> registry 可见性等待 -> dist-tag 设置与校验 -> 最终确认。
已发布版本会跳过重复发布（私服可加 --overwrite 覆盖），但仍会补设/修复并校验本次 dist-tag；
部分发布后可重入。npm staged 冲突会打印审批提示（仅 npmjs）。

凭证：
  - npmjs：必须提供 NPM_TOKEN（maxid-open 组织的 Granular Access Token，Read and write + Bypass 2FA）。
  - 私服/自定义 registry：优先使用 NPM_TOKEN（如已设置）；未设置时回退到本机已有 npm 登录态
    （~/.npmrc 中对应 registry 的 _authToken）。未登录时可执行：
      npm login --auth-type=legacy --registry http://localhost:4873/
    首次使用会创建账号（Verdaccio 默认开放前 1000 个本地用户注册）。
  - token 只写入 mktemp 创建的临时 npmrc（保留原 ~/.npmrc 其它配置并覆盖目标 registry），
    退出时由 trap 删除，不会打印，也不要把 token 写进脚本或仓库。

pack 的 --dry-run 只预览产物；脚本其余步骤会执行真实发布。
当前除 @maxid-open/vamis-sdk 外，包入口仍指向 src/*.ts；发布前必须人工核对 pack
输出。npmjs 发布后按 docs/marketing/05-npm-release.md 做空目录 consumer 验证；
私服源码包在消费方 Vite 中需将 @maxid-open/* 加入 optimizeDeps.exclude。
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

TARGET_REGISTRY_INPUT="${NPM_REGISTRY:-}"
PRIVATE_REGISTRY_URL="${PRIVATE_NPM_REGISTRY:-$DEFAULT_PRIVATE_REGISTRY}"
OVERWRITE=0
SKIP_CHECKS=0
MODULE_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --private|--private-registry)
      TARGET_REGISTRY_INPUT="$PRIVATE_REGISTRY_URL"
      shift
      ;;
    --registry)
      if [[ $# -lt 2 || -z "${2:-}" ]]; then
        echo "错误：--registry 需要一个非空 URL 参数" >&2
        exit 1
      fi
      TARGET_REGISTRY_INPUT="$2"
      shift 2
      ;;
    --registry=*)
      TARGET_REGISTRY_INPUT="${1#*=}"
      if [[ -z "$TARGET_REGISTRY_INPUT" ]]; then
        echo "错误：--registry 参数不能为空" >&2
        exit 1
      fi
      shift
      ;;
    --overwrite)
      OVERWRITE=1
      shift
      ;;
    --skip-checks)
      SKIP_CHECKS=1
      shift
      ;;
    --)
      shift
      while [[ $# -gt 0 ]]; do
        MODULE_ARGS+=("$1")
        shift
      done
      ;;
    -*)
      echo "错误：未知选项：$1" >&2
      exit 1
      ;;
    *)
      MODULE_ARGS+=("$1")
      shift
      ;;
  esac
done

TARGET_REGISTRY="${TARGET_REGISTRY_INPUT:-$NPMJS}"
if [[ "$TARGET_REGISTRY" != http://* && "$TARGET_REGISTRY" != https://* ]]; then
  echo "错误：registry 必须以 http:// 或 https:// 开头：$TARGET_REGISTRY" >&2
  exit 1
fi
if [[ "$TARGET_REGISTRY" != */ ]]; then
  TARGET_REGISTRY="$TARGET_REGISTRY/"
fi

is_npmjs_target() {
  [[ "$TARGET_REGISTRY" == "$NPMJS" ]]
}

if is_npmjs_target; then
  if [[ "$OVERWRITE" -eq 1 ]]; then
    echo "错误：--overwrite 仅允许用于私服/非 npmjs 目标，禁止用于 npmjs。" >&2
    exit 1
  fi
  if [[ "$SKIP_CHECKS" -eq 1 ]]; then
    echo "错误：--skip-checks 仅允许用于私服/非 npmjs 目标，npmjs 发布必须通过全部检查。" >&2
    exit 1
  fi
fi

if [[ "${#MODULE_ARGS[@]}" -gt 0 ]]; then
  FULL_PUBLISH=0
  PUBLISH_MODULES=()
  for arg in "${MODULE_ARGS[@]}"; do
    case "$arg" in
      formula|vamis-formula|@maxid-open/vamis-formula) name="formula" ;;
      core|vamis-core|@maxid-open/vamis-core) name="core" ;;
      ui|vamis-ui|@maxid-open/vamis-ui) name="ui" ;;
      vamis|@maxid-open/vamis) name="vamis" ;;
      sdk|vamis-sdk|@maxid-open/vamis-sdk) name="sdk" ;;
      editor|vamis-editor|@maxid-open/vamis-editor) name="editor" ;;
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

if is_npmjs_target && [[ -z "${NPM_TOKEN:-}" ]]; then
  echo "请先导出 NPM_TOKEN（Granular Access Token，Read and write + Bypass 2FA，组织 maxid-open）。" >&2
  echo "发布到私服请使用 --private 或 --registry <URL>，私服可使用本机已登录的 npm 凭证。" >&2
  echo "不要把 token 写进脚本或仓库。" >&2
  exit 1
fi
for name in "${ALL_MODULES[@]}"; do
  if [[ ! -f "$(package_file "$name")" ]]; then
    echo "错误：找不到 $(package_file "$name")" >&2
    exit 1
  fi
done

ORIGINAL_USERCONFIG="${npm_config_userconfig:-${NPM_CONFIG_USERCONFIG:-$HOME/.npmrc}}"
NPM_USERCONFIG=""
cleanup() {
  if [[ -n "$NPM_USERCONFIG" && -f "$NPM_USERCONFIG" ]]; then
    rm -f "$NPM_USERCONFIG"
  fi
  unset NPM_CONFIG_USERCONFIG npm_config_userconfig npm_config_registry || true
}
trap cleanup EXIT

# 临时 npm 凭证，发完或失败退出均由 trap 删除；保留原 npmrc 中的既有登录态等配置。
umask 077
NPM_USERCONFIG="$(mktemp "${TMPDIR:-/tmp}/vamis-npmrc.XXXXXX")"
if [[ -f "$ORIGINAL_USERCONFIG" ]]; then
  grep -v -E '^[[:space:]]*registry[[:space:]]*=' "$ORIGINAL_USERCONFIG" > "$NPM_USERCONFIG" || true
fi
printf 'registry=%s\n' "$TARGET_REGISTRY" >> "$NPM_USERCONFIG"
if [[ -n "${NPM_TOKEN:-}" ]]; then
  AUTH_PREFIX="$(node -e 'const u = new URL(process.argv[1]); const p = u.pathname.endsWith("/") ? u.pathname : u.pathname + "/"; process.stdout.write("//" + u.host + p)' "$TARGET_REGISTRY")"
  printf '%s:_authToken=%s\n' "$AUTH_PREFIX" "$NPM_TOKEN" >> "$NPM_USERCONFIG"
fi
export NPM_CONFIG_USERCONFIG="$NPM_USERCONFIG"
export npm_config_userconfig="$NPM_USERCONFIG"
export npm_config_registry="$TARGET_REGISTRY"
if ! npm whoami --userconfig "$NPM_USERCONFIG" --registry "$TARGET_REGISTRY"; then
  echo "错误：目标 registry（$TARGET_REGISTRY）身份校验失败。" >&2
  if ! is_npmjs_target; then
    echo "请先登录私服（首次执行会自动注册账号）：npm login --auth-type=legacy --registry $TARGET_REGISTRY" >&2
    echo "或通过 NPM_TOKEN=<token> 传入私服凭证。" >&2
  fi
  exit 1
fi
echo "==> 发布目标 registry：${TARGET_REGISTRY}（whoami 通过）"

is_published() {
  local pkg="$1"
  local expected="$2"
  [[ "$(npm view "${pkg}@${expected}" version --registry "$TARGET_REGISTRY" 2>/dev/null || true)" == "$expected" ]]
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
if [[ "$SKIP_CHECKS" -eq 1 ]]; then
  echo "==> 跳过 pnpm test / pnpm typecheck（--skip-checks，仅限私服验证）"
else
  pnpm test
  pnpm typecheck
fi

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
    npm pack --dry-run --registry "$TARGET_REGISTRY"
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
  npm view "$1" "dist-tags.$2" --registry "$TARGET_REGISTRY" 2>/dev/null || true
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
    if ! npm dist-tag add "${pkg}@${expected}" "$tag" --registry "$TARGET_REGISTRY" >/dev/null 2>&1; then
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
    if [[ "$OVERWRITE" -eq 1 ]]; then
      echo "==> overwrite：先 unpublish ${pkg}@${ver}"
      npm unpublish "${pkg}@${ver}" --force --registry "$TARGET_REGISTRY"
      i=0
      while is_published "$pkg" "$ver" && [[ "$i" -lt 15 ]]; do
        i=$((i + 1))
        sleep 1
      done
      if is_published "$pkg" "$ver"; then
        echo "错误：${pkg}@${ver} unpublish 后仍可见，无法覆盖" >&2
        exit 1
      fi
    else
      echo "==> skip ${pkg}@${ver}（已发布）"
      if ! is_npmjs_target; then
        echo "    提示：私服已有同版本；本地改了代码想覆盖重发请加 --overwrite，或先 pnpm version:set 升版本。"
      fi
      ensure_dist_tag "$pkg" "$ver" "$PUBLISH_TAG"
      continue
    fi
  fi

  echo "==> publish $pkg@$ver"
  set +e
  publish_out="$(pnpm --filter "$pkg" publish --access public --tag "$PUBLISH_TAG" --no-git-checks --registry "$TARGET_REGISTRY" 2>&1)"
  publish_rc=$?
  set -e
  printf '%s\n' "$publish_out"

  if [[ "$publish_rc" -ne 0 ]]; then
    case "$publish_out" in
      *"previously staged version"*)
        if is_npmjs_target; then
          print_staged_help "$pkg" "$ver"
        fi
        exit 1
        ;;
    esac
    echo "错误：$pkg@$ver 发布失败（exit ${publish_rc}）" >&2
    exit 1
  fi

  if ! wait_published "$pkg" "$ver"; then
    if ! is_npmjs_target; then
      echo "错误：$pkg@$ver 发布后未在目标 registry（$TARGET_REGISTRY）出现" >&2
      exit 1
    fi
    echo "==> $pkg@$ver 未出现在 packument，使用 --force 重试"
    set +e
    publish_out="$(pnpm --filter "$pkg" publish --access public --tag "$PUBLISH_TAG" --no-git-checks --force --registry "$TARGET_REGISTRY" 2>&1)"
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

# 最终确认所有选中版本在目标 registry 可见，且本次 dist-tag 均指向目标版本。
for name in "${PUBLISH_MODULES[@]}"; do
  pkg="$(package_name "$name")"
  ver="$(package_version "$name")"
  if ! is_published "$pkg" "$ver"; then
    echo "错误：$pkg@$ver 未出现在目标 registry（$TARGET_REGISTRY）packument" >&2
    exit 1
  fi
  verify_dist_tag "$pkg" "$ver" "$PUBLISH_TAG"
done

printf '发布完成：%s  version=%s tag=%s registry=%s\n' "${PUBLISH_MODULES[*]}" "$VERSION" "$PUBLISH_TAG" "$TARGET_REGISTRY"
if is_npmjs_target; then
  echo "后续：在空目录安装实际 npm 包，按 docs/marketing/05-npm-release.md 完成 consumer 验证。"
else
  cat <<EOF
私服使用：在消费项目的 .npmrc 加入 @maxid-open:registry=${TARGET_REGISTRY}，再安装所需 @maxid-open/* 包。
注意：源码入口包在 Vite 消费方需加入 optimizeDeps.exclude（@maxid-open/*），并安装 tailwindcss 与 tw-animate-css 以处理 styles.css。
EOF
fi
