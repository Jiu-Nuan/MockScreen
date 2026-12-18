# 拼多多订单

[四份脱敏样例](../../examples/pdd)依次展示优惠与售罄提示、多人团展开详情、补贴商品展开详情和订单列表。浅色按提供的截图布局绘制，深色为推导配色。商品为合成插画。收件人、地址与手机号使用固定匿名占位，头像使用色块，订单号及运单号根据模拟 ID 生成。请勿在自由文本或 ID 中填入真实个人信息。

```sh
mockscreen generate --input examples/pdd/details/02-team.json --output ./output/team
mockscreen generate --template pdd-details --expanded --payment-method 先用后付 --funding-method 模拟钱包 --theme both --output ./output/detail
mockscreen generate --input examples/pdd/list/04-orders.json --pagination paginate --output ./output/orders
mockscreen batch --config configs/pdd/dataset.yaml --output ./output/batch
mockscreen dataset validate ./output/batch --strict
```

- Web 选择拼多多模板，可编辑商家、商品、规格、价格、数量、物流、先用后付和扣款渠道。列表支持逐笔编辑、增删复制、JSON 导入导出和翻页。仅模拟已签收的成功订单，顶部其他状态标签为视觉元素。
- 列表使用 transactions 数组，按下单时间倒序排列。single 输出首屏，paginate 输出完整订单卡片，购后助手占用额外高度。首屏促销条只出现一次。示例 04 的第三笔移到第二页。详情和列表可用相同模拟 id 关联。
- paymentMethod 为页面支付方式。选择先用后付时，fundingMethod 指定实际扣款渠道，展开后显示。其他方式直接作为扣款渠道。列表可逐笔填写，也可由 CLI 统一覆盖。
- 金额以整数分计算。unitCents × quantity + shippingCents − discountCents 等于 amountCents。CLI 的 --amount 使用元。实付与扣款记录属于同一笔，推荐位标为 promotion_price。收起时隐藏的物流和扣款信息只保留在业务数据中。
- 可用 expanded、team、subsidy、assistant、soldOut、synced、invoice 控制页面区域。物流时间按 createdAt、combinedAt、shippedAt、completedAt 顺序校验。商品档案可选 spray、dryer、case、cooler。
