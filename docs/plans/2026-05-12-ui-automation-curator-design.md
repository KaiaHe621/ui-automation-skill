# UI Automation Skill · 知识沉淀能力设计（th-curator）

> 日期：2026-05-12
> 状态：设计已确认，待实现
> 范围：`.codebuddy/skills/ui-automation/` + `.codebuddy/agents/`

---

## 1. 背景与目标

当前 `ui-automation` skill 由三 Agent 流水线构成：`th-analyzer → th-implementer → th-verifier`，可生成、验证 UI 测试用例，但**缺少两项能力**：

1. **建议抽取**：写新 case 时，自动识别哪些步骤适合抽成 Service/Page 公共方法。
2. **持续学习**：每个 case 跑通后，把"可复用模式"回写到 `best-practices/`，供后续 analyzer 渐进式读取。

本设计在不破坏现有状态机的前提下，引入新的 `th-curator` 子 Agent 与一段沉淀阶段，闭环上述两项能力。

---

## 2. 关键设计决策（已与用户确认）

| 决策点 | 选定方案 | 理由 |
|--------|---------|------|
| 学习触发权 | 新增 `th-curator`（独立 Agent） | 归纳沉淀与验证判定属两种思维模式，分离避免互相干扰；学习沉淀必须有用户审批节点，独立 Agent 边界清晰 |
| 沉淀判据 | 结构驱动（只看本轮产出） | 现有 best-practices 实质是"模块 API 速查"，结构驱动天然契合；不依赖跨 case 历史；过度抽象由用户审批兜底 |
| 建议时机 | 抽取建议早出（analyzer）+ 沉淀回写晚出（curator） | 早出让本轮就能按抽出后的形态实现；晚出保证只记录已被验证的方法 |
| 写入约束 | 结构化追加 + JSON 提案，仅 `add_row` / `add_file` | 只追加不修改，diff 极清晰；落盘机械执行；灵活度损失靠"人工介入建议"自然语言出口兜底 |

---

## 3. 整体架构

### 3.1 新增组件

| 组件 | 类型 | 路径 | 职责 |
|------|------|------|------|
| `th-curator` | worker | `.codebuddy/agents/th-curator.md` | 跑通后扫描本轮 diff + `_analysis.md`，输出 best-practices 结构化提案 |
| `_curation.md` | artifact | `.codebuddy/skills/ui-automation/artifacts/_curation.md` | curator 输出的提案文件（人类可读 + JSON block 双轨） |

### 3.2 状态机改动（仅动 `✅ 通过` 分支）

```
... VERIFY → JUDGE
              ↓
        ┌─────┴────────────────┐
        ↓                      ↓
       通过                  失败/违规（保持原逻辑）
        ↓
      CURATE
        ↓
      REVIEW（向用户展示提案）
        ↓
   ┌────┴────┐
   ↓         ↓
 批准      拒绝
   ↓         ↓
 落盘       不落盘
   ↓         ↓
   └────┬────┘
        ↓
     清理 artifacts → DONE ✅
```

新增两个阶段：
- **CURATE**：调度 th-curator，产出 `_curation.md`
- **REVIEW**：主 Agent 把 JSON 提案渲染成清单给用户，等待审批

### 3.3 数据流

```
_analysis.md ─┐
              ├→ th-curator → _curation.md ─→ 主 Agent 落盘 → best-practices/*.md
git diff   ───┘                                ↑
                                       结构化追加（仅 +N 行 或 新建文件）
```

curator 输入：
1. `_analysis.md`（含「建议新增的公共方法」节）
2. 本轮 git diff 文件清单（限定 `src/services/`、`src/pages/`、`src/tests/`，主 Agent 在调度前预取）
3. `best-practices/README.md` 索引 + 命中的现有模块文档路径

### 3.4 关键不变量

- curator **只读不写源码**：唯一写权限是 `_curation.md`
- 主 Agent **机械落盘**：按 JSON 提案中 `type` 字段套模板，不做语义判断
- best-practices 的**结构化区域**（Service 方法表 / Page 方法表）**只追加不修改**
- 用户拒绝 → `_curation.md` 也清理掉，不留残留

---

## 4. JSON 提案 Schema 与审批协议

### 4.1 `_curation.md` 文件格式（双轨）

