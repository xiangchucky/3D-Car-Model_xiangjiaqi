# NOVA X 新能源汽车 3D 中控 Demo

一个面向 Vibe Coding 面试演示的浏览器端新能源汽车 HMI Demo。页面以高质量 GLB 车模为视觉中心，支持拖动观察、直接点击真实 3D 前车窗、控制栏操作、中文语音控制，以及 Light / Dark 主题切换。

本项目不连接真实车辆，也没有后端。车窗控制、动画和界面状态都在浏览器本地运行；中文语音识别由 Chrome Web Speech API 提供，可能依赖浏览器的在线识别服务。

![Dark 主题](docs/screenshots/hmi-dark-theme-1440x900.png)

## 1. 安装与运行

前置条件：Node.js、npm、桌面版 Chrome。当前交付验证环境为 Node.js `24.14.0`、npm `11.9.0`、Chrome `151.0.7922.174`。

```bash
npm install
npm run dev
```

浏览器打开：

```text
http://127.0.0.1:5173/
```

不要双击 `index.html` 以 `file://` 运行。Vite 模块和 `/models/...`、`/environments/...` 资源需要本地 HTTP 服务。

生产构建与本地预览：

```bash
npm run build
npm run preview
```

## 2. 主要功能

- 加载 `car-concept.glb` 高质量车模；主模型失败时回退到 `nova-x.glb`。
- 鼠标拖动环绕旋转、滚轮缩放、重置 Hero View。
- 直接点击 `BodyDoorLWindow`、`BodyDoorRWindow` 真实 Mesh 控制左右前窗。
- 玻璃沿模型父节点的局部坐标发生真实几何位移，默认动画 800 ms。
- 主驾、副驾独立控制，以及“全部降下 / 全部升起”。当前“全部”在可见交付中控制两扇前窗。
- 六条规定中文命令：主驾开关、副驾开关、全部开关。
- 麦克风不可用时可展开文字命令输入作为演示降级入口。
- Dark 为默认主题，可切换到浅灰蓝 Light 主题；主题不改变业务状态。

## 3. 操作方式

| 操作 | 结果 |
| --- | --- |
| 在车身区域拖动 | 环绕旋转车辆 |
| 滚轮 | 缩放视角 |
| 点击左右前窗玻璃 | 切换对应车窗开关 |
| 底部车窗按钮 | 打开或关闭对应前窗 |
| “全部降下 / 全部升起” | 同步控制两扇可见前窗 |
| “语音” | 启动一次中文识别 |
| “视角” | 恢复默认 Hero View |
| “浅色 / 深色” | 切换 HMI 主题 |

## 4. 技术架构

```text
index.html / src/styles.css
        │
        ├─ src/main.ts                 输入适配、UI 渲染、统一派发
        ├─ src/domain/windows.ts       WindowCommand + 唯一 WindowStore
        ├─ src/scene/VehicleScene.ts   Three.js、模型、射线、玻璃动画
        ├─ src/voice/commandParser.ts  中文文本 → WindowCommand
        └─ src/voice/speechRecognition.ts
                                        Chrome SpeechRecognition 适配
```

主要技术：Vite、严格 TypeScript、原生 Three.js、GLTFLoader、OrbitControls、Raycaster、Chrome Web Speech API、Vitest、Playwright。

渲染使用 sRGB 输出、ACES Filmic tone mapping、摄影棚 HDRI、柔和区域光、雾面地台和接触阴影。没有加入 Bloom、景深等强后处理。

## 5. 三种入口如何统一到 WindowCommand

项目只有一个 `WindowStore`。任何输入都不能直接修改 Three.js 节点：

```text
3D Raycaster 点击 ─┐
控制栏按钮 ────────┼─→ dispatchWindowCommand(WindowCommand)
中文语音/文字 ─────┘                 │
                                     ▼
                                WindowStore
                              ┌──────┴──────┐
                              ▼             ▼
                        3D 玻璃 position   UI 状态文字/按钮
```

统一命令结构：

```ts
type WindowCommand = {
  target: 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight' | 'all';
  action: 'open' | 'close' | 'toggle';
  source: 'model' | 'panel' | 'voice';
};
```

领域层为四窗预留 ID，但高质量主模型的后侧玻璃合并为单个节点，当前页面只绑定和展示左右前窗。不能把领域预留误写成四窗已交付。

## 6. 3D 模型与许可证

| 资产 | 用途 | 许可证 |
| --- | --- | --- |
| Khronos `CarConcept` | 高质量主模型 | CC BY 4.0 |
| 项目原创 `nova-x.glb` | 加载失败 fallback | CC0 1.0 |
| Poly Haven `PAV Studio 03` | 摄影棚环境反射 | CC0 1.0 |

完整来源、作者、文件指纹和再分发边界见 [docs/assets.md](docs/assets.md)。主模型节点审计见 [docs/car-concept-node-audit.md](docs/car-concept-node-audit.md)。

## 7. Chrome 中文语音要求

- 使用桌面最新版 Chrome，并通过 `http://127.0.0.1:5173/` 访问。
- 第一次使用需要点击“允许”授予麦克风权限。
- 识别语言固定为 `zh-CN`，每次点击只识别一次，不持续监听。
- 浏览器语音服务可能依赖网络、地区和 Chrome 服务可用性，不承诺完全离线。
- 拒绝权限、无麦克风、网络失败或浏览器不支持时，页面会显示中文错误；3D 点击、控制栏和文字命令仍可使用。

支持的演示命令：

```text
打开主驾驶车窗    关闭主驾驶车窗
打开副驾驶车窗    关闭副驾驶车窗
打开全部车窗      关闭全部车窗
```

## 8. 验证

```bash
npm test
npm run build
node tools/verify-driver-window.mjs
node tools/verify-front-right-window.mjs
node tools/verify-control-panel.mjs
node tools/verify-voice-control.mjs
```

浏览器验证脚本使用可控的 SpeechRecognition 测试替身，不等同于真实麦克风准确率测试。最终结果见 [docs/test-report.md](docs/test-report.md)。

## 9. 已知限制

- 高质量主模型只有左右前窗为独立玻璃节点；后侧玻璃合并，未实现左右后窗真实交互。
- 语音只支持规定命令和有限同义词，不是开放式自然语言或大模型对话。
- `SpeechRecognition` 的真实识别质量受 Chrome、权限、网络、地区和现场噪声影响。
- 不连接真实车辆、CAN 总线、账户、云端或后端数据库。
- 未做移动端专项适配；P0 验收环境是桌面 Chrome，最低 1440×900。
- 当前生产 JS 主包超过 500 kB，Vite 会给出体积警告，但不阻塞构建。
- 45 FPS 和“5 秒内可操作”目标没有形成可复跑的性能基准报告，不能标记为已自动证明。
- 模型中方向盘为中央布局；“车辆左侧是主驾驶侧”是面向中国左舵演示的项目约定，不是模型本身的原生语义。

## 10. 交付文档

- [需求与最终范围](docs/requirements.md)
- [AI 协作记录](docs/ai-collaboration.md)
- [资产与许可证](docs/assets.md)
- [测试报告](docs/test-report.md)
- [技术决策](docs/technical-decisions.md)

