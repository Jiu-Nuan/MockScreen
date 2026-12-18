# MockScreen CLI

## 安装和预检

在 macOS 或 Linux 使用 Node.js 22。Web 页面仍可独立静态托管。

```sh
npm ci
npx playwright install chromium
node bin/mockscreen.js doctor
npm link
mockscreen --help
```

Linux 缺少共享库时使用 `npx playwright install --with-deps chromium`。不需要全局命令时直接用 `node bin/mockscreen.js`，可跳过 npm link。可通过 `MOCKSCREEN_BROWSER` 指定本地 Chromium 可执行文件。macOS 缺少配套浏览器时尝试系统 Google Chrome。Playwright 在进程内拦截浏览器请求，仅提供本项目静态资源。

## 查询与单张生成

```sh
mockscreen list templates --json
mockscreen list devices
mockscreen list themes
mockscreen list scenes
mockscreen list merchants
mockscreen list payment-methods
mockscreen describe template wechat-transfer-in
mockscreen generate --template wechat-success --merchant 星槐咖啡 --amount 38.50 --theme dark --output ./out/coffee
mockscreen generate --input examples/alipay/success/default.json --mode manual --output ./out/meal
mockscreen generate --template wechat-transfer-in --counterparty 小林 --amount 150 --theme both --seed 42 --output ./out/pair
```

单张输出 `sample-light.png` 和同名 JSON。深色使用 dark 后缀。both 共享交易、设备和状态栏。旧标识 wechat-success-night 指向微信成功深色版。所有金额输入以人民币元表示，最多两位小数。CLI 的 amount 是实付金额，存在 discountCents 时，原价等于两者之和。Web 原有支持优惠的控件填写原价。

manual 要求提供 describe 列出的全部业务字段，amount 可用整数 amountCents 替代。mixed 随机补齐缺省字段。random 按配置权重采样。显式 CLI 参数优先于文件中的同名字段。编号用字符串保留前导零，时间按北京时间填写，支持带时区的 ISO 字符串。收款时间不得早于转账时间，全额退款时间必须晚于付款时间。

## 批量生产

```sh
mockscreen config init --output local.yaml
mockscreen config validate local.yaml
mockscreen batch --config local.yaml --count 100 --dry-run
mockscreen batch --config local.yaml --count 100 --output ./out/set
mockscreen batch --config local.yaml --count 100 --output ./out/set --resume
mockscreen batch --input examples/wechat/refund/default.jsonl --output ./out/refund
mockscreen batch --input examples/wechat/transfer/default.csv --output ./out/transfers
mockscreen dataset validate ./out/set --strict
mockscreen dataset stats ./out/set --json
mockscreen dataset preview ./out/set --count 100
```

[完整配置](../configs/dataset.yaml) 的模板、设备、主题及金额权重为演示分布，支持 YAML 或 JSON。将 appearance.theme.strategy 设为 light、dark、both 或 weighted。配置中的 count 为基础记录数，配对主题与增强额外计数。外部输入默认逐行消费，--count 限制读取条数。大文件优先使用 JSONL 或 CSV，JSON 对象与数组会一次读入内存。每次批量执行选择独立输出目录。

同一交易的多页输入需提供相同 transactionId 或 groupId，金额、商户、时间等共有内容由调用方保持一致。恢复时沿用相同命令并增加 --resume，允许调整并发数。恢复逐条检查图片和标注哈希。配置或运行环境改变时请另建输出目录。

--json 输出单行 JSON，日志与进度写入 stderr。退出码 0 表示成功，1 为执行失败，2 为参数或配置错误，3 为预检缺失、部分完成或校验失败。--dry-run 检查输入和数量，跳过图片及文件写入。浏览器与资源检查单独运行 doctor。

## 自定义支付方式

全部模板接受 `--payment-method 模拟渠道` 或 JSON 的 `paymentMethod`。列表可在 transactions 内逐笔填写，也可使用顶层值统一覆盖。Web 在详情表单或每笔交易的折叠面板内编辑。使用短名称或掩码卡尾号，避免提交真实账号。原页面不展示支付方式时，留空保留原布局。收款及退款页按业务显示到账或退款方式，关闭订单显示拟用方式，实付仍为零。银行及云闪付的卡号与支付渠道分别保存。
