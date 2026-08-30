# 资产与许可证记录

- 更新日期：2026-08-30
- 运行时资产总量：19,794,494 bytes，约 18.88 MiB
- 结论：低于项目 25 MB 目标

## 1. CarConcept 高质量主模型

- 文件：`public/models/car-concept.glb`
- 资产页面：`https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept`
- 下载来源：KhronosGroup/glTF-Sample-Assets 官方仓库
- 作者与版权：© 2024 Darmstadt Graphics Group GmbH；Eric Chadwick 负责模型优化与纹理
- 许可证：Creative Commons Attribution 4.0 International
- 许可证文件：`public/models/CarConcept.LICENSE.txt`
- 文件大小：11,778,688 bytes
- SHA-256：`C272098089D78C5CD9FD9F24FF50EE8ACF8D932C55F2D55FC10ADB6C8998966B`
- 源文件修改：没有改写 GLB 几何或纹理
- 运行时处理：自动缩放、居中、阴影标记，以及有限的玻璃/车漆/轮胎环境反射参数收敛；不替换核心 PBR 材质体系
- 当前用途：默认高质量主模型
- 节点审计：`docs/car-concept-node-audit.md`

商标边界：模型中的 Khronos / 3D Commerce 标识遵循来源仓库的商标说明。项目不得暗示与真实车企或 Khronos 存在产品合作。

## 2. NOVA X 程序化概念车 fallback

- 文件：`public/models/nova-x.glb`
- 作者：本项目原创，由程序化建模脚本生成
- 生成日期：2026-08-29
- 来源脚本：`tools/generate-car-model.mjs`
- 许可证：CC0 1.0 Universal
- 许可证文件：`public/models/LICENSE.txt`
- 文件大小：6,478,796 bytes
- SHA-256：`4A1340084F22EF782917027F3F6964696198D0C185DBC30DAD24A460760D1E21`
- 允许用途：修改、演示、复制和随项目再分发
- 节点：四扇玻璃具有独立 `window_front_left/right`、`window_rear_left/right`
- 当前用途：主模型加载失败时的 fallback，不作为最终视觉质量代表

商标边界：NOVA X 是本项目虚构名称，不对应真实车企或量产车型。

## 3. PAV Studio 03 摄影棚 HDRI

- 文件：`public/environments/pav_studio_03_1k.hdr`
- 资产页面：`https://polyhaven.com/a/pav_studio_03`
- 下载来源：Poly Haven 官方 CDN，经官方 API 解析 1K HDR 地址
- 作者：Grzegorz Wronkowski
- 下载日期：2026-08-30
- 许可证：CC0 1.0 Universal
- 许可证文件：`public/environments/PAV_STUDIO_03.LICENSE.txt`
- 文件大小：1,537,010 bytes
- MD5：`3ED3EC416701F2861DED5817B2273DC2`
- SHA-256：`E63DE51C3912A227E6229DD7BFBF40F97AA08E934A6DA8741E68F8CECAF96950`
- 允许用途：商业及非商业使用、修改、演示、复制和再分发；无需署名
- 当前用途：PBR 环境反射和摄影棚照明，不作为可见背景；加载失败时回退 Three.js `RoomEnvironment`

## 4. 页面图形与截图

- 车窗图标、麦克风图标和 HMI 图形：CSS 与内联 SVG 原创实现，无外部图片依赖。
- `docs/screenshots/` 与仓库根目录验证截图：项目运行结果，用作人工验收证据，不参与运行时加载。

## 5. 运行时依赖

- Three.js：MIT License，通过 npm 安装。
- Vite、TypeScript、Vitest、Playwright：开发和验证依赖，许可证随 npm 包分发。

## 6. 再分发检查清单

- 保留 `CarConcept.LICENSE.txt` 和 CC BY 4.0 来源说明。
- 保留 HDRI 的来源与 CC0 记录。
- 不把 CarConcept 描述为项目原创模型。
- 不把 fallback 的四窗结构描述为高质量主模型已具备的能力。
- 若删除或替换资产，必须同步更新文件指纹、节点审计和本文件。
