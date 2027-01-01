# Feiyu 3D Nest · 三维小窝

用 Three.js 制作的第一人称室内与庭院。你可以沿石板路走到秋千旁，也可以在客厅玩球、下五子棋或打牌。光照随设备的本地时间变化。

**公开版默认不显示角色。** 场景、玩家操作和三款单机桌游可独立运行。已预留[自制角色接入接口](docs/character.md)，模型加载后再启用对话、角色动作和日常活动。

![日光客厅](docs/home.webp)

## 在本机运行

需要 Node.js 22 或更新版本、npm 和支持 WebGL 2 的浏览器。仓库已包含可运行的场景，无需 Blender、额外模型或在线 AI 服务。

```sh
git clone https://github.com/Drojenyer/feiyu-3D-nest.git
cd feiyu-3D-nest
npm ci
npm run preview
```

打开 [http://127.0.0.1:4173](http://127.0.0.1:4173)。右上角的「小窝活动」可以带你走到餐桌、床边、秋千或游戏桌。使用 [经典场景](http://127.0.0.1:4173/?style=classic) 可以切换到轻量版家具。按 Ctrl+C 关闭服务。

| 操作 | 控制 |
| --- | --- |
| 移动、快走、环顾 | WASD、Shift、鼠标拖动 |
| 拿球或投球、轻放 | Q、X |
| 离桌 | Esc |

使用右上角菜单可以自动走到游戏桌、院子或客厅。拖动视角或按 WASD 可随时接管。

## 桌游

在「小窝活动」里前往游戏桌，靠近后点击「开始」。按 Esc 或点击「离桌」退出。对手决策都在浏览器本地执行。

| 五子棋 | 抓龟 |
| --- | --- |
| ![三维棋盘](docs/gomoku.webp) | ![鲸鱼牌背](docs/cards.webp) |

- **五子棋** 使用 15 路自由规则。执黑先行，点击交叉点落子，连成五子或以上获胜。
- **抓龟** 使用 52 张普通牌和一张鬼牌。开局消掉同点数的对子，双方轮流抽牌。点击对方的牌背，先清空手牌的一方获胜。
- **双人梭哈** 采用一暗四明。每局各有 100 枚虚拟筹码，底注各 5 枚。每轮明牌较大者先行动，同点数由玩家先行。双方看牌或跟注后发下一张明牌，可加注、弃牌或梭哈。平手平分底池。

![花树小院与秋千](docs/garden.webp)

## 接入自己的对话程序

接入角色之前，浏览器不会订阅角色指令或发送玩家发言。服务端仍可独立调试。

本地 Node 服务提供 [JSON 和 SSE 接口](API.md)。也可以将以下内容保存成 UTF-8 的 `hello.json`，将副本放入启动后生成的 `runtime/inbox/`。服务会将处理过的文件移到归档目录。

```json
{"text":"一起去院子里玩吧！","expression":"happy","action":"wave","durationMs":4500}
```

从 `/api/messages/stream` 订阅玩家消息，向 `/api/character` 发送角色回复。服务没有内置语言模型，默认只监听本机，不应直接暴露到公网。

## 开发和测试

```sh
npm run build
npx playwright install chromium
npm test
```

Windows 已安装 Edge 时，可在 PowerShell 设置 `$env:PLAYWRIGHT_CHANNEL="msedge"` 后运行测试。测试覆盖场景导航、物理、服务端接口、三个桌游及无角色页面。特定本地骨架的额外集成测试由 `npm run test:local` 运行，不属于公开版的前置条件。

| 目录 | 内容 |
| --- | --- |
| `src/character` | 模型入口、表情、骨骼和角色视角 |
| `src/player` | 第一人称控制、双手与输入 |
| `src/world` | 房间、庭院、寻路、材质和时间变化 |
| `src/games` | 皮球、棋盘、扑克牌和本地规则 |
| `server` | 预览服务、文件监听、消息 API |
| `assets` | 场景 GLB、贴图及可编辑 Blender 工程 |
| `tools` | 网站构建与可选的 Blender 场景生成脚本 |
| `tests` | Node 规则测试与 Playwright 实机检查 |

`npm run build` 写入 `dist/`。需要独立生成不包含角色的前端时运行 `npm run build:public`，输出为 `dist-public/`。静态托管不提供 Node 对话接口。模型、运行时收件箱及测试截图与源码分开管理，请勿提交未经授权的角色素材。

## 许可

代码使用 [AGPL-3.0](LICENSE)。上游来源、依赖和外部模型的许可边界见 [第三方声明](THIRD_PARTY_NOTICES.md)。
