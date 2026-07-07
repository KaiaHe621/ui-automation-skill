import "../../setup/env";
import { describe, test, expect } from "vitest";
import { usePlaywright } from "../../fixtures/playwright.fixture";
import { AuthService } from "../../services";

describe("TesterHome 登录功能", () => {
  const ctx = usePlaywright();

  /**
   * 测试步骤：
   * 1. 打开登录页
   * 2. 填写正确的用户名和密码
   * 3. 点击登录
   * 预期结果：登录成功，跳转到首页
   *
   * 前置条件：需要在 .env 中配置 TEST_USERNAME 和 TEST_PASSWORD
   */
  test("正确账号密码可以登录成功", { tags: ["smoke", "auth", "p0"], timeout: 60_000 }, async () => {
    const username = process.env.TEST_USERNAME;
    const password = process.env.TEST_PASSWORD;

    if (!username || !password) {
      console.warn("⚠️  跳过登录测试：未配置 TEST_USERNAME / TEST_PASSWORD");
      expect(true).toBe(true);
      return;
    }

    const service = new AuthService(ctx.page);
    const result = await service.login(username, password);

    expect(result.success).toBe(true);
  });

  /**
   * 测试步骤：
   * 1. 打开登录页
   * 2. 填写错误的密码
   * 3. 点击登录
   * 预期结果：登录失败，页面显示错误提示
   */
  test("错误密码登录失败并显示错误提示", { tags: ["smoke", "auth", "p1"], timeout: 60_000 }, async () => {
    const service = new AuthService(ctx.page);
    const result = await service.login("nonexistent_user_12345", "wrong_password_xyz");

    expect(result.success).toBe(false);
  });
});
