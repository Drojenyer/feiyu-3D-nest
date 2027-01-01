# Feiyu 3D Nest · 本地对话 API v1

启动项目时运行 `npm run preview`。网页和接口共用 http://127.0.0.1:4173 。如设置了 PORT，以下地址同步替换端口。公开版默认没有模型，角色指令不会显示在画面上。完成[角色接入](docs/character.md)后，打开网页并等待角色出现。升级服务后，已打开的旧页面需要刷新。

接口负责传递消息、在网页中播放动作和显示文字。回复内容由接入的程序决定，服务本身不调用语言模型或语音合成。玩家靠近角色后，按 Enter 或点「说话」打开输入框，Enter 发送，Esc 取消。输入期间屏蔽游戏快捷键。输入时角色停在原地并看向玩家。发送成功或取消后恢复原活动。发送失败时保留输入，按 Esc 可退出。

## 快速接入

保存以下内容为 UTF-8 文件 `reply.json`。

```json
{
  "text": "今天阳光很好，要去院子荡秋千吗？",
  "expression": "love",
  "action": "wave",
  "durationMs": 5500
}
```

在 Windows PowerShell 中执行下面的命令。每次提交发送一个 JSON 对象，文件内容直接作为请求体。

```powershell
$base = 'http://127.0.0.1:4173/api'
Invoke-RestMethod "$base/health"
Invoke-RestMethod "$base/character" -Method Post -ContentType 'application/json; charset=utf-8' -InFile .\reply.json
Invoke-RestMethod "$base/messages?after=0" | ConvertTo-Json -Depth 5
```

也可以把文件放进项目的 `runtime/inbox/`。目录由预览服务创建。两种方式任选一种，使用两次会播放两次。

## 接口一览

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | /api/health | 获取版本、角色订阅连接数 clients、可用表情 expressions 和动作 actions |
| POST | /api/character | 发送角色指令，返回 202 |
| GET | /api/messages | 读取玩家消息，返回 JSON |
| GET | /api/messages/stream | 实时订阅玩家消息，SSE 事件名为 player |
| POST | /api/messages | 网页提交玩家发言，返回 201。也可用于本地联调 |
| GET | /api/character/stream | 小窝网页订阅角色指令，SSE 事件名为 character |

### 角色指令

`POST /api/character` 的请求头为 `Content-Type: application/json`。text、expression、action 至少提供一项，省略的项不单独触发。只发文字时会显示头顶气泡，并带轻微口型。长台词会在气泡内自动滚动。角色离开画面或头顶空间不足时，气泡会移到可见区域。

| 字段 | 类型 | 含义 |
|---|---|---|
| text | string | 1–300 个 UTF-16 代码单元，按纯文本显示，支持换行 |
| expression | string | neutral 自然、smile 微笑、happy 开心、blush 脸红、squint 眯眼、angry 生气、love 喜欢、surprised 惊讶、sad 难过、wink 单眼眨眼 |
| action | string | none 无附加动作、nod 点头、shake 摇头、wave 挥手、dance 跳舞、jump 跳一下 |
| durationMs | integer | 800–30000 毫秒。默认按字数取 1200 + 长度 × 130，限制在 3200–30000 毫秒 |
| replyTo | integer | 可选，原玩家消息的正整数 id，原样传递以匹配上下文 |

示例响应如下。listeners 是发送时订阅角色指令的连接数，可能包含调试程序。202 表示服务已接收，不代表动作已经完成。

```json
{"event":{"id":1800000000000002,"type":"character","createdAt":"2026-12-28T08:00:05.000Z","text":"好呀！","expression":"happy","action":"nod","durationMs":3200,"replyTo":1800000000000001},"listeners":1}
```

角色指令按接收顺序播放。表情与点头、摇头可以叠加在日常行为上。进餐、睡眠、摆荡、捡球等占用身体的活动和已有玩家手势优先，挥手、跳舞、跳跃在身体被占用期间会受限，不会取消原活动或在结束后补播。指令不改变角色目的地，不切换跟随模式。jump 只在开始阶段跳一次。每个网页最多保留 20 条待播指令，超出时淘汰最早的待播项。

### 玩家发言

