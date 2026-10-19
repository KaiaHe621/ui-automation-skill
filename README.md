# th-ui-playwright

> 基于 **Playwright + Midscene + Vitest + Allure** 的 AI 驱动 UI 自动化测试框架。
>
> 通过 AI 视觉定位（`aiTap` / `aiInput` / `aiQuery` / `aiAssert`），用自然语言代替 CSS / XPath 选择器完成页面定位、操作与断言；配合四层架构（components → pages → services → tests）组织用例，并生成带失败截图的 Allure 可视化报告。
>
> 被测站点：[TesterHome](https://testerhome.com) — 国内知名测试技术社区

---

## 目录

- [功能特性](#功能特性)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [项目结构](#项目结构)
- [架构设计](#架构设计)
- [编写测试用例](#编写测试用例)
- [登录态处理](#登录态处理)
- [Allure 报告](#allure-报告)
- [常用命令](#常用命令)
- [常见问题 FAQ](#常见问题-faq)
- [License](#license)

---

## 功能特性

- **AI 视觉定位**：用自然语言描述目标元素（`aiTap("登录按钮")`），无需手写 CSS / XPath，页面改版时用例更抗脆。
- **四层架构**：`components → pages → services → tests` 分层组织代码，职责清晰、可维护、可复用。
- **标签驱动**：通过 `@smoke` / `@p0` 等标签灵活筛选执行范围。
- **Allure 报告**：自动生成可视化报告，失败用例自动截图，方便定位问题。
- **登录态复用**：支持 Cookie 缓存，避免重复登录，加快用例执行。
- **无头模式 / 调试模式 / UI 模式**：适配本地开发、CI 等不同场景。

---

## 技术栈

| 类别 | 选型 | 作用 |
|------|------|------|
| 浏览器驱动 | [Playwright](https://playwright.dev) | 启动 Chromium、操作页面、获取截图 |
| AI 定位引擎 | [Midscene](https://midscenejs.com) | 用自然语言驱动 AI 模型完成 UI 操作与断言 |
| 测试运行器 | [Vitest](https://vitest.dev) | 组织 `describe` / `test`、并行/串行控制 |
| 报告工具 | [Allure](https://allurereport.org) | 生成可视化测试报告（含失败截图） |
| 语言 | TypeScript | 强类型，更易维护 |

---

## 快速开始

### 1. 环境要求

| 依赖 | 版本要求 | 说明 |
|------|---------|------|
| Node.js | ≥ 18（推荐 LTS 20+） | 运行测试与脚本 |
| Java | JDK 11+ | Allure 报告依赖 JRE |
| AI 模型 API Key | - | 需支持图片输入的多模态模型 |

```bash
node -v     # 检查 Node 版本
java -version   # 检查 Java 版本
```

Node 未安装时推荐用 [nvm](https://github.com/nvm-sh/nvm)：

```bash
# macOS / Linux
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
nvm install 20
nvm use 20
```

Java 未安装时（macOS）：

```bash
brew install openjdk@17
```

**AI 模型 API Key**，任选其一：

| 提供商 | 模型推荐 | 申请地址 |
|--------|---------|---------|
| OpenAI | `gpt-4o` | https://platform.openai.com |
| 阿里 DashScope | `qwen-vl-max-latest` | https://dashscope.console.aliyun.com |
| 字节火山 | `doubao-vision-pro-32k` | https://www.volcengine.com/product/ark |

> 推荐 **GPT-4o** 或 **qwen-vl-max-latest**，AI 定位准确率最高。

### 2. 安装

```bash
cd th-ui-playwright

# 安装 npm 依赖（含 Playwright、Midscene、Vitest、Allure）
npm install

# 安装 Playwright 的 Chromium 浏览器（首次必装）
npx playwright install chromium
```

> 若 `npm install` 慢，可临时切换镜像：`npm install --registry=https://registry.npmmirror.com`

### 3. 配置环境变量

```bash
cp .env.example .env
```

然后用任意编辑器打开 `.env`，**至少**填入以下 3 个变量：

```env
MIDSCENE_MODEL_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
MIDSCENE_MODEL_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
MIDSCENE_MODEL_NAME=qwen-vl-max-latest
```

环境变量完整说明：

| 变量名 | 必填 | 默认值 | 说明 |
|--------|:----:|--------|------|
| `MIDSCENE_MODEL_BASE_URL` | ✅ | - | AI 模型 API 基础地址 |
| `MIDSCENE_MODEL_API_KEY` | ✅ | - | AI 模型 API Key |
| `MIDSCENE_MODEL_NAME` | ✅ | - | 模型名称 |
| `MIDSCENE_MODEL_FAMILY` |  | - | 模型家族（如 `qwen3.5`，特殊模型才需要） |
| `MIDSCENE_MODEL_REASONING_ENABLED` |  | `false` | 是否启用推理模式 |
| `BASE_URL` |  | `https://testerhome.com` | 被测站点首页 |
| `LOGIN_URL` |  | `${BASE_URL}/account/sign_in` | 登录页地址 |
| `TEST_USERNAME` |  | - | 登录测试账号（运行登录相关用例时需要） |
| `TEST_PASSWORD` |  | - | 登录测试密码 |
| `HEADLESS` |  | `false` | 设为 `true` 隐藏浏览器窗口 |

> ⚠️ `.env` 已加入 `.gitignore`，请勿把它提交到版本库。

### 4. 运行测试

```bash
# 运行所有测试（结束后自动生成 Allure 报告）
npm test

# 运行单个测试文件
npm test src/tests/topics/browse-topics.test.ts

# 只跑冒烟测试（带 @smoke 标签）
npm run test:smoke

# 只跑 P0 优先级
npm run test:p0

# 无头模式（不显示浏览器窗口）
npm run test:headless

# 调试模式（看到详细日志）
npm run test:debug
```

运行后你会看到：

1. 浏览器自动启动，打开 TesterHome 站点；
2. AI 模型驱动鼠标点击、键盘输入；
3. 控制台输出每条用例的执行结果；
4. 测试结束后自动生成 Allure 报告（`allure-report/`）。

---

## 项目结构

```
th-ui-playwright/
├── src/
│   ├── components/         # 组件层：通用 UI 组件（Button、Input、Alert、Nav 等）
│   ├── pages/              # 页面层：每个页面的操作方法
│   │   ├── BasePage.ts
│   │   ├── TesterHomePage.ts
│   │   ├── LoginPage.ts
│   │   ├── TopicsPage.ts
│   │   ├── TopicDetailPage.ts
│   │   ├── PublishTopicPage.ts
│   │   └── CommunityPage.ts
│   ├── services/           # 服务层：业务流程编排
│   │   ├── AuthService.ts
│   │   └── TopicsService.ts
│   ├── tests/              # 测试层：测试用例
│   │   ├── auth/
│   │   │   └── login.test.ts
│   │   └── topics/
│   │       ├── browse-topics.test.ts
│   │       ├── publish-topic.test.ts
│   │       └── search-topic-fuzzy.test.ts
│   ├── fixtures/           # Vitest fixture（浏览器初始化、失败截图）
│   ├── setup/              # 环境初始化（dotenv 加载、全局 setup）
│   ├── utils/              # 工具函数
│   └── config.ts           # 全局配置（BASE_URL、createBrowser）
├── scripts/                # 辅助脚本（启动测试、生成报告、登录）
├── docs/                   # 项目文档
├── allure-results/         # Allure 原始结果（每次运行自动重建）
├── allure-report/          # Allure HTML 报告（自动生成）
├── test-results/           # 失败截图、定位降级日志
├── .env.example            # 环境变量模板
├── vitest.config.ts        # Vitest 配置
├── tsconfig.json
└── package.json
```

---

## 架构设计

测试代码采用四层架构，各层职责如下：

```
tests/      ← 只调用 Service、只写 expect（不直接操作页面）
services/   ← 只调用 Page、封装业务流程（如「登录」「发帖」）
pages/      ← 只操作 DOM / 调用 AI、封装单页动作（如「点击登录按钮」）
components/ ← 通用控件（Button、Input、Alert），可被多个 Page 复用
```

**分层约束**：

- ❌ Test 层禁止直接调用 Page 或 `page.click`
- ❌ Service 层禁止写 CSS / XPath 选择器
- ✅ 所有定位优先用 AI（`aiTap("登录按钮")`），AI 实在不准时再退回选择器

这样当页面结构变化时，通常只需修改 Page 层，用例与服务层基本不受影响。

---

## 编写测试用例

下面以「访问首页并验证 Logo 可见」为例，演示完整流程。

### 第一步：在 `src/pages/TesterHomePage.ts` 暴露动作

```typescript
// 已有方法示例
async goto(): Promise<void> {
  await this.page.goto(BASE_URL);
  await this.page.waitForLoadState("domcontentloaded");
}

async assertLogoVisible(): Promise<void> {
  await this.agent.aiAssert("页面左上角显示 TesterHome 的 Logo");
}
```

### 第二步：在 `src/services/` 编排业务（如本例足够简单可省略）

```typescript
// src/services/HomeService.ts
export class HomeService extends BaseService {
  async openHomeAndCheckLogo(): Promise<void> {
    const home = new TesterHomePage(this.page);
    await home.goto();
    await home.assertLogoVisible();
  }
}
```

### 第三步：在 `src/tests/` 新建用例文件

```typescript
// src/tests/home/visit-home.test.ts
import "../../setup/env";
import { describe, test } from "vitest";
import { usePlaywright } from "../../fixtures/playwright.fixture";
import { HomeService } from "../../services/HomeService";

describe("访问首页", () => {
  const ctx = usePlaywright();

  test("首页可正常打开并显示 Logo", { tags: ["@smoke", "@p0"], timeout: 60_000 }, async () => {
    const service = new HomeService(ctx.page);
    await service.openHomeAndCheckLogo();
  });
});
```

### 第四步：运行

```bash
npm test src/tests/home/visit-home.test.ts
```

### 常用的 Midscene AI API 速查

| API | 用途 | 示例 |
|-----|------|------|
| `aiTap(desc)` | 点击 | `aiTap("登录按钮")` |
| `aiInput(value, desc)` | 输入文本 | `aiInput("hello", "搜索框")` |
| `aiAssert(desc)` | 断言页面状态 | `aiAssert("页面显示『登录成功』")` |
| `aiQuery(schema, desc)` | 提取结构化数据 | `aiQuery(z.array(z.string()), "所有话题标题")` |
| `aiHover(desc)` | 悬停 | `aiHover("用户头像")` |
| `aiWaitFor(desc)` | 等待元素出现 | `aiWaitFor("加载完成")` |

完整 API 见 [Midscene 文档](https://midscenejs.com/api)。

---

## 登录态处理

部分用例（如发帖、查看个人主页）需要登录态。本项目提供两种方案：

### 方案 A：每次测试都重新登录（推荐用于演示）

直接在 `.env` 配置 `TEST_USERNAME` / `TEST_PASSWORD`，用例里调用 `AuthService.login()`。

### 方案 B：半自动登录一次，复用 Cookie（推荐用于实际开发）

```bash
npm run auth
```

浏览器会自动打开登录页，**你手动完成登录**（或脚本自动填写已配置的账号密码），脚本检测到登录成功后会把 Cookie 保存到 `.auth-state.json`。

之后只要测试用例使用 `usePlaywrightWithAuth()` 而不是 `usePlaywright()`，浏览器启动时就会自动加载这些 Cookie，跳过登录步骤。

> `.auth-state.json` 已加入 `.gitignore`，不会被提交。

---

## Allure 报告

每次 `npm test` 后都会自动生成 HTML 报告，但需要单独命令打开：

```bash
npm run report
```

报告里你能看到：

- ✅ 每条用例的通过/失败状态
- 📊 用例分组与标签统计
- 📸 **失败用例自动截图**（保存在 `test-results/`）
- ⏱ 用例耗时

> 如果想测试结束后立即在浏览器中打开报告，可以用：`npm run test:report`

---

## 常用命令

| 命令 | 作用 |
|------|------|
| `npm test` | 运行全部测试 + 生成 Allure 报告 |
| `npm test <path>` | 运行指定文件/目录 |
| `npm run test:failed` | 只重跑上次失败的用例 |
| `npm run test:smoke` | 只跑 `@smoke` 标签 |
| `npm run test:p0` | 只跑 `@p0` 标签 |
| `npm run test:auth` | 只跑登录相关用例 |
| `npm run test:topics` | 只跑话题相关用例 |
| `npm run test:headless` | 无头模式运行 |
| `npm run test:debug` | 开启调试日志 |
| `npm run test:report` | 测试结束后自动打开报告 |
| `npm run test:ui` | 启动 Vitest UI 模式（交互式调试） |
| `npm run report` | 生成并打开 Allure 报告 |
| `npm run report:open` | 仅打开已有报告 |
| `npm run report:save` | 把当前报告归档保存 |
| `npm run auth` | 半自动登录并保存 Cookie |

---

## 常见问题 FAQ

### Q1：`npm install` 报错 "EACCES" 或权限错误？

不要用 `sudo`。改用 `nvm` 管理 Node，或修复 npm 全局目录权限。

### Q2：`npx playwright install chromium` 下载很慢？

设置国内镜像：

```bash
PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright npx playwright install chromium
```

### Q3：运行测试时报 `缺少 Midscene 环境变量`？

检查项目根目录是否存在 `.env` 文件，且 `MIDSCENE_MODEL_BASE_URL` / `MIDSCENE_MODEL_API_KEY` / `MIDSCENE_MODEL_NAME` 三个变量都填了值。

### Q4：AI 一直点错按钮？

1. 优先换成视觉能力更强的模型（推荐 `gpt-4o` 或 `qwen-vl-max-latest`）；
2. 用更精确的描述，比如不要写 `aiTap("登录")`，写 `aiTap("页面右上角的『登录』按钮")`；
3. 实在不行可以退回 CSS 选择器：`page.click('a[href="/account/sign_in"]')`。

### Q5：`npm run report` 报 `allure: command not found`？

本项目使用 `allure-commandline`（npm 包），不需要全局安装 Allure CLI。请确认已经执行过 `npm install`。如果还是报错，检查是否安装了 Java（Allure 依赖 JRE）。

### Q6：测试运行中浏览器窗口太小？

本项目默认启动时窗口最大化（`--start-maximized` + `--window-size=1920,1080`）。如果显示器分辨率较低，可在 `src/config.ts` 里调整 `--window-size`。

### Q7：怎么写无登录态也能跑的用例？

使用 `usePlaywright()` fixture（不带 Auth），并选择无需登录的场景（浏览首页、查看话题列表、查看话题详情等）。

### Q8：能不能跑在 CI / Docker 里？

可以。在 CI 中设置 `HEADLESS=true`，并在 Docker 镜像里安装 Chromium 所需的系统依赖：

```bash
npx playwright install --with-deps chromium
```

---

## License

本项目仅用于学习与实践，不用于生产环境。