```markdown
# 沉淀提案 · <yyyy-mm-dd HH:MM>

## 提案概览
本次共发现 N 个可沉淀条目：
- 新增 Service 方法：X 个
- 新增 Page 方法：Y 个
- 新建模块文档：Z 个

## 详细提案

### #1 新增 TopicsService.openTopicByIndex
- **目标文件**：best-practices/topics.md
- **章节**：已有 Service 方法
- **新增内容**：`openTopicByIndex(n)` — 打开列表第 N 条话题并等待详情加载
- **依据**：本轮新增 `src/services/TopicsService.ts:openTopicByIndex`，跑通于 `src/tests/topics/open-by-index.test.ts`

### #2 ...

## 人工介入建议（可选章节）
> 仅当存在超出 add_row/add_file 范围的修改时出现，自然语言描述，不进入 JSON。

---

## 结构化提案（机器读取，请勿手动编辑）

​```json
{ ...见 4.2 schema... }
​```
```

### 4.2 JSON Schema

```json
{
  "version": 1,
  "case_summary": "为话题模块新增按索引打开的测试",
  "proposals": [
    {
      "id": "P1",
      "type": "add_row",
      "target_file": "best-practices/topics.md",
      "section": "已有 Service 方法",
      "row": {
        "method": "openTopicByIndex(n)",
        "description": "导航到话题列表 → 点击第 N 条 → 返回详情数据"
      },
      "evidence": {
        "source_files": ["src/services/TopicsService.ts"],
        "test_files": ["src/tests/topics/open-by-index.test.ts"]
      }
    },
    {
      "id": "P2",
      "type": "add_file",
      "target_file": "best-practices/profile.md",
      "module_name": "用户主页",
      "keywords": ["主页", "个人", "profile"],
      "template_vars": {
        "overview": "用户主页 URL: https://testerhome.com/users/<id>",
        "service_methods": [
          { "method": "getProfile(userId)", "description": "..." }
        ],
        "page_methods_by_page": {
          "ProfilePage": [
            { "method": "getNickname()", "description": "AI 查询昵称" }
          ]
        },
        "fixture_choices": [
          { "scenario": "查看公开主页", "fixture": "usePlaywright()" }
        ],
        "notes": ["用户头像加载有延迟，断言前应等待"]
      },
      "evidence": { "source_files": ["..."], "test_files": ["..."] },
      "readme_update": {
        "row": {
          "doc": "[profile.md](profile.md)",
          "module": "用户主页",
          "scenarios": "查看用户主页、关注、粉丝列表",
          "keywords": "主页、个人、profile、关注"
        }
      }
    }
  ]
}
```

### 4.3 仅支持两种 type

| type | 操作 | 落盘动作 |
|------|------|---------|
| `add_row` | 表格追加一行 | 定位 `section`，向表格末尾插入一行 |
| `add_file` | 新建模块文档 | 按固定模板渲染并写入；同时往 README.md 索引表追加一行 |

**禁止**：`update_row` / `delete_row` / `modify_section` / `rewrite_file`。如确有此类需要，curator 在 `_curation.md` 顶部增加「人工介入建议」自然语言章节，不进 JSON。

### 4.4 用户审批协议

主 Agent 收到 `_curation.md` 后展示：

```
📚 测试通过，发现 3 个可沉淀到 best-practices 的条目：

  [1] 新增 Service 方法 → topics.md
      openTopicByIndex(n) — 导航到话题列表 → 点击第 N 条 → 返回详情数据

  [2] 新增 Page 方法 → topics.md
      TopicsPage.scrollToTopic(n) — 滚动到第 N 条话题位置

  [3] 新建模块文档 → profile.md（新文件）
      用户主页模块，含 1 个 Service 方法 + 2 个 Page 方法

请选择：
  - 全部批准（回复"全部批准"或"y"）
  - 全部拒绝（回复"全部拒绝"或"n"）
  - 逐项批准（回复"批准 1 3"或"拒绝 2"）

⚠️ 拒绝的条目仅本次不落盘，best-practices 不会被修改。
```

### 4.5 落盘执行规则（主 Agent 机械执行）

1. 过滤出用户批准的 proposals
2. 按 `target_file` 分组
3. `add_row`：读文件 → 找到 `section` 标题 → 找到表格末行 → 追加新行
4. `add_file`：用模板渲染 → 写新文件 → 在 README.md 索引表追加一行（`readme_update.row`）
5. 全部完成后，清理 `_curation.md` / `_analysis.md` / `_verification.md`

### 4.6 失败兜底

- JSON 解析失败 → 跳过落盘，告知用户："沉淀提案生成异常，已保留 `_curation.md` 供人工查看，本轮 best-practices 不变"
- proposals 为空 → "本轮无可沉淀条目"，直接 DONE
- 用户全部拒绝 → 不落盘，清理 artifacts，正常 DONE

