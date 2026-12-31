# GitHub Pages / CI 测试耗时提速报告（2026-12-31）

> 问题：`pnpm test` 太耗时导致 GitHub Pages CI 时间过长。
> 结论：主因不是 pnpm 安装或构建，而是 **单作业串行 `pnpm test` + editor `maxWorkers=2` + `ci.yml` / `pages.yml` 在 `main` push 上重复跑两套全量测试**，部署被 `pnpm test` 阻塞。本次改为**可复用 CI 门禁 + 15 路并行测试矩阵 + `typecheck`/`build` 并行**，保留全部测试与门禁、消除重复执行，并将 Pages 端到端墙钟从「超过 25 分钟仍未部署」压到预期 **约 4–6 分钟**。

## 1. 真实 GitHub Actions 线上证据（API 实采）

仓库 `maxid/vamis`（public，default branch `main`；免费公共仓库 Linux 并发上限 20 个 job）。

通过 GitHub REST API 拉取 `workflow_runs` 与 `jobs`（步骤级 `started_at` / `completed_at`）：

| Run | 提交 | 结果 | `pnpm test` 步时长 | 后续步骤 |
| --- | --- | --- | --- | --- |
| Pages `52136338481`（2026-12-27） | `75174bbb` | 整流成功 **7m27s** | **3m53s**（233s） | typecheck 28s、build 138s、deploy ~8s；当时测试量仅约 3,800 条 |
| Pages `52922302709`（2026-12-31） | `c8d25f89` | cancelled | **跑了 25m49s 仍未结束**，被下一次 push 的 `cancel-in-progress` 取消 | typecheck / build / upload **全部 skipped**，线上未部署 |
| CI `52922302799`（2026-12-31，同一提交） | `c8d25f89` | cancelled | 与 Pages 并发重复跑同一套串行 `pnpm test` | 同样被新 push 取消 |
| Pages `52925630013`（2026-12-31，`717a498c`） | `717a498c` | 检查时 in_progress | 自 `07:44:30Z` 起跑 **>8 分钟仍在 `pnpm test`** | typecheck / build 仍 pending |
| CI `52925629961`（2026-12-31，`717a498c`） | `717a498c` | 检查时 in_progress | 与 Pages 再次并发重复跑 `pnpm test` | typecheck / build 仍 pending |

## 2. 根因分析

1. **根 `pnpm test` 是硬编码串行链**：`version:check && gen-renderer-defs --check && formula test && core test && pro test && editor test && sdk test`。五个包在同一台机器上逐个排队，后置的 editor / SDK 卡住前面的 typecheck、build 和 Pages deploy。
2. **editor 配置锁死 `maxWorkers: 2`**（`packages/vamis-editor/vitest.config.ts`）：
   - 目前 editor 有 **485 个测试文件 / ~1,332 用例**（大量 `happy-dom` 真 VamisEditor 写回 / A/B 往返测试，OpenViking 实测本地 2 workers 需 **13m28s**）。
   - GitHub `ubuntu-latest` 标准 Linux runner 有 **4 vCPU**，锁死 2 workers 等于只用了一半 CPU；加上后面的 SDK（**309 文件 / ~1,934 用例**，OpenViking 2 workers 实测 **5m39s**），串行 `pnpm test` 在 GitHub runner 上膨胀到 **>25 分钟**。
3. **同一次 main push 跑两套全量门禁**：`ci.yml`（`push: branches: [main]`）和 `pages.yml` 同时各执行一遍 `pnpm test`、`pnpm typecheck`、`pnpm build`，双倍 runner 分钟，相互争用账号并发额度。
4. **日志噪音放大耗时**：大量 `[Vue warn]`（如 `$schemaUrl` reserved prop）与逐文件输出刷日志，本地中断测试跑 3 分钟即产生 16MB 日志；OpenViking `验证工具偏好` 与 `test_split_parallel_run` 均记录过滤 Vue warn / 分包长超时并行的必要性。
5. **顺带发现的覆盖遗漏**：`packages/vamis-crypto`（独立 vitest 脚本，`__tests__` 2 文件 17 用例）未列入根 `pnpm test` 的五包串行链，本地/旧 CI 全量跑会漏掉 crypto。

## 3. 本次改动

### 3.1 `.github/workflows/ci.yml`（可复用单一 CI 门禁）

