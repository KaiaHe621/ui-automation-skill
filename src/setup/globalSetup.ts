/**
 * Global Setup：
 *   1. 清空 allure-results（避免历史结果累积）
 *   2. 清空 test-results/fallback-events.log（定位降级日志，每次运行只反映本次）
 *   3. 可选检查 .auth-state.json 中的 Cookie 是否有效（仅在文件存在时检查）
 *
 * 认证方案（可选）：
 *   1. 通过 `npm run auth` 半自动登录，生成 .auth-state.json
 *   2. 需要登录状态的测试使用 usePlaywrightWithAuth() fixture
 *   3. 不需要登录的测试（如访问公开页面）使用 usePlaywright() fixture，无需该文件
 */

import * as fs from "fs";
import * as path from "path";

export const AUTH_STATE_FILE = path.resolve(
  process.cwd(),
  ".auth-state.json"
);

const ALLURE_RESULTS_DIR = path.resolve(process.cwd(), "allure-results");
const FALLBACK_LOG = path.resolve(
  process.cwd(),
  "test-results",
  "fallback-events.log"
);

function cleanAllureResults() {
  if (!fs.existsSync(ALLURE_RESULTS_DIR)) return;
  for (const entry of fs.readdirSync(ALLURE_RESULTS_DIR)) {
    fs.rmSync(path.join(ALLURE_RESULTS_DIR, entry), {
      recursive: true,
      force: true,
    });
  }
  console.log("[globalSetup] 已清空 allure-results/");
}

function cleanFallbackLog() {
  if (fs.existsSync(FALLBACK_LOG)) {
    fs.rmSync(FALLBACK_LOG, { force: true });
    console.log("[globalSetup] 已清空 fallback-events.log");
  }
}

export async function setup() {
  cleanAllureResults();
  cleanFallbackLog();

  // 如果存在 auth-state，检查是否有 Cookie（有则打印有效期）
  if (fs.existsSync(AUTH_STATE_FILE)) {
    const data = JSON.parse(fs.readFileSync(AUTH_STATE_FILE, "utf-8"));
    const cookies = data.cookies || [];

    if (cookies.length === 0) {
      console.warn(
        `[globalSetup] ${AUTH_STATE_FILE} 中没有 Cookie，请重新运行 npm run auth`
      );
    } else {
      console.log(
        `[globalSetup] 已找到 .auth-state.json，共 ${cookies.length} 条 Cookie`
      );
    }
  } else {
    console.log(
      "[globalSetup] 未找到 .auth-state.json，需要登录态的测试将以未登录状态运行"
    );
    console.log(
      "[globalSetup] 如需登录态，请运行: npm run auth"
    );
  }
}

export async function teardown() {
  // 不删除 auth-state，供多次运行复用
}
