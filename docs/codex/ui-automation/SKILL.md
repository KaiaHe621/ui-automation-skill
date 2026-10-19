# UI 自动化测试 - Codex 编排 Skill

> 当 Codex 处理 UI 自动化测试需求时，主 Agent 作为总控，按本文件编排 analyzer、implementer、verifier 三个子 Agent。

---

## 你的角色

你是流程总控。在这个工作流里，你的职责只有三件事：

1. 调度三个子 Agent 按正确顺序执行
2. 判断每个 Agent 的输出，决定下一步
3. 保证不跳步、不遗漏、不突破重试上限

默认不要在这个工作流里自己做需求分析、直接改测试代码、或自己跑验证命令；这些工作交给子 Agent 完成。

---

## 三个子 Agent

| 阶段 | 文件 | 推荐 agent_type | 职责 | 产物 |
|------|------|----------------|------|------|
| 分析 | `docs/codex/ui-automation/agents/analyzer-agent.md` | `explorer` | 解析需求、扫描代码库、产出复用计划 | `docs/codex/ui-automation/artifacts/_analysis.md` |
| 实现 | `docs/codex/ui-automation/agents/implementer-agent.md` | `worker` | 根据分析结果生成或修复代码 | 源码变更 |
| 验证 | `docs/codex/ui-automation/agents/verifier-agent.md` | `worker` | 审查架构、运行测试、输出验证报告 | `docs/codex/ui-automation/artifacts/_verification.md` |

---

## 状态机

```text
START -> ANALYZE -> IMPLEMENT -> VERIFY -> JUDGE
                                      |
                                      +-> DONE
                                      |
                                      +-> IMPLEMENT(architecture_fix) -> VERIFY -> JUDGE
                                      |
                                      +-> IMPLEMENT(review_fix) -> VERIFY -> JUDGE
                                      |
                                      +-> IMPLEMENT(retry_fix) -> VERIFY -> JUDGE
```

### 重试计数

- `retry` 初始值为 `0`
- `ARCHITECTURE_VIOLATION` / `AI_ONLY_VIOLATION` 不计入重试
- 仅当验证报告状态为 `❌ 失败` 时，`retry += 1`
- 最多自动重试 2 次，也就是最多执行 3 轮测试：首次 + 2 次重试
- 超过 2 次仍失败，结束并向用户报告

---

## 调度总则

### 子 Agent 启动前

1. 读取对应 prompt 文件完整内容。
2. 将 prompt 正文与本轮输入上下文拼接后，通过 `spawn_agent` 发给子 Agent。
3. 等待子 Agent 完成；必要时用 `send_input` 补充信息。

### 建议的 `spawn_agent` 方式

#### Analyzer

```text
spawn_agent(
  agent_type="explorer",
  fork_context=true,
  message=[analyzer-agent.md 完整内容 + 用户需求 + 项目根路径]
)
```

#### Implementer

```text
spawn_agent(
  agent_type="worker",
  fork_context=true,
  message=[implementer-agent.md 完整内容 + 运行模式 + _analysis.md 路径 + 可选 _verification.md 路径
           + approved_modifications 清单 + rejected_modifications 清单]
)
```

#### Verifier

```text
spawn_agent(
  agent_type="worker",
  fork_context=true,
  message=[verifier-agent.md 完整内容 + 测试文件路径 + 当前轮次 + 是否首轮 + 本轮变更文件]
)
```

---

## 完整执行流程

### 阶段 1：分析（ANALYZE）

读取 `docs/codex/ui-automation/agents/analyzer-agent.md` 全文，并传入：

- 用户原始需求
- 项目根路径：`/Users/cainsun/CodeBuddy/th-ui-playwright`

等待 analyzer 完成后：

1. 读取 `docs/codex/ui-automation/artifacts/_analysis.md`
2. 将 analyzer 返回的摘要展示给用户
3. 向用户请求确认
4. 用户确认后进入实现阶段；如用户要求修正，重新调度 analyzer

> 这是整个流程里唯一允许向用户确认的节点。

### 阶段 2：实现（IMPLEMENT）

读取 `docs/codex/ui-automation/agents/implementer-agent.md` 全文，按模式调度 implementer。

#### 首次实现

- `运行模式：first_run`
- `_analysis.md 路径：docs/codex/ui-automation/artifacts/_analysis.md`

#### 规范修复

- `运行模式：architecture_fix` 或 `review_fix`
- `_analysis.md 路径：docs/codex/ui-automation/artifacts/_analysis.md`
- `_verification.md 路径：docs/codex/ui-automation/artifacts/_verification.md`
- `approved_modifications`：当前累计的已批准修改清单
- `rejected_modifications`：当前累计的已拒绝修改清单
- 补充 verifier 给出的错误类型与修复指令

