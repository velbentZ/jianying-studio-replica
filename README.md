# 剪映专业版 Mac 工作台

这是一个面向 macOS 的桌面剪辑工作台，使用 Electron 承载 React/Vite 编辑器界面。当前包含素材导入、预览、多轨时间线、音频波形、自动字幕、特效、转场、蒙版、关键帧和 WebM/可选 MP4 导出模块。

## 开发

```bash
npm install
npm run dev
```

打开桌面壳：

```bash
npm run desktop
```

## macOS 打包

先执行 `npm run build`，再根据当前机器选择：

```bash
# 生成未安装的 arm64 .app 目录，用于本机冒烟测试
npm run desktop:build:dir

# Apple Silicon DMG + ZIP
npm run desktop:build:arm64

# Intel Mac DMG + ZIP
npm run desktop:build:x64

# 同时生成 arm64 与 x64 安装包
npm run desktop:build
```

产物位于 `release/`。本地构建默认未签名；分发前设置 `CSC_LINK`、`CSC_KEY_PASSWORD` 和 Apple notarization 环境变量完成 Developer ID 签名与公证。`build/icon.icns` 是本地开发图标占位，正式发布时可替换为品牌图标。

## 导出说明

WebM 使用浏览器 `MediaRecorder` 直接生成。MP4 通过 `createFfmpegTranscoder()` 适配已加载的 ffmpeg.wasm 实例；项目不会在启动时自动下载大型 wasm 运行时。
