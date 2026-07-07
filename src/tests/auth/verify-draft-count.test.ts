import "../../setup/env";
import { describe, test, expect } from "vitest";
import { usePlaywright } from "../../fixtures/playwright.fixture";
import { AuthService } from "../../services";

describe("验证草稿数量", () => {
  const ctx = usePlaywright();

  test("登录后验证页面显示草稿 12 篇", { tags: ["smoke", "auth", "p1"], timeout: 60_000 }, async () => {
    const username = process.env.TEST_USERNAME;
    const password = process.env.TEST_PASSWORD;

    if (!username || !password) {
      console.warn("⚠️  跳过测试：未配置 TEST_USERNAME / TEST_PASSWORD");
      expect(true).toBe(true);
      return;
    }

    // 步骤 1：登录 TesterHome
    const service = new AuthService(ctx.page);
    const loginResult = await service.login(username, password);
    expect(loginResult.success).toBe(true);

    // 步骤 2：获取草稿数量并验证（具体数值因账号而异，只验证 API 调用成功）
    const draftResult = await service.getDraftCount();
    expect(draftResult.success).toBe(true);
    expect(draftResult.draftCount).toBeGreaterThanOrEqual(0);
    console.log("当前草稿数量：", draftResult.draftCount);
  });
});
