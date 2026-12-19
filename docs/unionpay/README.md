# 云闪付交易记录与支付消息

两种模板沿用多笔交易 v2 标注。浅色参考应用截图，深色由项目推导。截图仅包含应用内容，隐藏系统状态栏。交易记录设计画布为 848 × 2048，支付消息为 887 × 2048，导出分辨率由设备决定。

## 生成

```sh
mockscreen generate --input examples/unionpay/list/default.json --output ./output/records
mockscreen generate --input examples/unionpay/messages/default.json --output ./output/messages
mockscreen generate --template unionpay-messages --records 8 --pagination paginate --theme both --output ./output/cards
mockscreen batch --config configs/unionpay/lists.yaml --count 1000 --output ./output/feeds
mockscreen dataset validate ./output/feeds --strict
```

Web 可逐行修改、复制、删除、随机生成及导入导出 JSON。列表按时间倒序，single 只取首屏，paginate 生成所有页面。--records 控制每份生成账单的交易数，--months 指定月份数。外部输入使用 transactions 数组，CSV 按 groupId 合并，编号及尾号用字符串保留前导零。同一批次中共享交易 id 的两个视图归入同一分组。

## 字段与展示

- eventKind 支持 online（网购）、offline（线下消费）、repayment（还款）、transfer_out（转出）、transfer_in（转入）及 credit（入账）。交易记录可用 --list-type all、online、offline、transfer 或 repayment 筛选。
- amount 输入正数元，或以 amountCents 提供整数分。createdAt 使用北京时间。merchant 是展示对象，bank 和 cardType 为模拟银行和卡种，tail 仅接受四位字符串。不要输入真实身份、账户和流水信息。
- 交易记录按筛选后的完整月份汇总，跨页保留月份收支，日期条与当天首笔一起分页。可用 summaries 按 YYYY-MM 提供完整月的 expenseCents 和 incomeCents。转入和入账显示正号，其余显示负号。
- 支付消息每屏最多三张完整卡片，金额使用无符号人民币格式，方向由事件决定。付款成功、入账通知、时间、交易对象和账户分别标注。消息页没有月汇总文字，不为隐藏数据生成文字框。
- annotations.rows 通过 transactionId 和 lineIds 关联每笔交易。交易记录另用 dateLineIds 指向同日共享日期。月收入、月支出和交易金额有独立角色。深色元数据标记为 derived。

### 支付消息金额布局实验

批量 JSONL 中的 `unionpay-messages` 可指定 `"amountLayout":{"align":"left","size":46}`。对齐允许 left、center、right，字号为设计画布中的 28 到 52 整数。省略时仍为居中 37。该参数仅影响绘制与 page 标注，不改变业务记录、交易编号或随机流。配对视图复用 globalIndex 和 groupId，必须放在同一分区。运行 `node tests/amount-layout.mjs` 可核验两种设备、三种对齐及三种字号的金额框和业务一致性。
