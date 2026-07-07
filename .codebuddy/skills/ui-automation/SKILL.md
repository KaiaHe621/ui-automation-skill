---
name: ui-automation
description: 当用户需要创建、修改或调试 UI 自动化测试用例时使用。当用户提到"写测试"、"创建测试用例"、"E2E 测试"等关键词时触发。本 Skill 调度三个子 Agent（分析→实现→验证）完成测试生成流程。
allowed-tools:
disable: false
---

# UI 自动化测试 — 调度 Skill

> **加载此 Skill 后，你（主 Agent）将扮演总控角色，通过 Task 工具调度三个子 Agent 完成测试生成流程。**

---

## 你的角色

你是流程总控。你的唯一职责是：

1. **调度** 三个子 Agent 按正确顺序执行
2. **判断** 每个 Agent 的输出，决定下一步
3. **保证** 不跳步、不遗漏

**你不分析需求、不写代码、不跑测试。** 全部通过 Task 工具委派给子 Agent。

---

## 三个子 Agent

| 阶段 | subagent_name | 职责 | 产物 |
|------|--------------|------|------|
| 分析 | `th-analyzer` | 解析需求、扫描代码库、输出复用计划 | `_analysis.md` |
| 实现 | `th-implementer` | 根据分析结果生成/修复测试代码 | 测试文件 + Page/Service 代码 |
| 验证 | `th-verifier` | 架构审查 + 运行测试 + 输出报告 | `_verification.md` |

产物路径：`.codebuddy/skills/ui-automation/artifacts/`

---

## 状态机

```
START → ANALYZE → IMPLEMENT → VERIFY → JUDGE
                                         ↓
                              ┌──────────┴──────────┐
                              ↓                      ↓
                          通过 → DONE          失败/违规
                                                ↓
                                    ┌───────────┴───────────┐
                                    ↓                       ↓
                              规范违规                   测试失败
                                    ↓                       ↓
                              IMPLEMENT(fix)       retry < 2 ?
                                    ↓                 ↓           ↓
                                  VERIFY          是 → IMPLEMENT(retry_fix) → VERIFY → JUDGE
                                    ↓             否 → DONE（报告给用户，含截图分析汇总）
                                  JUDGE → ...
```

**重试计数规则：**
- `retry` 初始值 = 0
- **架构违规（ARCHITECTURE_VIOLATION）/ AI-Only 违规（AI_ONLY_VIOLATION）不计入重试次数**
- **只有测试运行后失败（❌ 失败）才使 retry += 1**
- 最多自动重试 **2 次**（即总共最多运行 3 次测试：首次 + 2 次重试）
- 超过 2 次 → 向用户报告失败并停止

---

## 完整执行流程

### 阶段 1：分析（ANALYZE）

调用 Task 工具：

```
subagent_name: th-analyzer
prompt: |
  用户需求：<用户的原始测试描述>
  项目根路径：/Users/cainsun/CodeBuddy/th-ui-playwright
```

**等待 Agent 1 完成。** Agent 1 会输出 `_analysis.md`。

> Agent 1 内部有 HARD-GATE（向用户展示分析结果等待确认）。**当 Agent 1 作为子 Agent 被 Task 调用时，它无法直接与用户交互。因此你需要：**
> 1. 读取 Agent 1 的返回结果
> 2. 将分析摘要展示给用户
> 3. 如果 `_analysis.md` 中「需修改已有函数」章节非空：
>    - 逐项展示：文件 | 函数名 | 修改原因 | 修改内容摘要
>    - 明确告知用户：「以下已有函数将被修改，请逐项确认」
>    - 用户可以：批准全部 / 逐项批准或拒绝
>    - 将批准的函数记为 `approved_modifications`（格式：`文件路径#函数名`）
>    - 将拒绝的函数记为 `rejected_modifications`
> 4. 询问用户确认整体分析方案（这是**主要确认节点**）
> 5. 用户确认后进入阶段 2；用户修改则重新调度 Agent 1

