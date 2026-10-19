# Project Instructions

## UI Automation Skill

当用户要求创建、修改、修复或调试 UI 自动化测试时，必须走 `docs/codex/ui-automation/` 下的三 Agent 流水线，而不是由主 Agent 直接完成全部实现。

触发场景包括但不限于：
- 写 Playwright / Vitest / E2E UI 测试
- 为目标网站补充测试覆盖
- 根据自然语言步骤生成 UI 自动化脚本
- 修复现有 UI 自动化测试

### 入口文件

- 主编排说明：`docs/codex/ui-automation/SKILL.md`
- 分析 Agent：`docs/codex/ui-automation/agents/analyzer-agent.md`
- 实现 Agent：`docs/codex/ui-automation/agents/implementer-agent.md`
- 验证 Agent：`docs/codex/ui-automation/agents/verifier-agent.md`

### 强制执行规则

1. 主 Agent 先读取 `docs/codex/ui-automation/SKILL.md`，再按其中状态机执行。
2. 主 Agent 必须按顺序调度 3 个子 Agent：`analyzer -> implementer -> verifier`。
3. 调度方式使用多 Agent 工具链：`spawn_agent`、`wait_agent`、`send_input`。
4. 主 Agent 在该工作流中不直接承担需求分析、测试实现、测试执行；这些工作默认交给对应子 Agent。
5. 主要确认节点：analyzer 输出摘要之后、implementer 开始之前（包含已有函数修改审批）。
6. 条件确认节点：当 implementer 或 retry_fix 需要修改未预审批的已有函数时，暂停向用户确认。
7. artifacts 固定使用 `docs/codex/ui-automation/artifacts/`。
8. `ARCHITECTURE_VIOLATION` 和 `AI_ONLY_VIOLATION` 不计入重试；仅测试执行失败计入重试。
9. 测试失败最多自动重试 2 次；超过后停止并向用户报告。
10. implementer 禁止修改不在 `approved_modifications` 清单中的已有函数。

### 推荐的 Agent 类型

- analyzer: `explorer`
- implementer: `worker`
- verifier: `worker`

### 调度约束

- 调度前先读取对应 agent prompt 文件全文，并把全文连同本轮上下文一并发给子 Agent。
- implementer 与 verifier 的上下文传递以 artifact 文件为准，不要只靠主 Agent 口头转述。
- 若用户显式要求使用这套 UI automation skill，多 Agent 流程优先于通用单 Agent 实现方式。
