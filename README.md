# 🍑 OpenButt

> **▶ 在线试玩 / Play now:** https://l-chris.github.io/openbutt/

一个 3D 解压网页小游戏 —— 挥动扇子拍打会抖动的 3D 屁股，真实软体物理 + 程序化音效，极致解压。

A 3D stress-relief web game: wave a fan to slap a jiggly 3D butt, with real soft-body physics and procedural audio.

## ✨ 特性 / Features

- **真实软体物理** — 顶点级弹簧-阻尼系统 + 邻居耦合波传播，拍打处产生真实的抖动波纹
- **程序化音效** — Web Audio API 实时合成"啪"的击打声，力度影响音高与音量，无需外部音频文件
- **视觉反馈** — 顶点位移、squash & stretch、打击处泛红、粒子爆发、相机震动
- **连击系统** — 连续拍打累计连击，里程碑触发音效与弹出动画
- **解压进度** — 每 30 次拍打升一级，进度条 + 等级动画
- **全平台** — 桌面鼠标 + 移动触屏均支持

## 🚀 本地运行 / Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## 🏗️ 构建 / Build

```bash
npm run build    # 输出到 dist/
npm run preview  # 预览生产构建
```

## 🛠️ 技术栈 / Tech stack

- [Three.js](https://threejs.org/) (WebGL)
- [Vite](https://vitejs.dev/)
- Web Audio API

## 🚢 部署 / Deployment

推送到 `main` 分支后，GitHub Actions 会自动构建并部署到 GitHub Pages：
👉 https://l-chris.github.io/openbutt/

## 📁 项目结构 / Structure

```
src/
├── core/       # Constants, EventBus, GameState, Game 编排器
├── systems/    # Input, Audio, Physics, Particles
├── gameplay/   # Butt (软体物理), Fan (折扇)
├── level/      # 灯光、地面、氛围
└── ui/         # HUD (连击、进度条、音效开关)
```

## 📄 License

MIT