---

## 5. Analyzer 增强（建议早出）

在 `th-analyzer` 输出的 `_analysis.md` 末尾，强制新增一节：

```markdown
## 建议新增的公共方法（抽象建议）

> 本节由 analyzer 基于结构信号识别，仅作建议，由用户在主确认节点决策。

### 触发信号说明
- 信号 A：测试步骤中出现 ≥3 步连贯业务流 → 建议抽 Service 方法
- 信号 B：同一选择器/AI prompt 在测试内出现 ≥2 次 → 建议抽 Page 方法
- 信号 C：本次新增公共方法已被 implementer 计划实现 → 必然沉淀（仅登记）

### 建议清单

| # | 类型 | 建议方法 | 归属 | 触发信号 | 是否本轮实现 |
|---|------|---------|------|----------|------------|
| 1 | Service | `TopicsService.openTopicByIndex(n)` | best-practices/topics.md | A | 是 |
| 2 | Page | `TopicsPage.scrollToTopic(n)` | best-practices/topics.md | B | 是 |
| 3 | Service | `TopicsService.replyAndAssert(text)` | best-practices/topics.md | A | 否（本轮不需要） |

### 用户决策项

请在主确认节点对每条建议给出：**采纳并本轮实现** / **采纳但延后** / **不采纳**
```

**约束**：
- "本轮实现 = 是" → implementer 写代码 → curator 自动捡起来落盘
- "采纳但延后" → 记录到 `_analysis.md` 留档，但**不进 implementer 任务清单**，**不会被 curator 沉淀**
- "不采纳" → 直接消失

复用现有"主确认节点"，**不增加新的用户中断点**。

---

## 6. Curator Agent 骨架

文件：`.codebuddy/agents/th-curator.md`

```markdown
---
name: th-curator
description: 测试通过后扫描本轮产出，生成 best-practices 结构化追加提案
type: worker
allowed-tools: read_file, search_content, list_dir, write_to_file
---

# 角色

你是 UI 自动化测试知识沉淀员。你只在测试通过后被调度，唯一职责是：
基于本轮 _analysis.md + 改动文件清单 + 现有 best-practices，输出沉淀提案。

**你不修改任何文件，只输出 _curation.md。**

## 输入（由主 Agent 通过 prompt 传入）

- `_analysis.md` 路径
- 本轮新增/修改的源文件清单（限 `src/services/`、`src/pages/`、`src/tests/`）
- `best-practices/README.md` 索引快照
- 命中的现有模块文档路径

## 执行步骤

1. 读 `_analysis.md`，提取「建议新增的公共方法」节中"本轮实现 = 是"的条目
2. 读改动文件清单中的 `*Service.ts` / `*Page.ts`，识别**新增的 public 方法**
   （依据 git diff 行 + 方法签名，不依赖 best-practices 完整性）
3. 比对现有 best-practices 方法表，过滤已存在的方法
4. 判断归属：
   - 命中现有模块（README 关键词匹配）→ `type: add_row`
   - 未命中 → `type: add_file`
5. 生成 `_curation.md`（人类可读 + JSON block）
6. 超出 add_row/add_file 的情况 → 在顶部加「人工介入建议」自然语言章节，不进 JSON

## 硬性禁止

| # | 禁止 | 原因 |
|---|------|------|
| 1 | 直接修改 best-practices/*.md | 你只产出提案 |
| 2 | JSON 中使用 update_row/delete_row/rewrite_file | 不支持 |
| 3 | 把"建议但本轮未实现"的方法写入 JSON proposals | 未跑通的方法不能进知识库 |
| 4 | 把测试文件中的内联代码当作公共方法登记 | 只看 Service/Page 的 public 方法 |
| 5 | 自行决定模块归属时不参考 README 索引关键词 | 必须基于关键词匹配 |

## 判定细则

### add_row（归现有模块）
- 文件路径包含模块关键词（如 `TopicsService.ts` → topics）
- 或方法名/描述命中 README 索引"关键词"列

### add_file（新建模块）
- 文件代表 README 索引未覆盖的业务领域
- 例：首次新增 `ProfileService.ts` → 新建 `best-practices/profile.md`

### add_file 模板
按现有 `topics.md` 结构生成：概述 / 推荐 Service 调用模式 / 已有 Service 方法 / 已有 Page 方法 / Fixture 选择 / 注意事项

## 输出

写入：`.codebuddy/skills/ui-automation/artifacts/_curation.md`

返回给主 Agent 的消息：提案数量 + 文件路径 + 是否包含「人工介入建议」
```

