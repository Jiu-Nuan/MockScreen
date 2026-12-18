# 工商银行收支详情和列表

[九份合成示例](../../examples/icbc)按参考画面顺序覆盖还款、紧凑列表、退款、月份横幅列表、充值收起与展开、银联入账收起与展开、补贴入账。默认使用模拟交易数据。详情按 920 × 2048 设计，实际 PNG 使用设备物理像素。浅色参照截图，深色和月份装饰由项目自行绘制。状态栏使用设备预设。

```sh
mockscreen generate --input examples/icbc/details/06-recharge-expanded.json --output ./output/bank-detail
mockscreen generate --template icbc-details --event-kind repayment --amount 365.20 --balance-cents 82000 --expanded --theme both --output ./output/repayment
mockscreen generate --template icbc-list --header-style compact --records 16 --months 2 --pagination paginate --seed 42 --output ./output/ledger
mockscreen batch --config configs/icbc/dataset.yaml --count 1000 --output ./output/bank
mockscreen dataset validate ./output/bank --strict
```

## 业务输入

Web 支持编辑、随机、导入和导出 JSON。收支列表支持添加、复制、删除记录，按交易时间自动排序，同日共享日期及星期，跨页重绘日期。月份样式支持 compact 和 banner。为保持每笔记录完整，单屏不会显示上下边缘的残缺行或没有记录的月份标题。

eventKind 可设为 purchase（消费）、repayment（还款）、refund（退款）、recharge（充值）、subsidy（补贴）、cardless（无卡支付）、credit（银联入账）、withdrawal（提现）。amount 输入正数元，direction 由场景决定。交易时间使用北京时间。每份列表代表一个账户，跨账户请分成不同输入。CSV 按 groupId 合并，同一批数据可通过相同 id 关联详情和列表。

使用 openingBalanceCents 指定期初余额，或通过记录的 balanceCents 指定交易后余额，单位均为分。系统按时间从早到晚推算余额，冲突或透支时拒绝生成。未指定余额时自动生成足够的模拟期初资金。还款默认 excluded，仍影响账户余额。列表收入和支出统计跳过 excluded 项。

## 标注与隐私

详情使用 v1，主金额、余额、交易金额和记账金额各自关联字段。列表使用 v2，annotations.rows 的 dateLineIds 指向共享日期和星期，lineIds 只包含本行文字。交易金额与余额分别使用 transaction_amount、balance_amount。月汇总只用于业务统计，页面没有汇总数字，不生成对应 OCR 标签。

仅用虚构数据。card、account 和 counterpartyAccount 仅接受形如 0000****1111 的掩码字符串。完整账户查询开关只绘制关闭状态。不要把真实姓名、流水号或其他私人信息写入自由文本和输入文件，程序无法自动识别所有个人信息。参考原图、导出的图片、真实输入和本地预览均不得提交。
