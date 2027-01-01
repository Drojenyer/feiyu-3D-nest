# 来源与许可

## 程序与场景

本项目由 [PekolandBBQ / Deepseek-Dafeiyu-Chibi-3D-Model](https://github.com/PekolandBBQ/Deepseek-Dafeiyu-Chibi-3D-Model/tree/0be930ab744774771a6db57101e114da49a13885) 改编。原项目的小屋基于 [menglimi 及贡献者的 astrbot_plugin_private_companion](https://github.com/menglimi/astrbot_plugin_private_companion/tree/e0102767ee452d7561f5d815bc6b9b9847501277/pages/陪伴小屋/assets/voxel-source/panels)。本版保留并迁移了房间寻路代码至 `src/world/navigation.mjs`，重做第一人称入口、室内和庭院、角色、互动、对话服务与测试。公开版代码按 [GNU AGPL v3](LICENSE) 分发。通过网络向用户提供修改版时，请遵守许可证有关提供相应源代码的要求。

公开版预留角色接口，不包含角色。室内使用随仓库提供的 Blender 工程和烘焙贴图，庭院由程序生成。文档截图由无角色版本生成。

## 角色资源边界

原上游角色原型「溟月」来自上善无形，女仆鲸鱼娘版本设计来自 ZipZipPipe。相关[设计说明](https://www.bilibili.com/opus/1247156596114456581)和 [CC BY-NC-SA 4.0](licenses/CC-BY-NC-SA-4.0.txt) 仅作为上游来源记录。原版动作参考 [PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet)，保留其 [MIT 声明](licenses/DSH-Pet-MIT.txt)。

本地兼容层涉及的蓝色大肥鱼 1.12 模型由水原镜制作，耶栗Yaki 负责 MMD 转换绑定。PMX 内嵌说明限定 MMD 视频制作并禁止商用。公开版不含该模型、贴图、转换产物或其截图，不授予对这些外部资源的使用或再分发权。使用其他资源前请核实相关授权。

## 依赖

- [Three.js](licenses/three-LICENSE.txt) 提供 WebGL 渲染和 GLTFLoader。
- [esbuild](licenses/esbuild-LICENSE.txt) 用于构建浏览器代码。
- [Playwright](licenses/playwright-LICENSE.txt) 及 [playwright-core](licenses/playwright-core-LICENSE.txt) 用于端到端测试。相关声明见 [Playwright NOTICE](licenses/playwright-NOTICE.txt) 和 [playwright-core NOTICE](licenses/playwright-core-NOTICE.txt)。

确切版本与依赖完整性信息见 [package-lock.json](package-lock.json)。