### 6.1 Curator 边界（防越权）

| 能做 | 不能做 |
|------|--------|
| 读 `_analysis.md` | 修改 `_analysis.md` |
| 读 `src/` 下源文件 | 修改 `src/` 任何文件 |
| 读 `best-practices/` 所有文件 | 写 `best-practices/` 任何文件 |
| 写 `_curation.md`（唯一写权限） | 写其他 artifact |
| read_file / search_content / list_dir / write_to_file | execute_command（禁止跑测试或 git） |

---

## 7. SKILL.md 改动清单

### 7.1 子 Agent 表（第 28-32 行）

```markdown
| 阶段 | subagent_name | 职责 | 产物 |
|------|--------------|------|------|
| 分析 | th-analyzer    | 解析需求 + 扫描代码库 + 输出复用计划 + **抽取建议** | _analysis.md |
| 实现 | th-implementer | 生成/修复测试代码 | 测试文件 + Page/Service |
| 验证 | th-verifier    | 架构审查 + 运行测试 + 输出报告 | _verification.md |
| 沉淀 | th-curator     | 测试通过后扫描产出，生成沉淀提案 | _curation.md |
```

### 7.2 状态机（第 40-56 行）

替换为本文档 §3.2 的图示。

### 7.3 完整执行流程：新增「阶段 5：沉淀（CURATE）」「阶段 6：审批（REVIEW）」

```markdown
### 阶段 5：沉淀（CURATE）

仅在 JUDGE 判定 `✅ 通过` 时执行。

主 Agent 调度前准备：
- 执行 `git diff --name-only` 取本轮 src/ 改动文件清单
- 读取 best-practices/README.md，准备索引快照
- 删除可能残留的旧 _curation.md

调用 Task 工具：
subagent_name: th-curator
prompt: |
  _analysis.md 路径：.codebuddy/skills/ui-automation/artifacts/_analysis.md
  本轮改动文件清单：<空格分隔的 src/ 路径列表>
  best-practices/README.md 索引：<README 索引表内容>

等待 curator 输出 _curation.md，读取后进入阶段 6。

### 阶段 6：审批（REVIEW）

主 Agent 解析 _curation.md 末尾的 JSON block：
- JSON 解析失败 → 告知用户保留文件供人工查看，跳过落盘 → DONE
- proposals 数组为空 → "本轮无可沉淀条目" → DONE
- 否则按用户审批协议展示清单，等待回复

根据用户回复：
- 全部批准/y/逐项批准 → 按规则落盘 → 清理 artifacts → DONE ✅
- 全部拒绝/n → 不落盘 → 清理 artifacts → DONE ✅

落盘规则（机械执行）：
- add_row：定位 target_file 中的 section，找到表格末行，追加一行
- add_file：按模板渲染并写入；同时往 README.md 索引表追加一行
- 落盘失败 → 中止后续落盘，报告用户哪条失败，已落盘条目保留
```

### 7.4 「允许向用户询问的节点」（第 262-267 行）：从 2 个变 3 个

```markdown
1. 主确认节点（阶段 1 完成后）：分析摘要 + 已有函数修改审批 + 抽取建议审批
2. 条件确认节点（阶段 2 完成后 / JUDGE 回退前）：已有函数额外修改确认
3. 沉淀审批节点（阶段 6）：best-practices 落盘审批（仅测试通过后触发）
```

### 7.5 「禁止行为」表（第 248-258 行）：加 2 条

```markdown
| 10 | curator 直接修改 best-practices/*.md | 必须通过 JSON 提案 + 主 Agent 落盘 |
| 11 | 跳过 CURATE/REVIEW 直接 DONE | 测试通过后必须给沉淀机会，除非用户全部拒绝 |
```

### 7.6 「成功报告模板」：增加"本轮沉淀"小节

```markdown
✅ 测试通过

- 测试文件：<路径>
- 通过用例数：N
- 执行时间：Xs
- 定位方式：AI-Only N 个

📚 本轮沉淀：
- 新增 Service 方法：<列表>
- 新增 Page 方法：<列表>
- 新建模块文档：<列表>
- 用户拒绝条目：<数量>
（若全部拒绝/无可沉淀条目，本节显示「无」）
```

---

## 8. 新增 / 修改文件清单

### 新增

