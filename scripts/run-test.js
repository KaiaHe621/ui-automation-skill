#!/usr/bin/env node
/**
 * npm test 的编排器
 *
 *   1. 执行 `vitest run [...args]`（透传命令行参数）
 *   2. 无论测试成功失败，都运行 `allure generate` 生成 HTML 报告
 *   3. 可选：如果 ALLURE_SERVE=1，测试后自动启动 allure 服务
 *   4. 最终退出码 = vitest 的退出码（保留 CI 信号）
 */

const { spawn, spawnSync } = require("child_process");
const path = require("path");

const ROOT = process.cwd();
const args = process.argv.slice(2);

// 1. 跑 vitest
const vitest = spawnSync("npx", ["vitest", "run", ...args], {
  stdio: "inherit",
  cwd: ROOT,
  shell: process.platform === "win32",
});

// 2. 始终生成 allure 报告
console.log("\n[test-runner] 生成 allure 报告 …");
const gen = spawnSync(
  "npx",
  [
    "allure-commandline",
    "generate",
    "allure-results",
    "-o",
    "allure-report",
    "--clean",
  ],
  { stdio: "inherit", cwd: ROOT, shell: process.platform === "win32" }
);

if (gen.status !== 0) {
  console.warn(
    "[test-runner] allure 报告生成失败（非致命），请检查 allure-results 目录"
  );
}

// 3. 如果设置了 ALLURE_SERVE=1，启动服务
if (process.env.ALLURE_SERVE === "1") {
  console.log("[test-runner] 启动 allure 服务 …");
  const server = spawn("node", [path.join("scripts", "allure-report.js")], {
    stdio: "inherit",
    cwd: ROOT,
  });
  server.on("exit", (code) => process.exit(code ?? vitest.status ?? 0));
  return;
}

// 4. 退出码 = vitest 的退出码
process.exit(vitest.status ?? 0);
