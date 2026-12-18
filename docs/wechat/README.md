# 微信支付与账单

微信模板包含支付成功、账单详情、红包收入、转账收款、转账过期退还、商家转账、退款到账和已全额退款。浅色按参考页面实现，深色沿用微信夜间配色；转账和红包收入同时写入零钱账户信息。所有单号均为模拟值，不对应真实交易。

```sh
mockscreen generate --template wechat-success --merchant 星槐咖啡 --amount 38.50 --theme both --output ./output/success
mockscreen generate --input examples/wechat/refund/default.jsonl --output ./output/refund
mockscreen batch --config configs/wechat/dataset.yaml --count 1000 --output ./output/wechat
mockscreen dataset validate ./output/wechat --strict
```

[微信样例](../../examples/wechat)按退款和转账等场景分目录。各 app 的业务规则位于 `js/apps/<app>/`，Web 编辑和 CLI 共用同一套生成结果。

支付方式可在页面中修改，也可以在 CLI 使用 `--payment-method` 指定。退款、转账和红包事件均由业务场景决定方向；不要输入真实姓名、账号、单号或联系方式。
