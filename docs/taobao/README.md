# 淘宝购物和闪购

[九份脱敏样例](../../examples/taobao)按参考顺序展示闪购列表、已完成与取消的闪购详情、购物成功和交易关闭。商城成功详情和闪购列表的两种主题均有参考图。闪购详情深色、购物关闭深色和包含购物订单的列表标记为推导样式。商品和淘金币推荐使用合成插画，收货和送达示意区使用虚构占位。请只使用模拟商户、商品和 ID。

```sh
mockscreen generate --template taobao-shopping --event-kind closed --installments 12 --payment-method 花呗分期 --output ./output/shopping
mockscreen generate --template taobao-flash --event-kind completed --payment-method 支付宝 --theme both --output ./output/flash
mockscreen generate --input examples/taobao/list/06-suggestions-light.json --pagination paginate --output ./output/list
mockscreen batch --config configs/taobao/dataset.yaml --output ./output/taobao
mockscreen dataset validate ./output/taobao --strict
```

## 页面与标注

- taobao-list 支持 all、shopping、flash 筛选。transactions 每项以 kind 选择 shopping 或 flash，以 state 选择 completed 或 closed。Web 可逐笔编辑、复制、删除、导入导出 JSON，切换搜索推荐栏和分页。single 只输出第一屏，paginate 生成全部完整订单卡片。页面内待付款等导航为视觉元素。
- 购物详情可调整分期、支付方式、展开状态。商品价、优惠和合计分别标注，关闭订单的应付款不计实付。闪购详情可设置发票入口、送达示意、门店分支。extraAsset 表示附加商品缩略图，不新增交易。商品总额按订单汇总录入，金额单位为分，实付或应付等于单价乘数量加配送费减优惠。
- 取消闪购在列表展示应付款，详情保留参考画面的实付文案。两者都标记 cancelled 和 paymentEvidence=unknown，paidCents 与 refundCents 留空，统计贡献为零。淘金币推荐价标记为 promotion_price，不计入订单。
- 每笔 paymentMethod 可单独指定，CLI --payment-method 可统一覆盖。列表未指定时保留原始布局。相同模拟 id 生成相同订单编号，可在同一批次关联视图。数据生成器拒绝输入收货人、地址、电话、照片、头像和真实编号字段。