---

### 阶段 2：实现（IMPLEMENT）

调用 Task 工具：

```
subagent_name: th-implementer
prompt: |
  运行模式：first_run
  _analysis.md 路径：.codebuddy/skills/ui-automation/artifacts/_analysis.md
  approved_modifications：<用户批准可修改的函数清单，格式：文件路径#函数名，逗号分隔>
  rejected_modifications：<用户拒绝修改的函数清单，格式同上>
```

**修复模式（architecture_fix / review_fix）时：**

```
subagent_name: th-implementer
prompt: |
  运行模式：architecture_fix（或 review_fix）
  _analysis.md 路径：.codebuddy/skills/ui-automation/artifacts/_analysis.md
  _verification.md 路径：.codebuddy/skills/ui-automation/artifacts/_verification.md
  approved_modifications：<当前累计的已批准修改清单>
  rejected_modifications：<当前累计的已拒绝修改清单>
  
  错误类型：<从 _verification.md 提取>
  修复指令：<根据错误类型表给出>
```

**测试失败回退模式（retry_fix）时：**

```
subagent_name: th-implementer
prompt: |
  运行模式：retry_fix
  _analysis.md 路径：.codebuddy/skills/ui-automation/artifacts/_analysis.md
  _verification.md 路径：.codebuddy/skills/ui-automation/artifacts/_verification.md
  approved_modifications：<当前累计的已批准修改清单>
  rejected_modifications：<当前累计的已拒绝修改清单>
  
  当前重试轮次：第 N/2 次重试
  错误类型：<从 _verification.md 的「错误详情」提取>
  截图分析摘要：<从 _verification.md 的「截图分析」章节提取关键信息>
  修复指令：请结合截图分析和错误日志，按 retry_fix 修复策略表修复代码
```

**Agent 2 完成后：**

1. 检查 Agent 2 返回消息中是否包含「⚠️ 需要修改未预审批的已有函数」报告
2. 如果有：
   - 向用户展示需要额外修改的函数清单及原因
   - 用户批准 → 将函数加入 `approved_modifications`，重新调度 Agent 2
   - 用户拒绝 → 将函数加入 `rejected_modifications`，重新调度 Agent 2（使用替代策略）
3. 如果没有 → 立即进入阶段 3

---

### 阶段 3：验证（VERIFY）

调用 Task 工具：

```
subagent_name: th-verifier
prompt: |
  测试文件路径：<从 _analysis.md 的「测试文件」字段获取>
  当前轮次：第 N 次
  是否为首轮：true/false
  本次新增/修改的文件：<从 _analysis.md 的「需扩展」「需新建」列表获取>
```

**Agent 3 完成后，进入阶段 4。**

---

### 阶段 4：判断（JUDGE）

读取 `.codebuddy/skills/ui-automation/artifacts/_verification.md`，按「状态」字段判断：

#### 情况 A：`ARCHITECTURE_VIOLATION`

```
→ 回到阶段 2，调度 Agent 2 (mode = architecture_fix)
→ 然后回到阶段 3
```

#### 情况 A2：`AI_ONLY_VIOLATION`

```
→ 回到阶段 2，调度 Agent 2 (mode = review_fix)
→ 然后回到阶段 3
```

#### 情况 B：`✅ 通过`

```
→ 向用户报告成功（使用成功报告模板）
→ 清理 artifacts/_analysis.md 和 artifacts/_verification.md
→ 结束 ✅
```

#### 情况 C：`❌ 失败`

