const cp = require('child_process');
const https = require('https');
const fs = require('fs');

const proc = cp.spawn('git', ['credential-wincred', 'get']);
let out = '';
proc.stdout.on('data', d => out += d);
proc.on('close', async () => {
  const tokenLine = out.split('\n').find(l => l.startsWith('password='));
  if (!tokenLine) {
    console.error('GitHub credential token not found from git credential-wincred');
    process.exit(1);
  }
  const token = tokenLine.replace('password=', '').trim();

  function api(method, p, body, headers = {}) {
    return new Promise((resolve, reject) => {
      const u = new URL(p.startsWith('http') ? p : 'https://api.github.com' + p);
      const req = https.request(u, {
        method,
        headers: {
          'User-Agent': 'QingshanToolbox',
          'Authorization': 'Bearer ' + token,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...headers
        }
      }, res => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, raw: data });
          }
        });
      });
      req.on('error', reject);
      if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
      req.end();
    });
  }

  console.log('Creating release v1.1.3...');
  const releasePayload = {
    tag_name: 'v1.1.3',
    target_commitish: 'main',
    name: '青衫工具箱 v1.1.3 (一键全盘扫描与自动导出排查报告版)',
    body: `## 青衫工具箱 v1.1.3 一键扫描与产品体验升级发布

### 🌟 核心更新亮点
1. **概览页新增独立「一键扫描」功能栏**：
   - 在首页【概览】中新增独立醒目的「电脑异常自查 · 一键全盘扫描」功能栏，普通用户打开软件即可一眼看懂并使用；
   - **整体主机扫描**：自动检查主机资源（CPU / 内存 / C 盘空间）、网络适配器与网线物理链路、DNS 解析与外网连通性、磁盘 SMART 与显卡健康、核心系统服务以及近 24 小时系统/应用报错日志；
   - **精准故障定位**：例如电脑断网时，可自动检测出「网线断开或网络适配器未连接」，同时明确告知用户软件与核心服务层面无异常。

2. **自动导出诊断报告与求助指引**：
   - 扫描结束后自动生成并导出 Markdown 格式诊断报告文件（\`.md\`），弹窗直接展示文件路径并支持一键复制路径/报告全文；
   - 明确引导用户携带报告文件前往网上技术社区求助，或直接发给专业 IT 运维人员协助处理。

3. **构建与用户文档完善**：
   - 优化构建脚本，每次打包自动清理旧版产物；
   - 更新 GitHub 主页为用户向下载与快速上手指南。

---

### 📦 下载使用说明（推荐下载安装版或绿色压缩包）
- **\`QingshanToolbox-Scheme2-Setup-v1.1.3.exe\`**：一键安装版（推荐，双击即可安装并创建桌面快捷方式）
- **\`QingshanToolbox-Scheme3-Setup-v1.1.3.exe\`**：极光风格安装版
- **\`QingshanToolbox-v1.1.3-win-x64.zip\`**：绿色免安装压缩包（解压后双击 \`QingshanToolbox.exe\` 即可使用）
- **\`QingshanToolbox.exe\`**：主程序二进制（注意：单独下载 exe 需配合同目录下的 \`WebView2Loader.dll\` 才能运行，普通用户请下载上方安装包或 zip）
`,
    draft: false,
    prerelease: false
  };

  let relRes = await api('POST', '/repos/DragonTsunami/qingshan-toolbox/releases', releasePayload);
  if (relRes.status === 422) {
    console.log('Release v1.1.3 already exists, fetching existing release info...');
    relRes = await api('GET', '/repos/DragonTsunami/qingshan-toolbox/releases/tags/v1.1.3');
  }

  console.log('Release status:', relRes.status, 'id:', relRes.data?.id);
  if (!relRes.data?.upload_url) {
    console.error('Failed to get upload_url:', relRes);
    process.exit(1);
  }
  const uploadUrlBase = relRes.data.upload_url.split('{')[0];

  // Remove any existing assets with the same names if re-uploading
  const existingAssets = relRes.data.assets || [];

  const filesToUpload = [
    {
      name: 'QingshanToolbox-Scheme2-Setup-v1.1.3.exe',
      path: 'D:/Archive/安装包/青衫工具箱_方案二_双栏工坊/输出/青衫工具箱_方案二_安装程序_v1.1.3.exe',
      type: 'application/octet-stream'
    },
    {
      name: 'QingshanToolbox-Scheme3-Setup-v1.1.3.exe',
      path: 'D:/Archive/安装包/青衫工具箱_方案三_极光流体/输出/青衫工具箱_方案三_安装程序_v1.1.3.exe',
      type: 'application/octet-stream'
    },
    {
      name: 'QingshanToolbox-v1.1.3-win-x64.zip',
      path: 'D:/qingshan-toolbox/QingshanToolbox/QingshanToolbox-v1.1.3-win-x64.zip',
      type: 'application/zip'
    },
    {
      name: 'QingshanToolbox.exe',
      path: 'D:/qingshan-toolbox/QingshanToolbox/QingshanToolbox.exe',
      type: 'application/octet-stream'
    }
  ];

  for (const f of filesToUpload) {
    if (!fs.existsSync(f.path)) {
      console.error(`File not found: ${f.path}`);
      process.exit(1);
    }
    const existing = existingAssets.find(a => a.name === f.name);
    if (existing) {
      console.log(`Deleting existing asset ${f.name} (${existing.id})...`);
      await api('DELETE', `/repos/DragonTsunami/qingshan-toolbox/releases/assets/${existing.id}`);
    }

    const stat = fs.statSync(f.path);
    console.log(`Uploading ${f.name} (${(stat.size / 1024 / 1024).toFixed(2)} MB)...`);

    await new Promise((resolve, reject) => {
      const u = new URL(uploadUrlBase + '?name=' + encodeURIComponent(f.name));
      const req = https.request(u, {
        method: 'POST',
        headers: {
          'User-Agent': 'QingshanToolbox',
          'Authorization': 'Bearer ' + token,
          'Content-Type': f.type,
          'Content-Length': stat.size,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28'
        }
      }, res => {
        let d = '';
        res.on('data', c => d += c);
        res.on('end', () => {
          console.log(`Uploaded ${f.name} -> HTTP ${res.statusCode}`);
          if (res.statusCode >= 400) {
            reject(new Error(`HTTP ${res.statusCode}: ${d}`));
          } else {
            resolve();
          }
        });
      });
      req.on('error', reject);
      fs.createReadStream(f.path).pipe(req);
    });
  }
  console.log('All v1.1.3 release operations completed successfully!');
});
proc.stdin.write('protocol=https\nhost=github.com\n\n');
proc.stdin.end();