`POST /api/messages` 接收 text，长度限制同上。location 可选 room 或 yard，表示玩家位置。activity 可选，最多 80 个 UTF-16 代码单元，是发送时的角色状态描述。网页发送前可勾选「附角色视角」，默认关闭。启用后，消息增加可选字段 `screenshot`，值为 `data:image/jpeg;base64,...` 字符串。当前网页按角色当时的眼位和头部朝向渲染 640 × 360 JPEG，不采集桌面、输入框或其他窗口。该字段随 JSON 查询和 SSE 事件一起传递。未勾选时省略。

服务器生成 id 和 UTC 时间。返回结构与角色指令相同，type 为 player，listeners 对应玩家消息订阅数。

`GET /api/messages?after=0` 返回 id 严格大于 after 的玩家发言，从早到晚排列。省略 after 时读取当前保留的全部玩家消息。下次传回 next 即可增量读取。空结果返回空数组并保持游标。

```json
{"messages":[{"id":1800000000000001,"type":"player","createdAt":"2026-12-28T08:00:00.000Z","text":"一起去小院吗？","location":"room","activity":"正在看你"}],"next":1800000000000001}
```

### 实时订阅与回复

以下命令持续输出玩家发言。另开窗口使用上面的 POST 即可回复。

```powershell
curl.exe -N http://127.0.0.1:4173/api/messages/stream
```

SSE 每条事件的 data 是单个 JSON 对象，结构与 POST 响应的 event 一致。初次订阅玩家流默认只推新消息，加 `?after=0` 可从现存历史开始。连接就绪有 ready 事件，每 15 秒发送注释心跳。断线可用 Last-Event-ID 请求头恢复，优先于 after。按 id 去重，忽略 ready 和注释行。下面的 Python 示例只用标准库，会给每条新玩家发言回一句固定文本。可将回复生成部分替换成自己的程序。

```python
import json
from urllib.request import Request, urlopen

base = "http://127.0.0.1:4173/api"
with urlopen(base + "/messages/stream") as stream:
    for line in stream:
        if not line.startswith(b"data: "):
            continue
        msg = json.loads(line[6:])
        if msg.get("type") != "player":
            continue
        print(msg["text"], flush=True)
        reply = dict(text="听到啦！", action="nod", expression="smile", replyTo=msg["id"])
        req = Request(base + "/character", json.dumps(reply).encode(),
                      {"Content-Type": "application/json"})
        with urlopen(req, timeout=5) as result:
            print(json.load(result), flush=True)
```

### 文件监听

只扫描 `runtime/inbox` 顶层普通 .json 文件，每 500 毫秒检查一次，连续两次大小与修改时间相同才处理。同批按文件名排序。建议先写入 .tmp，完成后在同一目录改名为 .json。放入的文件会被移出收件箱，请投放副本。

- 成功文件保存在 `runtime/processed/`，以时间和随机 ID 重命名。
- 失败文件保存在 `runtime/rejected/`，同名 .txt 记录原文件名及原因。修正后重新投放。
- 这些文件在本地保留，按需清理。网页静态目录不会公开 runtime。玩家消息默认只在内存中，外部程序通过 SSE 或 JSON 查询读取。

### 运行边界

- 使用本地 Node 预览服务。单独托管 dist 目录不会启动 API。只监听 IPv4 回环地址，不开放跨域访问。没有登录系统，本机进程可以读写。不要直接映射到公网。
- 多个小窝标签页共享消息，在线页面均收到指令。没有角色订阅连接时，最近 60 秒内最多 20 条待发送指令会交给首个连接的页面。直接订阅角色流的调试客户端也会消耗离线队列。
- 每个方向在内存保留最近 200 条事件。角色断线补发仅限最近 60 秒。重启后内存历史清空，已处理的文件不会自动重放。没有持久化送达保证。
- 角色指令和收件箱文件上限 16 KiB，玩家消息含截图上限 256 KiB。内存中截图字符串合计最多保留约 3 MiB，超出时先移除旧消息的截图字段，文字仍按原有条数保留。错误格式为 `{"error":"原因"}`。400 表示 JSON、字段或游标不合法，403 表示来源不允许，404 表示路径或方法不匹配，413 表示请求过大，415 表示请求类型不正确。无效字段与未列出的枚举值会被拒绝。
