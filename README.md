# chouka

看台藏卡是一款中文足球球星卡收藏游戏。首版有 45 张卡，其中 15 张为真实球员。领包、抽卡、升级、图鉴和最佳十一人都在浏览器中运行。

## 本地预览

在本文件所在的目录打开终端，任选一个已有的工具启动静态服务器。


```sh
# Python 3
python -m http.server 8080 --bind 127.0.0.1

# 或使用 Node.js 和 npm
npx --yes http-server . -a 127.0.0.1 -p 8080 -c-1
```

打开浏览器访问 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。请从 HTTP 地址打开站点，浏览器需要读取独立的 `players.json` 和 JavaScript 模块。用同一浏览器、同一网址和端口可继续原进度。存档保存在浏览器的 localStorage 中。

## 编辑卡池

卡池在仓库根目录的 `players.json`。下面是一条可复制到数组中的球员记录，示例画像使用站点自带图片。添加前请为新卡换用对应的画像路径，数组记录之间用逗号分隔。

```json
{
  "id": "chen-hai-01",
  "playerId": "chen-hai",
  "name": "陈海",
  "latin": "Chen Hai",
  "fictional": true,
  "country": "中国",
  "countryCode": "CHN",
  "mainPosition": "LB",
  "otherPositions": ["LWB", "LM"],
  "rarity": "R",
  "description": "擅长在边路协防，抢回球后喜欢沿边线推进。",
  "scores": [83, 54, 75, 72, 85, 81],
  "portrait": "assets/players/ines.svg",
  "portraitPosition": "50% 30%",
  "age": 20,
  "preferredFoot": "left",
  "league": "中超",
  "careerStatus": "active",
  "enabled": true
}
```

- **新增球员**　使用唯一的卡牌 `id`，建议用小写字母、数字和连字符。同一球员的不同版本应使用不同卡牌 `id`，共用 `playerId`，这样阵容只允许其中一张同时上阵。首次创建后保留这两个 ID。主位置、兼容位置代码见 `js/rules.js` 中的 `POSITIONS`。没有兼容位置时可省略 `otherPositions` 或写空数组。
- **更换画像**　把图片放进 `assets/players/`，更新 `portrait`，例如 `assets/players/chen-hai.webp`。可用 JPG、PNG、WebP、AVIF 或 SVG。用 `portraitPosition` 微调照片裁切，格式为水平百分比和垂直百分比。
- **修改评分**　`scores` 依次为速度、射门、传球、盘带、防守、身体，每项是 0 到 100 的整数。这六项相加决定阵容战力。已有卡的可选 `rating` 字段仅指定右下角展示的卡面评分，省略时取六维平均值的四舍五入结果。更新评分或简介时保留原 `id`。
- **停发旧卡**　把 `enabled` 改成 `false`，保留整条记录和画像。旧卡退出抽取池，收藏者依然可以查看、上阵和统计战力。每档稀有度始终要有至少一张启用的卡。
- **检查修改**　保存文件后刷新本地 HTTP 页面。新增卡会出现在图鉴中，已收藏卡的详情会读取当前数据。出现数据错误时，页面会显示对应卡牌 ID 或记录序号。

## 配置卡包

- `age` 是卡牌档案年龄，按资料维护时录入。惯用脚 `preferredFoot` 填 `left`、`right` 或 `both`。`league` 填卡牌档案记录的联赛，允许沿用历史联赛。生涯状态 `careerStatus` 填 `active` 或 `retired`。国家主题使用 `countryCode`。缺少某字段的卡不会命中要求该字段的主题。
- 在 `js/packs.js` 的 `PACKS` 中添加唯一包种 ID，再设置 `name`、`label`、`group`、`skin`、`weight` 及主题的 `description` 和 `filter`。例如 `filter: { league: '西甲', preferredFoot: 'left' }` 要求两个条件同时满足。`positions` 可以匹配主位置或任一副位置，`maxAge` 过滤档案年龄。`ROOKIE_MAX_AGE` 是新秀包的年龄上限，目前为 21。
- `minimum` 控制最低稀有度。主题包只抽符合条件且 `enabled: true` 的卡，空稀有度的概率归入包内最低可抽档，完全没有候选时禁用开包。新增主题建议先配置符合条件的 N 或 R 卡。
- `weight` 是升级奖励的相对权重。每升一级当场确定一个待领包种，一次可手动领取全部。定时领取继续独立发放普通包。

## 文件与规则

- `index.html` 是站点入口，`css/` 管理页面布局、夜场主题和揭卡动效。
- `js/rules.js` 管理概率、奖励、经验、战力和阵型。十连逐张结算，升级后从下一张开始使用新概率。
- `js/save.js` 统一保存库存、奖励时间、经验、等级、收藏、阵容、待领升级奖励和最近一轮开包结果。整轮抽取在演出前一次写入。版本 3 可读取旧版存档，旧库存会保留，新包种从 0 开始。
- `assets/` 存放本地图片和字体。照片来源与许可见 [图片署名](assets/CREDITS.md)。

## GitHub Pages

将 `index.html`、`players.json`、`css/`、`js/`、`assets/` 和本文件保留在仓库根目录。进入仓库 **Settings → Pages**，选择 **Deploy from a branch**，分支选 **main**，目录选 **/ (root)**。发布后从 [GitHub Pages 的 /chouka/ 地址](https://zhaochenjie2025.github.io/chouka/) 访问。静态资源通过相对路径加载。