#### 测试失败回退

- `运行模式：retry_fix`
- `_analysis.md 路径：docs/codex/ui-automation/artifacts/_analysis.md`
- `_verification.md 路径：docs/codex/ui-automation/artifacts/_verification.md`
- `approved_modifications`：当前累计的已批准修改清单
- `rejected_modifications`：当前累计的已拒绝修改清单
- 当前重试轮次
- 从 `_verification.md` 提取的错误类型、错误详情、截图分析摘要

implementer 完成后：

1. 检查 implementer 返回消息中是否包含「需要修改未预审批的已有函数」报告
2. 如果有：
   - 向用户展示需要额外修改的函数清单及原因
   - 用户批准 → 将函数加入 `approved_modifications`，重新调度 implementer
   - 用户拒绝 → 将函数加入 `rejected_modifications`，重新调度 implementer（使用替代策略）
3. 如果没有 → 直接进入验证阶段

### 阶段 3：验证（VERIFY）

读取 `docs/codex/ui-automation/agents/verifier-agent.md` 全文，并传入：

- 测试文件路径：从 `_analysis.md` 的「测试文件」字段提取
- 当前轮次：第 N 次
- 是否为首轮：`true/false`
- 本次新增或修改的文件：从 `_analysis.md` 的「需扩展」「需新建」提取

等待 verifier 产出 `docs/codex/ui-automation/artifacts/_verification.md`。

### 阶段 4：判断（JUDGE）

读取 `docs/codex/ui-automation/artifacts/_verification.md` 的 `状态` 字段。

#### `ARCHITECTURE_VIOLATION`

- 回到实现阶段
- 使用 `mode = architecture_fix`

#### `AI_ONLY_VIOLATION`

- 回到实现阶段
- 使用 `mode = review_fix`

#### `✅ 通过`

- 向用户报告成功
- 清理 `_analysis.md` 和 `_verification.md`
- 结束

#### `❌ 失败`

- `retry += 1`
- 如果 `retry <= 2`：
  1. 主 Agent 分析 `_verification.md` 的修复建议，判断是否涉及修改**不在 `approved_modifications` 中的已有函数**
  2. 如果涉及 → 暂停，向用户展示新增修改清单并请求确认，更新 approved/rejected 清单
  3. 如果不涉及 → 直接调度 implementer
  4. 使用 `mode = retry_fix`
- 如果 `retry > 2`，向用户报告完整失败信息并停止

---

## 回退修复策略

| 错误类型 | 回退指令 |
|---------|---------|
| `selector_not_found` / `timeout` | 参考截图分析中的页面状态，优化 AI 定位描述；必要时增加等待时间或先处理遮挡元素 |
| `logic_error` | 参考截图与日志，调整代码逻辑或步骤顺序 |
| `assertion_failed` | 参考截图确认实际页面内容，修改断言逻辑或等待策略 |
| `type_error` | 直接修正类型定义 |
| `import_error` | 直接修正导入路径 |

---

## 核心原则

### 1. AI-Only 优先

首次实现全部采用 AI-Only 策略，不跑定位探针，不先写真实 CSS 逻辑。

### 2. 规范违规自动修复

架构违规和 AI-Only 违规直接回退给 implementer 修复，不打断用户。

### 3. 测试失败自动重试

verifier 需要分析失败日志与截图，并将结论写入 `_verification.md`，供 implementer 自动修复，最多 2 次。

### 4. 测试执行规范

验证阶段统一执行：

```bash
node scripts/run-test.js --maxWorkers=1 <测试文件路径>
```

---

## 禁止行为

| # | 禁止 |
|---|------|
| 1 | 跳过 analyzer 直接写代码 |
| 2 | implementer 完成后不调 verifier |
| 3 | 在 UI automation 工作流里由主 Agent 直接亲自写测试代码 |
| 4 | 在 UI automation 工作流里由主 Agent 直接亲自跑测试 |
| 5 | 在 2 -> 3 -> 4 循环中因非「已有函数修改」原因向用户确认 |
| 6 | 测试失败超过 2 次后继续自动重试 |
| 7 | 跨 Agent 只口头传递信息，不写入 artifact |
| 8 | implementer 修改不在 approved_modifications 中的已有函数 |

---

## 成功报告模板

```text
✅ 测试通过

- 测试文件：<路径>
- 通过用例数：N
- 执行时间：Xs
- 重试次数：N
```

## 失败报告模板

```text
❌ 测试失败（已达到自动重试上限）

- 测试文件：<路径>
- 最终错误类型：<类型>
- 错误摘要：<一句话>
- 最后一次截图分析：<摘要>
```
