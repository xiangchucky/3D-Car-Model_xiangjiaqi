# 资产与许可证记录

## CarConcept 高质量主预览模型

- 文件：`public/models/car-concept.glb`
- 主页面：`https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept`
- 原始下载：KhronosGroup/glTF-Sample-Assets 官方仓库
- 作者与版权：© 2024 Darmstadt Graphics Group GmbH；Eric Chadwick 负责模型优化与纹理
- 许可证：Creative Commons Attribution 4.0 International
- 文件大小：11,778,688 bytes
- SHA-256：`C272098089D78C5CD9FD9F24FF50EE8ACF8D932C55F2D55FC10ADB6C8998966B`
- 修改情况：本轮未修改几何和纹理，只作为整车预览接入
- 商标边界：模型中的 Khronos / 3D Commerce 标识遵循来源仓库的商标说明
- 节点审计：见 `docs/car-concept-node-audit.md`

## NOVA X 概念车模型

- 文件：`public/models/nova-x.glb`
- 作者：本项目原创，由程序化建模脚本生成
- 生成日期：2026-08-29
- 来源脚本：`tools/generate-car-model.mjs`
- 许可证：CC0 1.0 Universal（公共领域贡献）
- 允许用途：修改、演示、复制、随项目再分发
- 商标边界：NOVA X 为虚构概念车，不对应真实车企或量产车型
- 节点约束：`window_front_left`、`window_front_right`、`window_rear_left`、`window_rear_right` 为独立玻璃节点
- 当前用途：主模型加载失败时的 fallback；保留，不删除

## 运行时依赖

- Three.js：MIT License，仅作为 npm 依赖使用。
- 页面图形与图标：CSS 和内联 SVG 原创实现，无外部图片资产。
