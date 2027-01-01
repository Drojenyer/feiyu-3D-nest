# 接入自制角色

公开仓库不附带角色模型。没有模型时，场景仍可以正常游览，牌桌与五子棋使用本地电脑对手。网页不创建角色碰撞体，不会订阅角色对话事件。

## 最小接入

1. 在项目根目录创建 `local-character/`，放入有权使用的自制模型，命名为 `resident.glb`。请使用嵌入材质和贴图的单文件 GLB。
2. 可选创建 `local-character/settings.json`。下例将高度设为 1.57 个场景单位，正面朝向 +Z，旋转角使用弧度。
3. 重新运行 `npm run preview` 并刷新页面。模型成功加载时，主画布的 `data-resident` 属性为 `custom`。资源缺失时会进入 `none` 场景模式。

```json
{"height":1.57,"yaw":0,"credit":"自制角色 · 作者名"}
```

加载器按包围盒缩放并将模型下沿对齐地板。普通静态模型可以随根节点移动和转向。精确的手脚动作、表情和视线需要适配骨骼及形态键。此接口不自动重定向任意骨架。

## 动作适配

| 文件 | 职责 |
| --- | --- |
| [load.mjs](../src/character/load.mjs) | 加载模型、设置尺寸和挂点。支持自己的加载器返回 `{model, source}` |
| [companion.mjs](../src/character/companion.mjs) | 状态机、骨骼驱动、手臂逆运动学、表情与对话注视 |
| [secondary-motion.mjs](../src/character/secondary-motion.mjs) | 可选发束和尾部弹簧 |
| [first-person.mjs](../src/player/first-person.mjs) | 将模型加入场景并接入交互与聊天 |

现有控制器按运行时骨骼名匹配。头部为 `頭`，躯干为 `上半身`。左右两侧分别用 L 和 R 后缀，手臂使用 `腕L`、`ひじL`、`手首L`，腿部使用 `足DL`、`ひざDL`、`足首DL`。缺失的关节会跳过。没有头骨时，加载器创建虚拟眼位用于对话截图。

表情数组顺序见 `companion.mjs` 导出的 `expressions`。若形态键名称或顺序不同，请在加载阶段按自己的模型进行映射。对话使用 Enter 打开和发送，Esc 取消。输入期间暂停角色活动，结束后恢复。消息协议见 [API.md](../API.md)。

## 发布前检查

`local-character/`、旧版适配器的本地资源、`runtime/`、`previews/` 和构建输出均由 Git 忽略。不要将含私有模型的本地 dist 分享给他人。运行 `npm run build:public` 可另行生成不读取角色文件的 `dist-public/`。
