import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "test-results", "playwright-report"] },
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // 规则层必须确定、可在 Node 里直接跑，不能碰界面、浏览器或系统随机数。
    files: ["src/core/**", "src/gen/**", "src/data/**"],
    rules: {
      "no-restricted-properties": ["error", { object: "Math", property: "random" }, { object: "Date", property: "now" }],
      "no-restricted-globals": ["error", "window", "document", "localStorage"],
      "no-restricted-imports": ["error", { patterns: ["react*", "zustand*", "**/ui/*", "**/render/*", "**/save/*", "**/audio/*"] }],
    },
  },
);
