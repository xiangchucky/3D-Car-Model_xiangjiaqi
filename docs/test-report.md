# 最终测试报告

- 测试日期：2026-08-30
- 结论：核心交互、统一状态、语音降级、主题切换、TypeScript 和生产构建通过
- 测试环境：Windows、Node.js 24.14.0、npm 11.9.0、Chrome 151.0.7922.174
- 浏览器视口：1440×900

## 1. 自动测试结果

| 项目 | 命令或方式 | 结果 | 证据摘要 |
| --- | --- | --- | --- |
| 中文命令 Parser | `npm test -- --run` | PASS | 1 个测试文件，9/9 测试通过 |
| TypeScript | `npx tsc --noEmit` / build 前置检查 | PASS | 无类型错误 |
| 主驾驶真实车窗 | `node tools/verify-driver-window.mjs` | PASS | 打开、关闭、再次点击、拖动不误触、无运行时错误 |
| 副驾驶真实车窗 | `node tools/verify-front-right-window.mjs` | PASS | 打开、关闭、左右隔离、拖动不误触、无运行时错误 |
| 控制栏与统一状态 | `node tools/verify-control-panel.mjs` | PASS | 10 项断言全部通过，面板在 1440×900 内完整显示 |
| 语音事件链与降级 | `node tools/verify-voice-control.mjs` | PASS | 17 项断言全部通过 |
| Light / Dark | Playwright 1440×900 主题检查 | PASS | 默认 Dark、切换 Light、车窗状态不变、无错误请求 |
| Production build | `npm run build` | PASS | Vite 15 个模块，1.47 秒完成 |

## 2. 浏览器交互断言

### 2.1 主驾驶窗

- 初始 `closed / progress=0`。
- 点击真实玻璃后进入 `opening`，最终 `open / progress=1`。
- 打开后的玻璃仍能再次点击并进入 `closing`。
- 最终回到 `closed / progress=0`。
- 在玻璃区域拖动 90×36 px 后保持关闭，没有误触。
- 页面错误、控制台错误和失败请求均为 0。

### 2.2 副驾驶窗

- 初始、打开中、完全打开、关闭中、完全关闭状态均正确。
- 控制右窗时左窗保持关闭，证明两侧状态没有串联。
- 拖动不触发右窗。
- 页面错误、控制台错误和失败请求均为 0。

### 2.3 控制栏同步

通过项目：

1. 左右初始状态文字为“已关闭”。
2. UI 操作后状态进入“正在下降”。
3. UI 能驱动真实左窗 Mesh。
4. 3D 点击后 UI 状态同步。
5. UI 能驱动真实右窗 Mesh。
6. 全部打开时左右前窗同步。
7. 全部关闭时左右前窗同步。
8. 重置视角恢复默认构图。
9. 控制栏在 1440×900 内无遮挡。
10. 无运行时错误和失败请求。

### 2.4 语音和文字降级

通过项目：

- 可控 SpeechRecognition 事件输出“打开副驾驶车窗”，文本经过 Parser 后生成统一命令。
- 语音命令能改变状态并移动真实玻璃。
- 文字入口能开关主驾、副驾和全部前窗。
- 未知命令和矛盾命令均被拒绝。
- 浏览器不支持时显示明确提示并禁用麦克风按钮。
- 权限拒绝时显示中文错误，其他车窗按钮仍可用。

边界：自动测试使用可控 SpeechRecognition 测试替身，只证明事件、Parser、WindowCommand、状态和 UI 链路，不证明真实麦克风识别准确率。

### 2.5 主题

- HTML 初始 `data-theme="dark"`。
- 点击主题按钮后变为 `light`。
- 按钮文字同步变为“深色”，表示下一次可切回 Dark。
- 切换前后主驾驶窗状态快照相同。
- 两种主题均完成 1440×900 截图，且没有控制台错误和失败请求。

## 3. 构建结果

```text
dist/index.html                   6.21 kB │ gzip 2.09 kB
dist/assets/index-HViYV7l7.css   11.31 kB │ gzip 3.28 kB
dist/assets/index-BkR3bfS6.js   625.54 kB │ gzip 162.33 kB
```

构建成功。Vite 提示 JS chunk 超过 500 kB，这是非阻塞警告；本轮没有为了消除警告引入代码拆分，因为会扩大最终交付风险。

## 4. 人工验收记录

以下是用户在开发阶段明确反馈为“人工验收通过”的项目：

- 高质量 `car-concept.glb` 视觉质量。
- 3D 车模加载和拖动旋转。
- 左右前车窗真实 Mesh 点击。
- 中控 UI 控制。
- UI 与 3D 状态双向同步。
- 中文真实语音控制。
- 各核心阶段的 Git checkpoint。

Light / Dark 最终主题截图已生成，仍等待最终交付视觉确认。

## 5. 截图证据

- `docs/screenshots/hmi-dark-theme-1440x900.png`
- `docs/screenshots/hmi-light-theme-1440x900.png`
- `control-panel-verification.png`
- `driver-window-hover.png`
- `driver-window-open.png`
- `front-right-window-open.png`
- `voice-control-verification.png`

## 6. 尚未证明的指标

以下内容不能标记为 PASS：

- 没有独立、可复跑的 45 FPS 性能基准报告。
- 没有把“模型 5 秒内可操作”写成计时断言。
- 当前最终工作区没有重新执行一次干净目录 `npm install`。
- 真实麦克风通过来自人工反馈，没有保存 10 条语音逐条统计表。
- 高质量主模型的左右后窗没有独立节点，因此四窗真实交互未完成。

## 7. 最终判定

最终已交付闭环是：高质量车模、观察交互、左右前窗真实 Mesh 点击、真实几何升降、控制栏、中文语音、统一状态、错误降级和 Dark / Light 主题。

不应对外宣称：四扇高质量车窗全部完成、语音完全离线、已经连接真实车辆、已经证明 45 FPS，或已完成开放式自然语言控制。

