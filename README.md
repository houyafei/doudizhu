# 斗地主 · Web 单机版

浏览器可玩的斗地主单机游戏：你 vs 2 个电脑。支持叫分、常见牌型、提示出牌。

技术栈：**TypeScript + Vite**，规则引擎与 UI 分离，便于后续扩展联机。

## 环境要求

- [Node.js](https://nodejs.org/) **18+**（推荐 20 或 22）
- npm（随 Node 安装）

## 安装依赖

```bash
npm install
```

## 开发运行（热更新）

```bash
npm run dev
```

终端会输出本地地址，一般为：

```text
http://localhost:5173
```

在浏览器打开即可游玩。修改 `src/` 下代码后会自动刷新。

## 编译生产版本

```bash
npm run build
```

产物输出到 `dist/` 目录，包含静态 HTML / JS / CSS，可部署到任意静态网站托管。

## 本地预览编译结果

```bash
npm run preview
```

用于在本地验证 `dist/` 生产包（默认 `http://localhost:4173`）。

## 项目结构

```text
src/
  game/          # 规则引擎（与 UI 无关）
    cards.ts     # 牌面定义
    deck.ts      # 洗牌、发牌
    plays.ts     # 牌型识别与压制
    ai.ts        # 电脑叫分/出牌
    gameEngine.ts
  ui/
    app.ts       # 页面与交互
  main.ts
  styles.css
index.html
vite.config.ts
```

## 玩法说明

1. **叫分**：轮到你时选择「不叫」或 1 / 2 / 3 分；最高分者当地主，获得 3 张底牌。
2. **出牌**：点击手牌选中，点「出牌」；轮次中可选择「不要」。
3. **提示**：自动选出一组可出的牌。
4. **新一局**：随时可重新开始。

## 后续扩展

- 联机：在 `gameEngine` 之上增加 WebSocket 房间服务
- 模式：残局、事件局等可作为规则插件接入