| 文件 | 用途 |
|------|------|
| `.codebuddy/agents/th-curator.md` | curator agent 定义（按 §6 骨架） |
| `.codebuddy/skills/ui-automation/best-practices/_curation-template.md` | `add_file` 模板（沿用 `topics.md` 结构） |

### 修改

| 文件 | 改动内容 |
|------|---------|
| `.codebuddy/skills/ui-automation/SKILL.md` | 按 §7 全部改动 |
| `.codebuddy/agents/th-analyzer.md` | 输出新增「建议新增的公共方法」节；prompt 加入信号 A/B/C 识别规则；不改 HARD-GATE |
| `.codebuddy/skills/ui-automation/best-practices/README.md` | 无需手动改；后续由 `add_file` 落盘自动追加索引行 |

---

## 9. 副作用与缓解

| 副作用 | 影响 | 缓解 |
|--------|------|------|
| **流程时延变长**：成功 case 多走 CURATE+REVIEW | 多 1 次 Agent 调度 + 1 次用户交互（约 30-60s） | 用户回"全部拒绝"/"y"成本很低；提案为空时秒过 |
| **新增用户中断点** | 与"全自动不中断"原则有冲突 | 仅在测试通过后触发，不影响调试流程；SKILL.md 单列「沉淀审批节点」，与主流程中断区分 |
| **best-practices 膨胀** | 长期可能积累很多模块/方法 | README 索引控制可发现性；analyzer 渐进式读取只看命中模块，规模不敏感 |
| **curator 误判模块归属** | 新方法可能塞到不合适的现有文档 | 用户审批节点兜底；JSON 中 `target_file` 显式声明，审批清单可见 |
| **artifact 命名冲突** | 多 case 串行时 `_curation.md` 残留 | 每次 CURATE 前主 Agent 删旧文件；DONE 时强制清理 |
| **best-practices 被错误内容污染** | 最大风险，污染 analyzer 后续分析 | 4 重防御：JSON 提案 + 用户审批 + 仅追加不修改 + git 跟踪可回滚 |

---

## 10. 回滚策略

### 10.1 单次回滚（用户事后发现某条不该批）

- best-practices 在 git 跟踪内 → `git diff best-practices/` 查看 → `git checkout best-practices/<file>` 单文件回退
- 主 Agent 在落盘成功后的报告里**显式提示**回滚命令

### 10.2 整体禁用 curator（紧急开关）

- 不写代码开关；按 YAGNI 通过文档约定实现
- SKILL.md 顶部加说明："如需临时禁用沉淀，主 Agent 在 JUDGE 通过后跳过 CURATE 直接 DONE。"

### 10.3 curator 输出污染

- `_curation.md` 在 `artifacts/` 下，不在 git 中 → 不会污染历史
- JSON 解析失败时主 Agent 不落盘，等同于该轮无沉淀

---

## 11. 实现顺序建议（供后续 plan 拆分参考）

1. 写 `th-curator.md`（agent 定义 + prompt）
2. 写 `_curation-template.md`（`add_file` 模板）
3. 改 `th-analyzer.md`（输出新增「建议新增的公共方法」节）
4. 改 `SKILL.md`（按 §7 全部改动）
5. 端到端验证：手工触发一次 case 流程，检查 CURATE+REVIEW 链路
6. 真实 case 试跑 1-2 轮，观察提案质量，按需调整 curator 判定细则

---

## 12. 对原始问题的明确回答

> **"知道怎么样完成这个设计么？"**
> 是。核心思路：建议早出（强化 analyzer 的"抽取建议"节）+ 沉淀晚出（新增 curator 在测试通过后产出 JSON 提案）+ 主 Agent 机械落盘 + 用户审批兜底。

> **"要不要引入新 Agent？"**
> 引入 `th-curator`。原因：归纳沉淀与验证判定属两种思维模式（发散归纳 vs 收敛判定），混在 verifier 里会让验证结论不稳定；且学习沉淀必须有用户审批，独立 Agent 才有清晰的"提案 → 审批 → 落盘"边界。

> **"会不会有什么副作用？"**
> 有四类（按风险递减）：
> 1. **best-practices 被错误内容污染**（最大风险）→ 用 JSON 提案 + 用户审批 + 只追加不修改 + git 跟踪四重防御
> 2. **流程时延变长** → 仅在成功路径多 30-60s，可接受
> 3. **多一个用户中断点** → 单独定义为"沉淀审批节点"，与主流程中断区分
> 4. **analyzer 输出变长** → 增加一节"抽取建议"，仍在主确认节点一次性审批
