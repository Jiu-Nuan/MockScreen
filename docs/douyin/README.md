# 抖音商城与团购订单

三个模板共用 Web 编辑器和 CLI。浅色参考应用布局，深色为推导配色。商品使用合成插画，收货地址和电话使用匿名占位，订单编号和券号由模拟 ID 派生。不要输入真实身份或联系方式。模拟编号不代表真实交易。

## 使用示例

```sh
mockscreen generate --input examples/douyin/list/08-mixed-orders.json --pagination paginate --output ./output/orders
mockscreen generate --template douyin-mall --event-kind completed --payment-method 微信支付 --theme both --output ./output/mall
mockscreen generate --template douyin-group --event-kind refunded --sheet refund --payment-method 抖音支付 --output ./output/refund
mockscreen batch --config configs/douyin/dataset.yaml --workers 4 --output ./output/douyin
```

[九份示例](../../examples/douyin)按顺序覆盖团购列表、关闭的实物订单、团购成功及订单信息弹层、退款成功及退款详情弹层、已签收实物订单、两种混合列表。Web 支持切换状态和弹层、编辑单价、份数、运费、优惠、支付方式、时间与推荐标记，列表支持增删复制、筛选、分页和 JSON 导入导出。

- douyin-mall 支持 completed 和 closed。expanded 控制时间明细。
- douyin-group 支持 completed、used、refunded。sheet 可设 none、order 或退款成功时的 refund。
- douyin-list 通过 listType 选择 all、mall、group。transactions 每项使用 kind 区分 mall 和 group。分页按整张订单卡片计算，评价区和推荐标记会占用额外空间。底部残缺订单移到下一页。
- amount 是页面订单金额（元），也可使用整数 amountCents。unitCents × quantity + shippingCents − discountCents 必须与其一致。关闭订单只显示应付，paidCents 为零。退款保留历史实付及 refundCents，按实付减退款统计净支出。推荐商品价格标为 promotion_price，不计交易。
- 同一订单各视图使用相同模拟 id。同批生成时按关联关系分组。详情沿用 v1，列表沿用 v2，只有实际绘制的业务字段生成文字框。手机、地址、收件人、订单号、券号不接受原始输入。
