# CarConcept GLB 节点与可控部件审计

- 审计日期：2026-08-29
- 文件：`public/models/car-concept.glb`
- 文件大小：11,778,688 bytes
- SHA-256：`C272098089D78C5CD9FD9F24FF50EE8ACF8D932C55F2D55FC10ADB6C8998966B`
- GLB版本：2
- 节点：101
- Mesh：97
- 材质：29
- 动画：0

## 节点树

以下为完整业务相关层级；内饰、硬件等叶子节点均保留原始名称。可运行 `node tools/inspect-glb.mjs public/models/car-concept.glb` 输出101个节点的完整机器清单。

```text
BodyUnderside
├─ BodyWindshield
├─ BodyWindshieldGasket
├─ BodyWindshieldWipers
├─ BodyWindshieldWipersBase
├─ Engine
├─ InteriorCage
├─ InteriorDashMid
├─ InteriorDashSides
├─ InteriorFloor
├─ InteriorFloormats
├─ InteriorMid
├─ InteriorPedalAccel / InteriorPedalAccelArm
├─ InteriorPedalBrake / InteriorPedalBrakeArm
├─ InteriorPillar
├─ InteriorSeatsColor1 / InteriorSeatsColor2
├─ InteriorSeatsFrame1 / InteriorSeatsFrame2
├─ InteriorSteeringBase
├─ InteriorSteeringCylinder
│  ├─ InteriorSteeringEmblem
│  ├─ InteriorSteeringWheel01
│  ├─ InteriorSteeringWheel02
│  ├─ InteriorSteeringWheel03
│  └─ InteriorSteeringWheel04
├─ InteriorSteeringDash / InteriorSteeringDashColumn
├─ InteriorSteeringHandleL / InteriorSteeringHandleR
├─ License Plate
├─ BodyRoofPanel
├─ BodyRearPanelsColor1
│  ├─ InteriorRearHatch
│  ├─ InteriorRearPanels
│  ├─ BodyWindowsRearSides
│  ├─ BodyTurnsignalsRear
│  ├─ BodyTaillightsPanels
│  ├─ BodyTaillights
│  └─ BodyRearwindow
├─ BodyPillars
├─ BodyPanelsColor2
├─ BodyHood
│  ├─ BodyHoodInterior01
│  ├─ BodyHoodInterior02
│  ├─ BodyHoodTopgrill
│  ├─ BodyHoodUnder
│  └─ BodyHeadlights
├─ BodyDoorRColor1
│  ├─ BodyDoorRColor2
│  ├─ BodyDoorRHandle01 / BodyDoorRHandle02
│  ├─ BodyDoorRMirror
│  ├─ BodyDoorRMirrorColor1 / BodyDoorRMirrorColor2
│  ├─ BodyDoorRWindow
│  ├─ BodyDoorRWindowGasket
│  └─ InteriorDoorR01 … InteriorDoorR06
├─ BodyDoorLColor1
│  ├─ BodyDoorLColor2
│  ├─ BodyDoorLHandle01 / BodyDoorLHandle02
│  ├─ BodyDoorLMirror
│  ├─ BodyDoorLMirrorColor1 / BodyDoorLMirrorColor2
│  ├─ BodyDoorLWindow
│  ├─ BodyDoorLWindowGasket
│  └─ InteriorDoorL01 … InteriorDoorL06
├─ WheelFrontL
│  ├─ WheelFrontLRim
│  ├─ WheelFrontLBrakePad
│  ├─ WheelFrontLBrakeDisc
│  └─ tire mesh
├─ WheelFrontR
│  ├─ WheelFrontRRim
│  ├─ WheelFrontRBrakePad
│  ├─ WheelFrontRBrakeDisc
│  └─ tire mesh
├─ WheelRearL
│  ├─ WheelRearLRim
│  ├─ WheelRearLBrakePad
│  ├─ WheelRearLBrakeDisc
│  └─ tire mesh
├─ WheelRearR
│  ├─ WheelRearRRim
│  ├─ WheelRearRBrakePad
│  ├─ WheelRearRBrakeDisc
│  └─ tire mesh
└─ Axles
```

## 材质细节

模型包含独立的 `Glass`、`Paint 1/2`、`Headlight`、`Brakelight`、`Signallight`、`Mirror`、`Tireside`、`Tiretread`、`Rim1/2`、`Disc`、`Brake`、内饰和仪表台材质。使用 clearcoat、transmission、iridescence、emissive strength、material variants 和 texture transform 扩展。

## 可控部件结论

| 部件 | 当前结构 | 结论 |
| --- | --- | --- |
| 左前门及玻璃 | `BodyDoorLColor1` 父节点下有独立 `BodyDoorLWindow` | 可作为未来左侧前门/玻璃控制候选 |
| 右前门及玻璃 | `BodyDoorRColor1` 父节点下有独立 `BodyDoorRWindow` | 可作为未来右侧前门/玻璃控制候选 |
| 后侧玻璃 | 左右后侧玻璃合并为 `BodyWindowsRearSides` | 不能直接独立控制，必须预处理拆分 |
| 尾门 | `BodyRearPanelsColor1` 具有整理后的枢轴和子层级 | 可作为未来尾门控制候选 |
| 引擎盖 | `BodyHood` 具有整理后的枢轴和子层级 | 可作为未来引擎盖控制候选 |
| 四个车轮 | 四个独立父节点，轮毂、刹车盘和轮胎分层 | 结构清晰，但不属于当前预览范围 |

## 本轮接入边界

- 仅把模型作为整车浏览器预览资产。
- 不映射现有 `frontLeft/frontRight/rearLeft/rearRight` 车窗配置。
- 不增加车门、车窗、轮胎或灯组控制。
- `nova-x.glb` 保留作为加载失败 fallback 和原四窗结构参考。

