# 数据集与模板开发

## 数据集协议 v1

dataset.json 记录环境、生成参数和资源指纹。config.resolved.yaml 是合并后的配置。manifest.jsonl 按样本序号索引 images 与 annotations 下的相对路径、SHA-256、来源、金额、场景、种子和分组。双主题与增强共享 groupId。分组稳定映射到 splits 中的 train、validation、synthetic-test。合成测试只用于检查生成覆盖。

每张图像对应一份 JSON，包含以下内容。

- business 记录金额分、方向、事件、状态、时间及适用字段。原支付已退还时仍保留原负向交易，另记 refundCents 和 netCents。退款到账以独立 refund 事件表示。
- display 存放页面展示的业务文本，换行片段以换行符连接。
- annotations.lines 保存绘制文字、字号、语义角色和图像坐标。box 采用左上角原点的像素坐标 [x1,y1,x2,y2)，右、下边界不包含。
- entities 通过 lineId 引用文字，start 与 end 按 Unicode 码点计数，左闭右开。fieldLinks 将业务字段映射到可见行。
- ignoredRegions 记录未标注图层和区域。background 层仅描述底图，不能用其整图框遮蔽上层文字。覆盖级别 partial，不能用于整页穷尽式文字检测。标注直接来自绘制过程。
- page 记录主题、设备、状态栏及校准来源。existing 表示既有实现，reference 表示参照截图实现，derived 表示配色推导。后者包括商家转账浅色、支付宝详情深色、云闪付深色等。
- parentId 与 augmentation 记录增强来源和操作。缩放后重新映射文字框。压缩及模糊不改变坐标。

reports 目录提供质量统计、错误、重复记录和 HTML 框选预览。相同文件哈希按配置拒绝重复入索引。相同感知哈希只作提示，固定布局下需要人工核对。中断日志在 .state 下，保留该目录才能续跑。使用外部输入时请先脱敏，配置、图片与标注都会保存用户提供的值。默认模板和生成示例仅供合成数据测试。

## 扩展模板

1. 在 `js/apps/<app>/registry.js` 注册模板 ID、业务类型、方向、状态、字段与双主题校准状态，并在该 app 的 `index.js` 提供生成器。页面选择项由注册表动态生成，不需要修改 `index.html`。
2. 添加 `templates/<app>/<screen>/main.js`，目录中的 app 使用注册表平台名，页面路径由 `templatePath()` 解析。应用内共用代码、编辑器、随机化和资产放 `templates/<app>/_shared/`；跨应用表单内核放 `templates/_shared/`。独立页面导出 template，包含 config、assets、getControlsHTML、draw；可编辑页面另导出 createEditor，需要 Web 随机化的页面导出 randomize。
3. 使用 config.palette 选择颜色。资产相对站点根目录定位。状态栏前景与主题分开。应用专属主题特例放在 `js/apps/<app>/theme.js`，通过基模板与注册表钩子调用。
4. 应用业务生成和 `business.js`/`generator.js` 放在 `js/apps/<app>/`，只在 `js/core/` 放跨应用流程与金额、订单、分页、分组等基础能力。采集附加字段、数据集校验和专属配置通过 app 的 `capture.js`、`dataset.js`、`config.js` 钩子提供。绘制业务文字时向 ctx.fillText 追加第五个参数作为字段名。用 null 明确装饰文本。每个换行片段单独绘制，并检查日期、金额正负号和可见范围。
5. 使用 node --test、node tests/browser.mjs 检查静态资源、业务逻辑、Web 控件和 CLI 渲染。对两种主题执行设备截图对照。私有截图、原始交易编号及可识别头像不得作为测试夹具提交。

## 验收命令

```sh
node --test
npm run test:browser
node tests/cli.mjs
node tests/audit.mjs ./output
```

浏览器测试覆盖 58 种模板和主题组合，另将转账页相同输入的 Web PNG 与 CLI PNG 做逐字节对比。CLI 集成测试在临时目录检查 1 和 4 个并发任务、损坏文件恢复、部分完成日志和外部输入。最后一条从已生成的数据集中对每种组合抽取 20 张原始图，检查字段完整性与编号换行，更新 reports/preview.html。每种组合少于 20 张时该项会失败。

京东白条列表使用 v2 和逐行金额关联。详情仍兼容 v1，预授权解冻允许零金额。详见[多笔交易与月份汇总](./jd-baitiao/README.md)。原有单笔模板的并发恢复回归可用 `node tests/cli.mjs --legacy` 单独运行。

[微信支付与账单](./wechat/README.md)和[支付宝支付与账单](./alipay/README.md)分别说明各平台的页面、单号和批量配置。

[工行模板](./icbc/README.md)区分账户余额与统计收支。工行列表不显示月汇总数字，按日共享日期标签。

[云闪付交易记录与支付消息](./unionpay/README.md)分别支持带符号的按月流水和无符号的通知卡片。

[抖音订单](./douyin/README.md)保留应付、实付、优惠、运费、退款金额及推荐价格的不同角色。

[拼多多订单](./pdd/README.md)支持先用后付与实际扣款渠道分开标注。

[淘宝购物及闪购](./taobao/README.md)区分关闭、取消和实际付款，并将推荐区价格单独标注。

外部 JSONL 可给每行指定非负安全整数 globalIndex。相同版本、配置和种子下，该值代替批内序号派生随机流。请同时指定稳定 groupId。manifest 序号和文件名仍为批内位置。

跨并发重放时可设置 `MOCKSCREEN_SOFTWARE_CANVAS=1` 禁用加速 2D Canvas。该选项进入任务签名。不同浏览器、字体或驱动仍可能改变像素，释放原图前要对照摘要。

`batch --replay` 在内存中完成绘制与标注检查，输出独立的 replay.jsonl，每行包含批内 index、imageSha256 与 label。不落第二套图片，不创建训练清单或恢复日志。请使用空目录，该选项不能与 --resume 同用。原始 batch 任务仍保留原有校验与恢复行为。

`batch --max-image-bytes 1610612736 --min-free-bytes 21474836480` 为当前生成目录设置图片写入上限并检查磁盘余量。恢复时计入已有图片；原子替换期间原文件与临时文件同时计费。超限后可增加预算再用原配方 --resume，预算参数不改变样本内容。多任务共享磁盘时由调用方分配各任务额度。
