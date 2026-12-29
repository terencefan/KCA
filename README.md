# KCA

- [舰队助手](poi-plugin-practice-fit) 包含 POI 插件、编成、换装、远征、任务与进击保护。
- [舰队图鉴](poi-plugin-practice-fit/atlas/README.md) 包含数据层、查询、图鉴界面和 MCP 服务。
- [独立桌面应用](poi-plugin-practice-fit/desktop) 在 Windows 下运行 build.ps1 构建，需要联网获取 WebView2 SDK。
- [失焦静音](poi-plugin-focus-mute) 为独立插件。舰队助手已集成静音功能，避免同时启用。

## 本地配置

在仓库根目录用 PowerShell 生成本机路径配置。

~~~powershell
@{root = (Get-Location).Path} | ConvertTo-Json | Set-Content ./poi-plugin-practice-fit/local.json -Encoding utf8NoBOM
~~~

使用 PowerShell 7。仓库只提供源码和随附静态资源。运行时需要本地 POI 数据，母港快照、个人目标与构建输出均不随仓库分发。

部分编成识别测试需要本地 .loadout/ 截图样本，请在包含该目录的工作区根目录运行。
