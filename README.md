# 青衫工具箱 · Windows 电脑自查与运维助手

> **电脑没网、卡顿、报错、C 盘满了？打开就能用，一键扫描出报告，自己能修直接修，修不了导出报告找运维或网上求助。**

[![Release](https://img.shields.io/github/v/release/DragonTsunami/qingshan-toolbox?label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC)](https://github.com/DragonTsunami/qingshan-toolbox/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011%20(x64)-0078D6)](https://github.com/DragonTsunami/qingshan-toolbox/releases/latest)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

**青衫工具箱（Qingshan Toolbox）** 是一款免费、开源、绿色安全的 Windows 桌面运维与故障自查工具。无需懂专业命令，打开即可使用：支持**一键全盘扫描**、**高频故障一键自愈**、**C 盘安全清理**、**事件日志检索**、**系统服务与进程管理**、**开机启动项管理**以及**中英文双语切换**。

---

## 一、立即下载与安装（Windows 10 / 11 64位）

请前往 [**GitHub Releases 最新版本**](https://github.com/DragonTsunami/qingshan-toolbox/releases/latest) 选择以下任意一种方式下载使用：

| 下载方式 | 适用人群 | 下载文件 | 使用说明 |
| --- | --- | --- | --- |
| **一键安装版（推荐）** | 所有普通用户 | [`QingshanToolbox-Scheme2-Setup-v1.1.3.exe`](https://github.com/DragonTsunami/qingshan-toolbox/releases/download/v1.1.3/QingshanToolbox-Scheme2-Setup-v1.1.3.exe) | 下载后直接双击安装，自动创建桌面快捷方式 |
| **极光风格安装版** | 喜欢极简安装界面用户 | [`QingshanToolbox-Scheme3-Setup-v1.1.3.exe`](https://github.com/DragonTsunami/qingshan-toolbox/releases/download/v1.1.3/QingshanToolbox-Scheme3-Setup-v1.1.3.exe) | 同上，安装引导界面不同 |
| **绿色免安装版** | 运维人员 / U 盘随身携带 | [`QingshanToolbox-v1.1.3-win-x64.zip`](https://github.com/DragonTsunami/qingshan-toolbox/releases/download/v1.1.3/QingshanToolbox-v1.1.3-win-x64.zip) | 解压到任意文件夹后，双击 `QingshanToolbox.exe` 即可运行 |

> **⚠️ 重要提示**：请勿单独只下载裸露的 `QingshanToolbox.exe`（单独运行缺少同目录下的 `WebView2Loader.dll` 会无法启动）。普通用户请直接下载上面的 **安装版** 或 **绿色压缩包**。

---

## 二、怎么使用（30 秒快速上手）

### 1. 电脑出问题了？点一下「一键扫描」
当您遇到**突然断网、电脑卡顿、软件打不开或不明报错**时：
1. 打开青衫工具箱，在首页 **「概览」** 中找到 **「电脑异常自查 · 一键全盘扫描」** 一栏，点击右侧 **「一键扫描」**。
2. 工具箱会自动依次检查：
   - **主机资源与系统状态**（CPU、内存、C 盘剩余空间）
   - **网络连接与物理链路**（例如没网时，能直接识别出是**网线断开 / 网卡未连接**还是 DNS 解析异常，并确认软件本身无故障）
   - **磁盘与硬件健康**（硬盘 SMART 状态、显卡驱动）
   - **系统核心服务**（DHCP、DNS、事件日志、防火墙等核心服务是否正常运行）
   - **软件稳定性与异常日志**（扫描近 24 小时系统/应用报错日志与崩溃记录）
3. 扫描完成后会**自动导出一份诊断报告文件（`.md`）**，并在界面中提示您可以**携带该报告文件前往网上技术社区求助，或直接发给公司/专业的 IT 运维人员**快速定位处理。

### 2. 常见办公故障自助解决 → 打开「资料库」
内置 30+ 常见办公电脑故障（如共享打印机 `0x11b / 0x709` 报错、微信能上网页打不开、Outlook 卡死、投屏无信号、C 盘爆红等），用通俗语言说明原因，并提供 **「一键修复尝试」** 与 **「复制描述发给运维」**。

### 3. 日常维护与系统管理
- **磁盘清理**：安全扫描系统临时文件、浏览器缓存、崩溃转储、Windows Update 缓存与回收站，绝不触碰个人文档。
- **进程 / 服务 / 启动项**：一键结束卡死进程、启停系统服务、关闭多余开机自启程序。
- **网络诊断**：查看本机网卡与 IP、检测端口连通性与 DNS 解析延迟。
- **日志中心**：检索最近 3 天 Windows 事件日志，支持导出 CSV 供排查使用。
- **设置**：支持 **简体中文 / English** 一键热切换、浅色/深色主题切换，以及检查版本更新。

---

## 三、软件界面预览

![青衫工具箱 概览](docs/images/overview.png)

![深色主题 概览](docs/images/overview-dark.png)

![健康诊断：电池、磁盘 SMART、显卡与快速修复](docs/images/diagnostics.png)

![日志中心：最近 3 天事件检索、导出与管理员清空](docs/images/logs-page.png)

![磁盘清理：白名单扫描与安全释放](docs/images/cleanup-page.png)

![启动项与计划任务](docs/images/startup-page.png)

![软件清单：软件、驱动、运行库、其他](docs/images/software-page.png)

更多截图：[进程管理](docs/images/processes.png) · [服务管理](docs/images/services.png) · [网络诊断](docs/images/network.png) · [插件管理](docs/images/plugins-page.png) · [设置](docs/images/settings.png)

---

## 四、常见问题（FAQ）

**Q1：点击软件提示需要管理员权限怎么办？**  
部分系统级操作（如启停系统服务、清空安全日志、清理系统级临时目录）需要 Windows 管理员权限。您可以直接点击软件左下角的 **「以管理员身份重启」** 按钮即可获得完整权限。

**Q2：导出扫描报告安全吗？会泄露密码或隐私吗？**  
所有检查和报告生成**完全在本地电脑完成，不会自动上传任何数据**；导出报告仅包含硬件、网络链路、服务状态与异常摘要，不包含文件内容或账号凭据。

**Q3：软件解决不了的问题怎么求助？**  
使用首页 **「一键扫描」** 后，将自动导出的报告文件保存好，您可以前往 [GitHub Issues](https://github.com/DragonTsunami/qingshan-toolbox/issues) 提问反馈，或直接把报告文件发送给您的 IT 运维工程师。

---

<details>
<summary>开发者文档与源码构建说明（点击展开）</summary>

### 技术栈
- **桌面壳**：Rust + Tauri 2（WebView2）
- **核心与平台层**：`devops-core`、`devops-app`、`devops-plugins`、`devops-platform`（`sysinfo` + `windows` crate）
- **前端**：React 18 + TypeScript + Ant Design 5 + Vite

### 本地构建步骤
前置要求：Rust stable、Node.js 20+、WebView2 Runtime（Windows 11 自带）。

```powershell
# 1. 构建前端资源
cd desktop/ui
npm install
npm run build
npm test

# 2. 编译桌面端 Release（必须启用 custom-protocol）
cd ../src-tauri
cargo build --release --features custom-protocol
# 或使用内置脚本打包：
# .\scripts\build-desktop.ps1 -Release
```

### 更多开发文档
- [架构与安全模型](docs/architecture.md)
- [设计规范](docs/design-system.md)
- [日志中心说明](docs/logs.md)
- [声明式插件规范](docs/plugins.md)
- [路线图](docs/roadmap.md)

</details>

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。界面中的 Montserrat 字体按 SIL OFL 授权，详见 [`desktop/ui/src/assets/fonts/OFL.txt`](desktop/ui/src/assets/fonts/OFL.txt)。
