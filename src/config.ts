import { chromium, type BrowserContext } from "playwright";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

const DEFAULT_BASE_URL = "https://testerhome.com";

function normalizeAbsoluteHttpUrl(input?: string): string | undefined {
  const value = input?.trim();
  if (!value) return undefined;
  if (!/^https?:\/\//i.test(value)) return undefined;
  return value.replace(/\/+$/, "");
}

/**
 * 注意：Vitest/Vite 运行时可能注入 BASE_URL="/"（静态资源基路径），
 * 该值不是站点地址，不能用于 page.goto。
 */
export const BASE_URL =
  normalizeAbsoluteHttpUrl(process.env.BASE_URL) || DEFAULT_BASE_URL;

export const LOGIN_URL =
  normalizeAbsoluteHttpUrl(process.env.LOGIN_URL) || `${BASE_URL}/account/sign_in`;

/**
 * 创建临时 Chrome 用户数据目录，写入 Preferences 彻底禁用密码管理器弹框。
 */
function createCleanUserDataDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "th-pw-"));
  const defaultDir = path.join(dir, "Default");
  fs.mkdirSync(defaultDir, { recursive: true });

  const prefs = {
    credentials_enable_service: false,
    profile: {
      password_manager_enabled: false,
      password_manager_leak_detection: false,
    },
    password_manager: {
      leak_detection: false,
    },
  };
  fs.writeFileSync(path.join(defaultDir, "Preferences"), JSON.stringify(prefs));

  return dir;
}

export interface CreatedBrowser {
  /**
   * Persistent context（内含隐式 browser）。
   * 通过 `context.browser()` 可拿到 Browser 句柄；关闭只需 `context.close()`。
   */
  context: BrowserContext;
  userDataDir: string;
}

/**
 * 启动 Chromium persistent context（自带用户目录，用于持久化 Preferences 禁用密码管理器）。
 *
 * 为什么用 launchPersistentContext 而不是 launch + newContext：
 *   Playwright 的 chromium.launch() 禁止通过 `--user-data-dir` arg 指定用户目录，
 *   必须通过 launchPersistentContext(userDataDir, options)。我们依赖本地
 *   Preferences 文件来禁用密码管理器弹框，因此只能走 persistent context 路径。
 */
export async function createBrowser(options?: {
  headless?: boolean;
}): Promise<CreatedBrowser> {
  const userDataDir = createCleanUserDataDir();

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: options?.headless ?? false,
    chromiumSandbox: false,
    ignoreHTTPSErrors: true,
    viewport: null,          // null = 跟随窗口大小，配合 --start-maximized 才能真正铺满
    args: [
      "--start-maximized",   // 启动时最大化窗口（Linux/Windows）
      "--window-size=1920,1080", // macOS 上 --start-maximized 不生效，用此兜底
      "--disable-web-security",
      "--disable-site-isolation-trials",
      "--disable-features=IsolateOrigins,site-per-process,PasswordLeakDetection,PasswordCheck",
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-save-password-bubble",
      "--disable-password-manager-reauthentication",
      "--password-store=basic",
      "--disable-notifications",
      "--disable-infobars",
      "--no-default-browser-check",
    ],
  });

  return { context, userDataDir };
}
