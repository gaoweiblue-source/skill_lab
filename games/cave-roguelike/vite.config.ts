import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // 相对路径，构建产物可放在任意子目录下。
  base: "./",
  plugins: [react()],
  server: { port: 5199 },
  preview: { port: 5199 },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 60_000 },
});
