import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/tests/**/*.test.ts"],
    globalSetup: ["src/setup/globalSetup.ts"],
    sequence: { concurrent: false },
    retry: 0,
    testTimeout: 600_000,
    hookTimeout: 300_000,
    reporters: [
      "verbose",
      ["allure-vitest/reporter", { resultsDir: "./allure-results" }],
    ],
    setupFiles: ["allure-vitest/setup", "./src/setup/env.ts"],
    tags: [
      { name: "smoke" },       // 冒烟测试
      { name: "regression" },  // 回归测试
      { name: "p0" },          // 优先级
      { name: "p1" },
      { name: "p2" },
      { name: "auth" },        // 按模块分类
      { name: "topics" },
      { name: "search" },
      { name: "user" },
      { name: "community" },
    ],
  },
});
