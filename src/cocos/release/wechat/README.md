# 微信小游戏首次上架（中国大陆）

《剑与火：破晓之战》使用 Cocos Creator 3.8.8、横屏触控及本机存档。微信工程从同一主工程直接导出。账号筹备可以与本地调试同时进行。

## 账号、玩法类目与商业化

1. 用实际运营主体在微信公众平台注册小游戏，添加开发成员，从开发设置取得该小游戏的 AppID。如目前只想在手机验证，可先申请微信小游戏测试号。测试号可以真机预览，正式提审时换用本游戏的正式 AppID。[微信接入指南](https://developers.weixin.qq.com/minigame/introduction/guide/) · [小游戏开发入门](https://developers.weixin.qq.com/minigame/dev/guide/develop/start.html)
2. 本项目的内容说明将玩法描述为西方奇幻动作角色扮演。个人主体暂不支持二级“角色”类目，按此玩法申报建议采用具备该类目资格的企业主体。首次发布前按实际玩法确认二级类目，发布后该项不可修改。[微信类目设置](https://developers.weixin.qq.com/minigame/introduction/guide/type.html)
3. 微信版如确定现在和将来都不开虚拟支付，按无内购路径提交后台要求的材料。微信会按名称、知名品牌等情况要求软著或授权。游戏已有出售材料和外观的产品设计，若微信版计划保留内购，按有内购路径准备**本游戏的版号核发单、软件著作权登记证书**，运营主体与权利方不一致时按归属补授权。在决定之前可先用 test 验证玩法。[无虚拟支付资质](https://developers.weixin.qq.com/minigame/introduction/guide/zzsh-iaa.html) · [虚拟支付资质](https://developers.weixin.qq.com/minigame/introduction/guide/zzsh-iap.html) · [现有内购设计](../../../../docs/design/in-app-purchases-v1.md)
4. 在“账号设置 → 小程序备案”按实际情况办理。已提供版号核发单或版号批复的游戏，按“情况一”办理后续小程序备案。无内购走“情况二”时，小游戏备案与工信小程序备案是两个环节。联机游戏须完成小程序备案才能上线。指引对承诺现在和将来均不处理用户个人信息的单机游戏另有安排。当前微信工程调用微信登录接口、通过服务器下载资源，运营主体须核对接口行为、CDN 日志和未来功能，再选择网络类型及填写隐私指引。申报名称、主体和权属材料保持一致。[小游戏备案](https://developers.weixin.qq.com/minigame/introduction/guide/nrjs.html)
5. 根据实际战斗、美术与剧情设置适龄提示。非虚拟支付游戏由微信统一协助接入实名系统；虚拟支付游戏按指引注册企业和游戏、绑定腾讯渠道并回填信息。开发时成功取得登录凭证仅验证微信 API 调用，防沉迷配置需在正式项目后台核实。[适龄提示](https://developers.weixin.qq.com/minigame/introduction/guide/slts.html) · [实名认证接入](https://developers.weixin.qq.com/minigame/introduction/guide/zxbsm.html)

## 开发者工具、本机预览与真机体验

在仓库根运行。第一个命令只检查配置，第二个命令分配新版本并生成正常玩法的 test 交付。

```powershell
npm run pack:wechat -- --check
npm run pack:wechat
```

在交付根目录 `src/out/wechat/<版本>/` 启动本机资源服务，再用微信开发者工具选择“小游戏”，导入交付内的 `wechatgame/`。本机测试用 `127.0.0.1` 仅供电脑模拟器访问，在开发者工具的本地设置允许调试域名。无绑定 AppID 的工程用于代码和资源检查，游戏的登录入口仍需宿主返回有效凭证。[Cocos 发布到微信小游戏](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html)

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory cdn
```

### 同一 Wi-Fi 下首次真机预览

用微信扫码申请测试号，选择页面中的**小游戏 AppID**，或使用本游戏的正式 AppID。将手机和开发电脑接入同一网段，确认电脑的无线网卡 IPv4 地址。微信允许 `wx.downloadFile` 通过 HTTP 访问同网段的另一台设备。这个测试路径可以先于公网 CDN 部署进行。[申请微信测试号](https://mp.weixin.qq.com/wxamp/sandbox?doc=1) · [小游戏测试号说明](https://developers.weixin.qq.com/minigame/dev/devtools/sandbox.html) · [微信局域网通信](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/mDNS.html)

如果已有局域网测试包，打开其 `report.json` 查看 `resourceServer`。地址与电脑当前无线网卡一致时，可以直接使用该包。把 `wechatgame/` 复制到自己的调试目录，用微信开发者工具导入这个副本，在“详情 → 基本信息”更改为自己的小游戏测试 AppID，在原交付目录按下文启动资源服务即可。ZIP 保留构建时的身份和校验值。[微信开发者工具下载](https://developers.weixin.qq.com/minigame/dev/devtools/download.html) · [开发者工具项目配置](https://developers.weixin.qq.com/minigame/dev/devtools/projectconfig.html)

如需更换资源地址，从 Windows 仓库根目录重新构建。用 `Get-NetIPConfiguration` 确认无线网卡名，运行以下命令时输入小游戏 AppID。

```powershell
$env:WECHAT_APP_ID = Read-Host '请输入微信小游戏 AppID'
$wifiIP = (Get-NetIPAddress -InterfaceAlias 'WLAN' -AddressFamily IPv4 -AddressState Preferred).IPAddress
$env:WECHAT_RESOURCE_URL = "http://${wifiIP}:8765/"
npm run pack:wechat
```

进入所用版本的 `src/out/wechat/<版本>/`，以测试包记录的无线网卡地址启动素材服务。

```powershell
$wifiIP = (Get-NetIPAddress -InterfaceAlias 'WLAN' -AddressFamily IPv4 -AddressState Preferred).IPAddress
python -m http.server 8765 --bind $wifiIP --directory cdn
```

用微信开发者工具导入该版本的 `wechatgame/`，点击“预览”，手机微信扫码。电脑须保持服务运行，手机须能访问该端口。如果手机收不到素材，可先用手机浏览器访问 `http://电脑无线网卡IP:8765/remote/` 检查是否能看到目录，再查 Wi-Fi 的客户端隔离或系统防火墙。开发者工具中的“真机调试”可进一步检查登录、下载和首场战斗。默认本机包内的 `127.0.0.1` 在手机上指向手机自身，因此切换到同网段预览时须用上面的地址重新构建。

### 体验版和上架用资源

正式账号在“开发 → 开发设置 → 服务器域名”配置已备案的 HTTPS 下载域名，按实际网络请求配置 request 和 downloadFile 合法域名。构建时传资源根地址，部署时保留交付目录 `cdn/` 下的路径。每一版使用独立资源前缀，并保留线上旧版本所需资源，直到旧客户端停止访问。部署后关闭开发者工具的域名豁免，验证从清缓存到进入第一场战斗的完整加载。[微信网络通信规则](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/network.html)

```powershell
# 先将两个环境变量设为本项目的小游戏 AppID 和实际资源根地址。
npm run pack:wechat -- --app-id $env:WECHAT_APP_ID --resource-url $env:WECHAT_RESOURCE_URL
```

检查开发者工具给出的代码包大小。微信限制主包 4M、主包与所有分包合计 30M，独立分包各 4M。每个普通分包仍计入总量。远程素材的下载量决定首次可玩时间，应另行测量。iOS 与 Android 各跑一次冷启动、登录、职业选择、地图、移动/战斗、保存、切后台恢复及杀进程重开；再验证断网或资源失败后可恢复。记录机型、微信版本、基础库、包版本和实际首玩流量。[微信分包规则](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)

2026-12-02 的 0.3.78 test 使用电脑回环地址，0.3.80 test 使用构建电脑当时的无线网卡地址 `192.168.1.14:8765`，并开启开发者工具域名校验。两者均导出游客工程，可在开发者工具中绑定自己的小游戏测试号。[0.3.78 桌面版报告](../../../out/wechat/0.3.78/report.json) · [0.3.80 局域网版报告](../../../out/wechat/0.3.80/report.json)

0.3.80 主包原始文件合计 2,552,434 字节，含分包合计 7,962,443 字节。97 个远程资源包合计 292,191,018 字节。242 项既有测试通过。电脑通过无线网卡地址运行导出包内的 Cocos 下载器，完成 100 次 HTTP 请求，核对全部资源清单、97 个本地脚本入口，以及加载图、界面和地形贴图的字节。交付 ZIP 与磁盘工程及素材的 2,681 个文件逐一核对一致。该检查模拟了微信文件接口。微信端实测包体、真机登录和首玩流量待验证。

## 提审与发布

选定正式 AppID 和 CDN，完成真机体验和正式档验证后，由运营主体安排上传。开发者工具上传代码后，在微信公众平台“版本管理 → 开发版本 → 提交审核”选择 Cocos 引擎，完善隐私指引、适龄提示、开发者信息及版本说明。按送审版本准备相同尺寸的微信游戏截图，可复用已有图标和内容说明的玩法文字，并更新平台、版本、截图和功能范围。审核通过、备案满足该项目要求后，在后台执行发布。[版本审核](https://developers.weixin.qq.com/minigame/introduction/guide/bbsh.html) · [现有游戏素材](../../../../promotion/README.md) · [可编辑内容说明](../../../../promotion/qualification/SwordAndFire-game-content-description.docx)

微信正式档在收到正式包请求后使用 `npm run pack:wechat -- --mode release`，通过前述环境变量提供身份及 HTTPS 资源根地址。正式更新日志按微信的 `release/wechat/published-release.json` 获取上次上线记录。当前登记为空、微信历史上线状态待主体确认。打包和生成日志均不更新上线记录。

微信后台确认该版本正式上线后，再从仓库根执行 `node src/cocos/tools/release-notes.cjs --platform wechat --record-published src/out/wechat/<版本>`。该命令核对交付 ZIP、AppID、正式档与更新日志，将本次源码清单记录为下一版对比基线。
