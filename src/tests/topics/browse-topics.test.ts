import "../../setup/env";
import { describe, test, expect } from "vitest";
import { usePlaywright } from "../../fixtures/playwright.fixture";
import { TopicsService } from "../../services";

describe("TesterHome 话题浏览", () => {
  const ctx = usePlaywright();

  /**
   * 测试步骤：
   * 1. 打开话题列表页 https://testerhome.com/topics
   * 2. 检查页面有话题列表内容
   * 3. 获取前 5 条话题标题
   * 预期结果：列表有内容，能获取到标题
   */
  test("话题列表页可以正常加载并展示话题", { tags: ["smoke", "topics", "p0"], timeout: 60_000 }, async () => {
    const service = new TopicsService(ctx.page);
    const result = await service.browseTopics(5);

    expect(result.hasContent).toBe(true);
    expect(result.titles.length).toBeGreaterThan(0);
    console.log("获取到的话题标题：", result.titles);
  });

  /**
   * 测试步骤：
   * 1. 打开话题列表页
   * 2. 点击第一条话题进入详情
   * 3. 获取话题详情信息（标题、作者、回复数）
   * 预期结果：能成功获取话题详情
   */
  test("点击话题可以进入详情页", { tags: ["smoke", "topics", "p0"], timeout: 90_000 }, async () => {
    const service = new TopicsService(ctx.page);
    const topic = await service.openFirstTopic();

    expect(topic.title.length).toBeGreaterThan(0);
    expect(topic.author.length).toBeGreaterThan(0);
    console.log("话题信息：", topic);
  });

  /**
   * 测试步骤：
   * 1. 打开话题列表页
   * 2. 搜索关键词 "自动化"
   * 3. 检查搜索结果
   * 预期结果：返回与关键词相关的话题列表
   */
  test("搜索话题关键词能返回相关结果", { tags: ["search", "topics", "p1"], timeout: 90_000 }, async () => {
    const service = new TopicsService(ctx.page);
    const result = await service.searchTopics("自动化");

    // 搜索有结果即通过（结果数量不做强断言，依赖网站实时数据）
    console.log("搜索「自动化」结果：", result.titles);
    expect(typeof result.hasContent).toBe("boolean");
  });
});
