import "../../setup/env";
import { describe, test, expect } from "vitest";
import { usePlaywright } from "../../fixtures/playwright.fixture";
import { AuthService, TopicsService } from "../../services";

describe("模糊检索帖子标题", () => {
  const ctx = usePlaywright();

  /**
   * 测试步骤：
   * 1. 登录 testerhome
   * 2. 进入话题列表页
   * 3. 在搜索框输入「自动化」并按回车
   * 4. 验证搜索结果有关键词相关的话题
   *
   * 前置条件：需要在 .env 中配置 TEST_USERNAME 和 TEST_PASSWORD
   */
  test(
    "能模糊搜索到指定标题的帖子",
    { tags: ["search", "topics", "p0"], timeout: 90_000 },
    async () => {
      const username = process.env.TEST_USERNAME;
      const password = process.env.TEST_PASSWORD;

      if (!username || !password) {
        console.warn("⚠️  跳过测试：未配置 TEST_USERNAME / TEST_PASSWORD");
        expect(true).toBe(true);
        return;
      }

      // 步骤 1：登录
      const authService = new AuthService(ctx.page);
      const loginResult = await authService.login(username, password);
      expect(loginResult.success).toBe(true);
      console.log("登录成功");

      // 步骤 2-4：从话题列表页搜索帖子
      const keyword = "自动化";
      const topicsService = new TopicsService(ctx.page);
      const result = await topicsService.searchTopics(keyword);

      // 步骤 5：验证结果中有包含关键词的话题
      console.log(`搜索「${keyword}」结果：`, result.titles);
      expect(result.titles.length).toBeGreaterThan(0);
      const found = result.titles.some((title) =>
        title.includes("自动化")
      );
      expect(found).toBe(true);
    }
  );
});