- 触发器改为：`pull_request`（PR 直接跑 CI）+ `workflow_call`（供 Pages 复用）+ `workflow_dispatch`（手动跑）。**移除 `push: [main]`**，避免 push main 时 `CI` 和 `pages` 各跑一遍。
- `workflow_call` 输入：`site_base`（默认 `'/'`，Pages 传 `/<repo>/`）、`upload_pages`（默认 `false`）。
- 作业结构（全部保留原门禁，不删测试）：
  - `guards`：`pnpm install --frozen-lockfile`、`pnpm version:check`、`node scripts/gen-renderer-defs.mjs --check`（对应原根 `pnpm test` 的非 vitest 前置守卫）。
  - `test`（`needs: guards`，`fail-fast: false`，`timeout-minutes: 20`）：**15 个矩阵作业**跑在 15 台独立 runner 上：
    - `formula`（`--maxWorkers=2`）、`core`（`--maxWorkers=4`）、`pro`（`--maxWorkers=4`）、`crypto`（`--maxWorkers=2`）各 1 路；
    - `editor` **8 分片**（`--shard=1/8`…`8/8`，`--maxWorkers=4`）；
    - `sdk` **3 分片**（`--shard=1/3`…`3/3`，`--maxWorkers=4`）。
    - 统一带 `--silent=passed-only --reporter=dot`：失败测试仍输出完整报错，通过测试的海量 console / Vue warn 不再刷屏（Vitest 3.2.7 实测支持）。
  - `typecheck`（独立并行）：`pnpm typecheck`。
  - `build`（独立并行）：`pnpm build`（内含 SDK build + playground build + `preview:size` 体积门禁，`VITE_BASE` 取 `inputs.site_base`）；`upload_pages == true` 时上传 `playground/dist` 为 `github-pages` artifact。
  - `check`（`if: always()`，`needs: [guards, test, typecheck, build]`）：保留 `CI / check` job 名供分支保护使用，四路全 success 才通过。
- 并发核算：峰值同时运行不超过 `15 个 test + 2 个 (typecheck/build) = 17` 个 Linux job < 公共仓库 20 并发上限，不会排队；每个矩阵作业独占一台 4 vCPU runner，不会跨包争抢 CPU 或共享磁盘临时文件。

### 3.2 `.github/workflows/pages.yml`（复用 CI，不再重复跑测试）

- `build` job 改为 `uses: ./.github/workflows/ci.yml`（`site_base: /<repo>/`、`upload_pages: true`）。
- `deploy` 仍 `needs: build` 并执行 `actions/deploy-pages@v4`；只有矩阵测试、`typecheck`、`build`、`preview:size` 全部通过，`build` 调用才会成功并进入部署。
- `concurrency: group: pages` 的 `cancel-in-progress` 保留（新 main push 自动取消旧 Pages 流程）。

### 3.3 根 `pnpm test` 与文档

- 根 `package.json` 的 `pnpm test` 补入 `pnpm --filter @maxid-open/vamis-crypto test`，六个有 `test` 脚本的包全部覆盖；本地默认仍保留串行确定性跑法。
- 更新 `README.md`、`README.en.md`、`AGENTS.md` 的测试包列表与 CI 流程说明。

### 3.4 自动化守卫

新增 `packages/vamis-core/__tests__/ci-workflow.test.ts`（3 条，使用 `yaml` 解析真实 workflow 文件）：

1. 扫描 `packages/*/package.json` 所有带 `test` 脚本的包，断言**根 `pnpm test` 与 CI 矩阵 `filter` 都一个不漏**（防再次出现 crypto 这类漏测），并核对 filter 集合精确相等。
2. 断言同一 filter 不会混跑未分片与分片；每个分片组的索引精确为 `1..N`（完整、不重叠、不重跑）；所有分片 `--maxWorkers` 在 `1..4` 内；测试命令带 `--silent=passed-only`、`--reporter=dot`；`fail-fast: false`。
3. 断言 `ci.yml` 有 `workflow_call` 且不再触发重复 `push` main；`typecheck` / `build` 不依赖 `test`（并行）；`check` 汇总门禁覆盖四路；`pages.yml` 通过 `workflow_call` 调用并上传 artifact，`deploy` 只依赖 `build`。

## 4. 本地与工具验证

- **Vitest `--shard` 参数格式核验**：`pnpm --filter <pkg> test --shard=1/2 --reporter=dot` 实测确认 pnpm 原样把 `--shard=1/2` 传给 `vitest run`（`crypto` 2 文件分片后仅执行 1 文件 10 用例）。
- **轻包实测**（`--silent=passed-only --reporter=dot`）：
  - `formula`：9 文件 185 用例通过，~1.8s；
  - `core`：179 文件 1,616 用例通过，~14.6s；
  - `pro`：42 文件 337 用例通过，~4.9s；
  - `crypto`：2 文件 17 用例通过。
