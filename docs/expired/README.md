# 过期文档归档

这里保留已执行的计划、被长期设计取代的阶段规格和当时的调研记录。原文中的未勾选步骤、进度数字和执行命令仅反映当时的状态，不作为当前待办。当前进度见 [CONTEXT](../../CONTEXT.md)，现行设计见[设计索引](../design/README.md)。

## 2026-12-26 归档

### 运行时 P0

首版已交付。现行依据：[运行时与 IR](../superpowers/specs/2026-10-20-vamis-vue3-runtime-design.md)、[运行时语义](../superpowers/specs/2026-10-20-vamis-runtime-semantics-design.md)。

- [运行时与编辑器骨架实施计划](2026-10-20-vamis-p0-runtime-plan.md)

### Select

以 [Select 长期设计](../design/component/form/select.md)为准。表格模式早期记录中待补的虚拟化和 `searchResultMode` 已在后续切片落地。

- [共享能力调研](2026-11-19-amis-select-shared-surface-analysis.md) · [剩余语义完成设计](2026-11-19-vamis-select-completion-design.md)
- [选项增删改事件计划](2026-11-19-vamis-select-options-cud-events-plan.md)
- 表格模式：[设计](2026-11-21-vamis-select-table-mode.md) · [计划](2026-11-21-vamis-select-table-mode-plan.md)
- 级联模式：[设计](2026-11-21-vamis-select-chained-mode.md) · [计划](2026-11-21-vamis-select-chained-mode-plan.md)
- [树形模式计划](2026-11-21-vamis-select-tree-mode-plan.md) · [关联模式计划](2026-11-21-vamis-select-associated-mode-plan.md)

### Spinner

以 [Spinner 长期设计](../design/component/feedback/spinner.md)为准。加载指示器和 Select 宿主集成已完成。

- [完成设计](2026-11-20-vamis-spinner-completion-design.md) · [实施计划](2026-11-20-vamis-spinner-completion-plan.md)

## 归档约定

仅在工作已收口或有明确替代文档时迁入，不按日期批量判定。保留原文件日期，实施计划加 `-plan` 后缀以区分同名规格。迁移时更新入口和相对链接，记录替代依据；仍在使用的契约、验证依据和自动生成目标不迁移。