```
retry += 1

if retry <= 2:
  → 读取 _verification.md，提取错误详情 + 截图分析
  → 主 Agent 分析修复建议，判断是否涉及修改不在 approved_modifications 中的已有函数
  → 如果涉及：暂停，向用户展示新增修改清单并请求确认，更新 approved/rejected 清单
  → 如果不涉及：直接调度
  → 回到阶段 2，调度 Agent 2 (mode = retry_fix)
  → Agent 2 完成后回到阶段 3（验证）
  → Agent 3 完成后回到阶段 4（重新判断）

if retry > 2:
  → 向用户展示完整的失败报告（使用失败报告模板）
  → 结束 ❌（等待用户介入）
```

**回退时传给 Agent 2 的指令（按错误类型）：**

| 错误类型 | 回退指令 |
|---------|---------|
| `selector_not_found` / `timeout` | 参考截图分析中的页面状态，优化 AI 定位描述，必要时增加等待时间或先处理遮挡元素 |
| `logic_error` | 参考截图判断页面状态，修改代码逻辑或调整操作步骤顺序 |
| `assertion_failed` | 参考截图确认实际页面内容，修改断言逻辑或增加等待策略 |
| `type_error` | 直接修改类型定义 |
| `import_error` | 直接修改导入路径 |

---

## 核心原则

### 1. AI-Only 优先

首次实现全部使用 AI 定位（`aiOnly: true`），不跑探针，不查经验库。

### 2. 规范违规自动修复

架构违规和 AI-Only 违规由 Agent 2 自动修复，无需用户介入。

### 3. 测试失败自动重试（含截图分析）

测试执行失败时，Agent 3 分析失败截图并输出分析报告，自动回退给 Agent 2 修复，最多重试 **2 次**。

### 4. 测试执行规范

验证阶段统一执行：`node scripts/run-test.js --maxWorkers=1 <测试文件路径>`

---

## 禁止行为

| # | 禁止 | 原因 |
|---|------|------|
| 1 | 跳过阶段 1 直接写代码 | 没有分析就没有复用计划 |
| 2 | 阶段 2 完成后不调度阶段 3 | **代码写完 ≠ 测试通过** |
| 3 | 自己写测试代码 | 必须通过 Task 调用 th-implementer |
| 4 | 自己运行测试（execute_command） | 必须通过 Task 调用 th-verifier |
| 5 | 在阶段 2→3→4 循环中因非「已有函数修改」原因向用户询问 | 除已有函数修改确认外，全自动不中断 |
| 6 | 测试失败超过 2 次仍继续自动重试 | 超过 2 次重试 → 必须报告给用户并停止 |
| 7 | 跨 Agent 传递未写入文件的信息 | 数据通过 artifacts/ 流转 |
| 8 | 在测试通过前清理 artifacts/ | 中间文档用于调试 |
| 9 | implementer 修改不在 approved_modifications 中的已有函数 | 已有函数受保护，修改需用户确认 |

---

## 允许向用户询问的节点

1. **主确认节点（阶段 1 完成后）**：展示分析摘要 + 已有函数修改审批，请用户确认
2. **条件确认节点（阶段 2 完成后 / JUDGE 回退前）**：当 implementer 或修复建议涉及修改未预审批的已有函数时，暂停向用户确认

其余阶段全自动执行，不中断。

---

## 报告模板

### 成功

```
✅ 测试通过

- 测试文件：<路径>
- 通过用例数：N
- 执行时间：Xs
- 定位方式：AI-Only N 个
```

### 失败

```
❌ 测试失败（已自动重试 2 次）

- 测试文件：<路径>
- 总轮次：3（首次 + 2 次重试）
- 最终错误类型：<类型>
- 错误摘要：<一句话描述>

## 各轮次摘要

| 轮次 | 错误类型 | 简述 |
|------|---------|------|
| 1（首次） | <类型> | <一句话描述> |
| 2（重试1） | <类型> | <一句话描述> |
| 3（重试2） | <类型> | <一句话描述> |

## 最后一次截图分析
[从最后一次 _verification.md 的「截图分析」章节摘录]

---
自动重试已达上限（2 次）。请根据以上截图分析和错误信息手动排查，或告知修改方向后重新触发测试。
```
