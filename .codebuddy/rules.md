# UI 自动化测试项目规范

> CodeBuddy 在生成代码时必须严格遵守以下规范。

---

## 一、AI-Only 优先原则

**核心原则**：首次实现所有 Page 方法时，**全部使用 AI-Only 定位**，不写真实 CSS 逻辑。

```typescript
// ✅ 首次实现标准模板
async clickXxx() {
  await this.withFallback({
    label: "clickXxx()",
    cssAction: async () => false,   // 不尝试 CSS
    aiFallback: async () => {
      await this.getAgent().aiTap("[精确描述目标元素的视觉位置和文案]");
    },
    aiOnly: true,
  });
  await this.wait(500);
}
```

**CSS 实现的条件**：只有当 AI-Only 定位多次失败，且通过探针确认 CSS 可稳定定位时，才切换为 CSS 优先模式。

---

## 二、四层分层架构（严格遵守）

```
src/
├── components/    # 【组件层】可复用 UI 控件原子操作
├── pages/         # 【页面层】单页面操作封装
├── services/      # 【服务层】跨页面完整业务流程
└── tests/         # 【用例层】测试用例 + 断言
```

### 层间调用规则（严格单向）

```
用例层 (tests/)  →  服务层 (services/)  →  页面层 (pages/)  →  组件层 (components/)
```

- **禁止** 反向依赖
- **禁止** 跨层调用（如用例层直接调页面层）
- **禁止** 在 Service/Test 层写任何定位代码

### 各层职责

**组件层**：封装可复用 UI 控件，继承 `BaseComponent`。

**页面层**：封装单页面操作，继承 `BasePage`，必须定义 `readonly url`。

**服务层**：封装业务流程，继承 `BaseService`，提供语义清晰的业务方法，返回类型化接口。

**测试层**：只调 Service，只写 `expect`。每个 test 建议有注释说明步骤和预期。

---

## 三、测试数据规范

测试中创建的动态实体名应包含时间戳后缀，避免冲突：

```typescript
const suffix = String(Date.now()).slice(-6);
const username = `test_${suffix}`;
```

---

## 四、其他规范

### 导出规范

- 每层目录下必须有 `index.ts` 统一导出
- 新增文件后必须更新对应的 `index.ts`

### 命名规范

- 组件类：`XxxComponent`
- 页面类：`XxxPage`（弹窗：`XxxDialog.ts`，面板：`XxxPanel.ts`）
- 服务类：`XxxService`
- 测试文件：`xxx.test.ts`
- 接口类型：`XxxResult`、`XxxInfo`

### 超时配置

- Vitest `testTimeout`：60_000（普通测试）/ 180_000（涉及大量 AI 推理）
- `withFallback` 中 AI 操作后建议等待：`this.wait(500)`