- **分片性能抽样**（本地同时跑一个 editor 分片 + 一个 SDK 分片造成额外 CPU 争抢的保守条件下）：
  - `editor --shard=1/8 --maxWorkers=4`：61 文件 145 用例通过，**92s**；
  - `sdk --shard=1/3 --maxWorkers=4`：103 文件 647 用例通过，**105s**。
- **全量分片覆盖与正确性回归（CI 原始命令参数 `--maxWorkers=4 --silent=passed-only --reporter=dot`）**：
  - editor **8/8 分片全部 exit 0**，合计 **485 文件 / 1,332 用例**，与全量总数完全一致（不重不漏）：
    - `1/8` 145 用例（92s，与 SDK 分片并行抽样时）
    - `2/8` 158 用例（49.1s 纯跑）
    - `3/8` 208 用例（61.5s 纯跑）
    - `4/8` 185 用例（75.3s 纯跑）
    - `5/8` 141 用例（53.0s 纯跑）
    - `6/8` 189 用例（60.7s 纯跑）
    - `7/8` 171 用例（61.1s 纯跑）
    - `8/8` 135 用例（55.4s 纯跑）
    - 纯跑单分片 vitest 耗时均在 **49–75s**（本机 10 核、4 workers）。GitHub 矩阵中每片独占一台 4 vCPU runner（同样 4 workers 不超售 CPU），单分片墙钟预期约 2–4 分钟，低于矩阵作业 20 分钟超时阈值。
  - sdk **3/3 分片全部 exit 0**，合计 **309 文件 / 1,941 用例**；`vitest list --json` 实收测试总数同为 **1,941**（647 + 723 + 571 = 1,941，精确一致）。抽样 `1/3` 用例耗时 103s（与 editor 并行时），其余两片在本地 40-worker 超售干扰下仍 exit 0（307s / 327s，正常独占条件下会显著更快）。
  - 轻量四包原 CI 命令参数实测：`formula` 9 文件 185 用例、`core` **180 文件 1,619 用例**（含新增 `ci-workflow.test.ts` 3 条）、`pro` 42 文件 337 用例、`crypto` 2 文件 17 用例，全部 exit 0。
  - **六包总覆盖合计 5,431 用例**（185 + 1,619 + 337 + 17 + 1,332 + 1,941），分片执行全部覆盖。
  - 说明：本地全量分片验证刻意采用**顺序/低并行度**跑，避免 macOS 机器上同时开 10 个套件造成 40 workers 超售 CPU 导致假超时；GitHub CI 矩阵本身一台 runner 只跑一个分片、且每片 `--maxWorkers=4`，天然无超售。
- **Pages 同参数生产构建**：`VITE_BASE=/vamis/ pnpm build` **exit 0**，生成 252 条静态路由 + `404.html`；`preview:size` 通过（raw `2,204,301 ≤ 2,205,000`、JS `954,370 ≤ 1,000,000`、gzip `512,394 ≤ 520,000`、brotli `399,684 ≤ 410,000`）。
- **actionlint 1.7.7**：对 `.github/workflows/ci.yml` 与 `pages.yml` 静态检查 **0 告警 / 0 错误**（校验 `workflow_call`、输入类型、matrix 表达式、`needs` 引用等）。
- `pnpm typecheck`：**0**；`git diff --check`：通过；`pnpm version:check` 与 `gen-renderer-defs.mjs --check`：通过。

## 5. 上线后注意

1. 合并并 push 到 `main` 后，旧 workflow 文件触发的 `CI`（run `52925629961`，concurrency 组 `ci-CI-refs/heads/main`）不会被新 `pages.yml` 的 `pages` concurrency 组取消；它可能继续在后台跑到旧 `pnpm test` 结束或自行取消，不影响新 `pages.yml` 的部署。首次新流程跑通后即可稳定享受提速。
2. 工作流文件里的分片数（editor 8、sdk 3）如需调整，只改 `ci.yml` matrix `include` 的 `label` 与 `args`；`ci-workflow.test.ts` 会自动检查完整性、不重不漏和 worker 上限。
3. 首次推送后可用 GitHub API 核对新 run 的 `jobs` 步骤时长验证墙钟收益。
