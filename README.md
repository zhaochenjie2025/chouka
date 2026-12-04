# chouka

看台藏卡是一款中文足球球星卡收藏游戏。领包、抽卡、升级、图鉴和最佳十一人都在浏览器中运行。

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

卡池在仓库根目录的 `players.json`。下面分别是场上球员和门将的填写示例。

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
  "rating": 76,
  "description": "擅长在边路协防，抢回球后喜欢沿边线推进。",
  "scores": [83, 54, 75, 72, 85, 81],
  "portrait": "assets/players/ines.svg",
  "portraitPosition": "50% 30%",
  "birthDate": "2006-06-18",
  "heightCm": 179,
  "preferredFoot": "left",
  "weakFootFrequency": 3,
  "weakFootAccuracy": 4,
  "league": null,
  "careerStatus": "active",
  "enabled": true
}
```

```json
{
  "id": "lin-yue-01",
  "playerId": "lin-yue",
  "name": "林越",
  "latin": "Lin Yue",
  "fictional": true,
  "country": "中国",
  "countryCode": "CHN",
  "mainPosition": "GK",
  "otherPositions": [],
  "rating": 78,
  "description": "善于单刀出击，常用长传发动反击。",
  "scores": [64, 28, 70, 48, 80, 74],
  "goalkeeperScores": {
    "diving": 82,
    "reflexes": 84,
    "handling": 78,
    "positioning": 80,
    "rushing": 85,
    "kicking": 77
  },
  "portrait": "assets/players/amara.svg",
  "heightCm": 188,
  "preferredFoot": "both",
  "weakFootFrequency": null,
  "weakFootAccuracy": null,
  "enabled": true
}
```

- **新增球员**　使用唯一的卡牌 `id`，建议用小写字母、数字和连字符。同一球员的不同版本应使用不同卡牌 `id`，共用 `playerId`，这样阵容只允许其中一张同时上阵。首次创建后保留这两个 ID。主位置、兼容位置代码见 `js/rules.js` 中的 `POSITIONS`。没有兼容位置时可省略 `otherPositions` 或写空数组。
- **更换画像**　把图片放进 `assets/players/`，更新 `portrait`，例如 `assets/players/chen-hai.webp`。可用 JPG、PNG、WebP、AVIF 或 SVG。用 `portraitPosition` 微调照片裁切，格式为水平百分比和垂直百分比。
- **修改评分**　场上球员的 `scores` 依次为速度、射门、传球、盘带、防守、身体。主位置为门将的卡使用 `goalkeeperScores` 的扑救、反应、手控、站位、出击、开球，开球衡量用脚发球的距离和落点控制。各项通过 0–100 的整数评定，缺项填 `null`。阵容战力相加各位置适用的已知分数，图鉴排序时缺项排在末尾。门将记录仍保留 `scores` 供旧数据兼容。总评 `rating` 独立决定稀有度和总评排序。更新资料时保留原 `id`。
- **录入身体资料**　`heightCm` 使用厘米，缺项填 `null`。惯用脚 `preferredFoot` 填 `left`、`right`、`both` 或 `null`。可在 `profileSources` 按字段记录来源。
- **用脚评级**　`weakFootFrequency` 衡量球员主动使用非惯用脚的倾向，从 1（极少）、2（较少）、3（有时）、4（经常）到 5（非常经常）。`weakFootAccuracy` 衡量非惯用脚传球、射门等动作的稳定程度，从 1（很不稳定）、2（偏低）、3（一般）、4（稳定）到 5（非常稳定）。两项分别评定，缺乏依据时填 `null`。确认双脚均衡且未区分主副脚时填 `both`，两项在详情显示「不适用」。
- **离世资料**　有明确来源时填 `deceased: true` 和 `deathSource`，只有日期精确到日并有可追溯来源时才填 `deathDate`。离世球员的当前俱乐部和联赛留空。
- **停发旧卡**　把 `enabled` 改成 `false`，保留整条记录和画像。旧卡退出抽取池，收藏者依然可以查看、上阵和统计战力。每档稀有度始终要有至少一张启用的卡。
- **检查修改**　保存文件后刷新本地 HTTP 页面。新增卡会出现在图鉴中，已收藏卡的详情会读取当前数据。出现数据错误时，页面会显示对应卡牌 ID 或记录序号。

## 配置卡包

- `birthDate` 按 `YYYY-MM-DD` 填写，系统按生日和当天日期计算周岁。虚构球员的生日属于档案设定。惯用脚 `preferredFoot` 填 `left`、`right` 或 `both`。双脚球员和未知惯用脚均不会匹配指定左脚或右脚的主题。生涯状态 `careerStatus` 填 `active`、`retired` 或 `null`。国家主题按三字母 `countryCode` 匹配。缺资料的字段可填 `null` 表示未知。
- 在 `js/themes.js` 的 `THEMES` 中配置主题包。保留包种 ID，在记录中维护显示名称、`filter` 和 `enabled`。例如 `filter: { league: '西甲', preferredFoot: 'left' }` 要求两个条件同时满足。`positions` 可以匹配主位置或任一副位置。`minAge`、`maxAge` 的边界包含在筛选范围内。三个年龄主题均要求现役。
- 可发放的主题包须开启 `enabled`，并有至少一张符合条件且参与抽取的 N 或 R 卡。设为 `false` 可暂停发放，已领取的库存仍保留。玩家有库存时，主题池还有候选就可以打开。缺失稀有度的概率归入该池最低可抽档，完全没有候选时禁用开包。
- 联赛主题只匹配已确认现役且有当前俱乐部和联赛的球员。核验后填写 `club`、`league`、`clubStatus: "confirmed"`、`clubSource` 和 `clubVerifiedAt`。退役球员和自由球员的当前俱乐部及联赛留空，历史球队可记录在 `formerClubs`。
- 总评统一决定稀有度。超过 95 为 UR，90–95 为 SSR，80 至低于 90 为 SR，65 至低于 80 为 R，低于 65 为 N。卡面和抽卡使用同一分档函数。
- [球员数据与核验](PLAYER-DATA.md)记录了真人球员分档、批次、可分发数据来源和后续资料缺口。

## 批量导入

将已核验记录整理成 JSON 数组。新增记录使用与 `players.json` 相同的字段和稳定 ID，同时填写 `sourceIds`、`sourceVersion` 和核验日期。旧卡更新可只提交变更的字段，但须包括 `id`、`playerId`、`fictional: false`、`latin`、`birthDate` 和 `sourceIds`，并设置 `priorCard: true`。无依据的总评填写 `rating: null`，同时设置 `enabled: false` 等待补评。来源只有综合逆足等级时可将原值和量表记录在 `weakFootOverall` 及 `profileSources`，两项独立评分保持空值。

```bash
node scripts/import-players.mjs normalized-batch.json
```

脚本按来源 ID 和规范化姓名加生日匹配，保留现有卡牌 ID 和球员 ID。出现身份冲突会停止写入。重复导入同一批不会再次新增。为图片提供原文件页、作者、许可和许可链接，各字段可以记录在 `portraitSource`。

## 定时领取与升级领奖

- `js/packs.js` 的 `TIMED_REWARD` 集中配置间隔、批数上限、每批三类包的数量和保底包权重。默认每 10 分钟积攒一批，最多 3 批。每批含 10 普通、6 主题、4 保底。主题包等概率抽取，同批选完一轮后才允许重复。没有可发主题时，对应的名额用 R 保底包补齐。
- `guaranteedWeights` 默认为 R 保底 89.9、SR 保底 10、SSR 保底 0.1。该配置用于定时领包的包种抽取。所选包的出卡概率由开包规则计算。
- `js/packs.js` 中各保底包的 `rates` 是该包 1 级的出卡概率。只提升高于保底门槛的 SSR、UR 档位，增量由该包保底档支付。概率面板与实际抽卡使用同一份计算结果。
- `PROGRESSION` 配置每级经验和 UR 达到上限的等级，默认每级 15 XP。UR 从 `rates.UR` 线性增长至各包的 `urCap`，默认在 51 级达到上限。主题包使用普通包的概率曲线，再按实际卡池分配。
- 卡包记录上的 `weight` 控制独立的升级奖励。每升一级确定一份待领奖励。定时领取和升级领取都只增加库存，领奖过程不消耗卡包。
- `js/packs.js` 的 `LEVEL_MILESTONE` 配置里程碑间隔和奖励包种。默认每达到 10 的倍数等级额外获得 1 个待领取的 SSR 保底包。旧存档进入新版时会补齐已达到的里程碑。每个等级的发放及领取状态单独保存。

## 文件与规则

- `index.html` 是站点入口，`css/` 管理页面布局、夜场主题和揭卡动效。
- `js/rules.js` 管理概率、奖励、经验、战力和阵型。十连逐张结算，升级后从下一张开始使用新概率。
- 开包页可切换经典版和线索揭晓版。线索版是默认项，SSR 和 UR 依次展示国籍、当前俱乐部及完整卡面。已确认离世的球员在俱乐部阶段显示「已离世 · 无俱乐部」。
- `js/save.js` 统一保存库存、奖励时间、经验、等级、星标收藏、各阵型的独立阵容、待领升级奖励、里程碑和最近的开包、定时领取记录。版本 7 首次载入旧存档时会按 15 XP 结算旧经验并保留奖励记录。
- 图鉴按卡牌 ID 保存星标。搜索支持姓名、`latin`、可选的 `aliases`、国籍和俱乐部，并可与星标、稀有度和排序叠加。
- `assets/` 存放本地图片和字体。照片来源与许可见 [图片署名](assets/CREDITS.md)。

## GitHub Pages

将 `index.html`、`players.json`、`css/`、`js/`、`assets/` 和本文件保留在仓库根目录。进入仓库 **Settings → Pages**，选择 **Deploy from a branch**，分支选 **main**，目录选 **/ (root)**。发布后从 [GitHub Pages 的 /chouka/ 地址](https://zhaochenjie2025.github.io/chouka/) 访问。静态资源通过相对路径加载。
