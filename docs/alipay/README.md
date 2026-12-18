# 支付宝支付与账单

支付宝模板包含支付成功和账单详情。浅色沿用原页面布局，深色使用项目推导的夜间配色。支付成功支持随机立减，账单详情按支付时间重新生成模拟交易号和商家订单号。

```sh
mockscreen generate --input examples/alipay/success/default.json --mode manual --output ./output/success
mockscreen generate --template alipay-details --merchant 星槐咖啡 --amount 38.50 --theme dark --output ./output/details
mockscreen batch --config configs/alipay/dataset.yaml --count 1000 --output ./output/alipay
mockscreen dataset validate ./output/alipay --strict
```

支付方式可自定义，账单详情支持商户头像、商品说明、收单机构和清算机构。模拟订单号只使用生成值，不要填入真实交易信息。每个 app 的生成、主题、单号和采集规则位于 `js/apps/<app>/`。
