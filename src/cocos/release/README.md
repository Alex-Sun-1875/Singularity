# 小游戏构建与发布

| 平台 | 正常测试包命令 | 发布配置与步骤 | 交付目录 |
| --- | --- | --- | --- |
| 微信小游戏 | `npm run pack:wechat` | [微信上架说明](wechat/README.md) · [微信配置](wechat/project.json) | `src/out/wechat/<版本>/` |
| TapTap 小游戏 | `npm run pack:taptap` | [TapTap 发布说明](taptap/README.md) · [TapTap 配置](taptap/project.json) | `src/out/taptap/<版本>/` |

两个平台共用仓库根版本、[资源路由](shared/resources.json)和[研发变更记录](changes.json)。平台身份、正式发布基线和包体验证分别维护。按项目约定，TapTap 新交付仍可从 `src/out/<版本>/` 访问，既有历史包位置沿用原路径。
