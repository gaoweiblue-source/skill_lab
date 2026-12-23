# 深洞余火

回合制像素洞窟肉鸽。备好背包，下到第 3 层取回遗物，再活着走回洞口。食物、水、力量、精神任何一项归零就会死。

和仓库里的 Skill Lab 互不依赖，是纯静态网页，没有服务端。

## 运行

需要 Node 22.12 以上。

```bash
cd games/cave-roguelike
npm install
npm run dev        # http://localhost:5199
```

| 命令 | 作用 |
|---|---|
| `npm run build` | 类型检查并构建到 `dist/`，可放到任意静态托管 |
| `npm test` | 单元、地图生成、存档和平衡测试 |
| `npm run test:e2e` | 用本机 Chrome 按真实按键跑通关、续玩和四种死亡 |
| `npm run balance` | 让机器人每组跑 1000 局，打印生还率 |
| `npm run lint` | 代码检查 |

网址后加 `?seed=123` 可固定地图。

## 结构

| 目录 | 内容 |
|---|---|
| `src/core/` | 规则。唯一入口是 `step(state, action)`，纯函数，不碰浏览器和系统随机数（ESLint 强制） |
| `src/gen/` | 洞窟和温度生成 |
| `src/data/` | 物品、洞窟、平衡常数 |
| `src/render/` | Canvas 渲染、像素素材 |
| `src/ui/` | React 界面、输入、状态 |
| `src/save/` | localStorage 存档 |
| `tools/` | 平衡机器人和批量模拟 |

调平衡时改 `src/data/balance.ts`，再运行 `npm run balance`。
