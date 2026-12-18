# 京东白条详情和多笔账单

使用 Node.js 22，按 [CLI 安装说明](../cli.md) 准备浏览器。Web 选择“京东白条”模板后可以调节状态栏、问卷、主题与记录。浅色按 1200 × 2670 参考图实现。深色、退款列表、混合列表、解冻详情及没有对应真图的展开布局按同系列样式推导。

## 生成与复现

```sh
mockscreen generate --input examples/jd-baitiao/purchase/08-purchase-expanded.json --output ./output/expanded
mockscreen generate --template jd-baitiao-repayment --amount 1228.56 --discount-cents 200 --bill-month 2026-10 --theme both --device xiaomi-15 --output ./output/repay
mockscreen generate --template jd-baitiao-list --list-type mixed --records 6 --months 1 --device xiaomi-15 --seed 42 --output ./output/list
mockscreen generate --input examples/jd-baitiao/list/mixed.json --pagination paginate --output ./output/pages
mockscreen batch --config configs/jd-baitiao/dataset.yaml --count 1000 --workers 4 --output ./output/jd
mockscreen dataset validate ./output/jd --strict
mockscreen dataset preview ./output/jd --count 100
```

[11 份双主题示例](../../examples/jd-baitiao) 顺序对应预授权详情、预授权列表、立减还款、展开还款、退款、还款列表、消费列表、展开分期、收起分期、小额免密与外卖。示例使用虚构编号。业务图标与商品缩略图从用户提供的参考图中局部提取，未嵌入原始截图。状态栏沿用机型预设。

消费支持 `--installments 3 --expanded --orders-expanded`。商品子订单放入 orders 数组，每项含 product、quantity 和字符串 orderId。子订单数量不影响交易笔数。使用 --event-kind preauth_release 和 --amount 0.00 生成解冻记录。还款展示金额与立减独立，不推算银行卡实际扣款额。金额参数单位元，带 Cents 的字段单位分，时间使用北京时间。

## 列表

用 --list-type 选择 purchase、refund、repayment、preauth、mixed。Web 切换记录类型会重新生成对应列表，修改前可导出 JSON。编辑记录后按时间倒序自动归月。每月默认使用全月数据汇总，可用 summaries 指定完整月收支，见 [消费列表示例](../../examples/jd-baitiao/list/07-purchase-history.json)。单屏模式仅渲染完整交易，分页模式保留同月汇总并继续下一页，--count 始终按输入账单计数。

JSON 和 JSONL 每个对象表示一份账单，transactions 每项一笔事件。CSV 以 groupId 合并记录，模板列或 CLI 指定 jd-baitiao-list。示例见 [CSV](../../examples/jd-baitiao/list/records.csv)。按需使用 id、transactionId、originalTransactionId、authorizationId 或共同 groupId 连接同一次批量输入的列表、详情和关联退款。跨批次请显式使用相同 groupId。关联原单可校验累计退款，独立退款可提供 originalAmountCents。

## 标注与审计

详情保留 v1。列表使用 v2，page.kind 为 transaction_list。business.months 保存完整月份收支、数量和来源，business.transactions 仅包含该页记录。display 保存实际标题（含省略号）、金额、日期、可见笔数、剩余笔数及可见收支。annotations.rows 使用最终图片像素框与 lineIds，按 transactionId 对应文字和实体。月份与交易分别使用 months 和 transactions 字段路径，禁止把汇总、优惠、返利和子订单当作新交易。

| 事件 | 展示 | 月收支贡献 |
|---|---|---|
| purchase / preauth_capture | 负号 | 支出 |
| refund | 正号 | 收入（推导规则，可手动覆盖月汇总） |
| repayment / preauth_freeze | 无符号 | 零 |
| preauth_release | 0.00 | 零 |

统计按导出图片计数，配对、分页和增强会分别计入。预览可筛选事件和交易数量，橙色为行框，绿色为文字框，悬停查看字段角色。生成分层验收集后运行 `node tests/audit.mjs 目录`，白条专用验收集需要四个详情和五个列表模式各 20 对原始图片。随机权重配置不保证满足分层配额。
