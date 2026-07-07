import { beforeEach, afterEach } from "vitest";
import type { TestContext } from "vitest";
import type { BrowserContext, Page } from "playwright";
import { createBrowser, BASE_URL } from "../config";
import { screenshotOnFailure } from "./screenshot-on-failure";
import * as fs from "fs";
import * as path from "path";

export interface PlaywrightContext {
  /**
   * Persistent context（内含隐式 browser；通过 `context.browser()` 获取）。
   * 关闭浏览器只需 `context.close()`。
   */
  context: BrowserContext;
  page: Page;
}

const AUTH_STATE_FILE = path.resolve(process.cwd(), ".auth-state.json");

async function setupBrowserAndPage(
  ctx: Partial<PlaywrightContext>,
  options?: { headless?: boolean }
): Promise<void> {
  const isHeadless = options?.headless ?? process.env.HEADLESS === "true";
  const created = await createBrowser({ headless: isHeadless });
  // launchPersistentContext 会自动创建第一个 page，复用它避免多一个空 tab
  const pages = created.context.pages();
  const pg = pages.length > 0 ? pages[0] : await created.context.newPage();
  pg.setDefaultTimeout(30_000);
  ctx.context = created.context;
  ctx.page = pg;
}

async function teardownBrowser(
  ctx: Partial<PlaywrightContext>,
  task: TestContext["task"]
): Promise<void> {
  await screenshotOnFailure(ctx.page, task);
  try {
    await ctx.context?.close();
  } catch (err) {
    console.warn(
      "[fixture] context.close() 失败:",
      err instanceof Error ? err.message : err
    );
  }
}

/**
 * 基础 fixture：每个测试独立的 Playwright 浏览器 + 新 context + 新 page。
 * 适合无需登录状态的测试（如访问公开页面、测试登录功能本身）。
 */
export function usePlaywright(options?: { headless?: boolean }): PlaywrightContext {
  const ctx: Partial<PlaywrightContext> = {};

  beforeEach(async () => {
    await setupBrowserAndPage(ctx, options);
  });

  afterEach(async (taskCtx) => {
    await teardownBrowser(ctx, taskCtx.task);
  });

  return ctx as PlaywrightContext;
}

/**
 * 带登录缓存的 fixture：注入 Cookie 后直接跳转目标页面，跳过完整登录流程。
 *
 * 前提：需要先运行 `npm run auth` 生成 .auth-state.json 文件。
 * 如果未找到该文件，则以不带 Cookie 的状态继续执行（适合公开页面测试）。
 */
export function usePlaywrightWithAuth(
  targetUrl = BASE_URL
): PlaywrightContext {
  const ctx: Partial<PlaywrightContext> = {};

  beforeEach(async () => {
    await setupBrowserAndPage(ctx);

    const pg = ctx.page!;
    const context = ctx.context!;

    if (fs.existsSync(AUTH_STATE_FILE)) {
      const { cookies } = JSON.parse(fs.readFileSync(AUTH_STATE_FILE, "utf-8"));
      await context.addCookies(cookies);
      console.log(`[fixture] 已注入 ${cookies.length} 条 Cookie，跳过登录`);
    } else {
      console.warn("[fixture] 未找到 .auth-state.json，将以未登录状态访问页面");
    }

    await pg.goto(targetUrl);
    await pg.waitForLoadState("domcontentloaded");
  }, 60_000);

  afterEach(async (taskCtx) => {
    await teardownBrowser(ctx, taskCtx.task);
  });

  return ctx as PlaywrightContext;
}
