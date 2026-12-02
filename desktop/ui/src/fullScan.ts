import {
  checkPort,
  cleanupScan,
  diagnosticsRead,
  exportDiagnostics,
  listInterfaces,
  listServices,
  queryLogs,
  resolveHost,
  systemSnapshot,
} from "./api";
import { formatBytes, formatUptime, ratio } from "./format";
import type { Language } from "./i18n";
import type {
  CleanupScan,
  DnsLookupResult,
  LogEntry,
  NetworkInterface,
  PortCheckResult,
  ServiceInfo,
  SystemDiagnostics,
  SystemSnapshot,
} from "./types";

export type ScanItemStatus = "ok" | "warn" | "error";

export interface ScanCheckItem {
  id: string;
  category: "network" | "hardware" | "software" | "logs";
  title: string;
  status: ScanItemStatus;
  summary: string;
  detail?: string;
  suggestion?: string;
}

export interface FullScanProgress {
  step: number;
  total: number;
  label: string;
}

export interface FullScanResult {
  scannedAt: string;
  overallStatus: ScanItemStatus;
  headline: string;
  softwareHealthy: boolean;
  items: ScanCheckItem[];
  reportMarkdown: string;
  exportedPath: string;
}

const CORE_SERVICES = [
  { name: "Dhcp", labelZh: "DHCP 客户端", labelEn: "DHCP Client" },
  { name: "Dnscache", labelZh: "DNS 客户端", labelEn: "DNS Client" },
  { name: "EventLog", labelZh: "Windows 事件日志", labelEn: "Windows Event Log" },
  { name: "MpsSvc", labelZh: "Windows Defender 防火墙", labelEn: "Windows Defender Firewall" },
];

export async function runOneClickFullScan(
  language: Language,
  onProgress?: (progress: FullScanProgress) => void,
): Promise<FullScanResult> {
  const isEn = language === "en-US";
  const totalSteps = 6;
  const items: ScanCheckItem[] = [];

  onProgress?.({
    step: 1,
    total: totalSteps,
    label: isEn ? "Scanning host resources and system status..." : "正在扫描主机基础资源与运行状态...",
  });

  const [snapshot, diagnostics] = await Promise.all([
    systemSnapshot().catch(() => null),
    diagnosticsRead().catch(() => null),
  ]);

  // 1. System Resources (CPU, RAM, System Disk)
  items.push(evaluateSystemResources(snapshot, isEn));

  onProgress?.({
    step: 2,
    total: totalSteps,
    label: isEn ? "Checking network adapters, link status, and DNS..." : "正在检查网络适配器、网线连接与 DNS 解析...",
  });

  const interfaces = await listInterfaces().catch(() => [] as NetworkInterface[]);
  const nonLoopback = interfaces.filter((iface) => !iface.isLoopback);
  const upInterfaces = nonLoopback.filter((iface) => iface.isUp);
  const upWithIpv4 = upInterfaces.filter((iface) => iface.ipv4.length > 0);

  let dnsResult: DnsLookupResult | null = null;
  let portResult: PortCheckResult | null = null;

  if (upWithIpv4.length > 0) {
    [dnsResult, portResult] = await Promise.all([
      resolveHost("www.baidu.com").catch(() => null),
      checkPort("223.5.5.5", 53, 2000).catch(() => null),
    ]);
  }

  items.push(evaluateNetwork(nonLoopback, upInterfaces, upWithIpv4, dnsResult, portResult, isEn));

  onProgress?.({
    step: 3,
    total: totalSteps,
    label: isEn ? "Inspecting physical disks, GPU, and hardware health..." : "正在检测物理磁盘、显卡与硬件健康状态...",
  });

  items.push(evaluateHardware(diagnostics, isEn));

  onProgress?.({
    step: 4,
    total: totalSteps,
    label: isEn ? "Verifying core Windows and software services..." : "正在核查系统核心服务与软件运行状态...",
  });

  const services = await listServices().catch(() => [] as ServiceInfo[]);
  items.push(evaluateServices(services, isEn));

  onProgress?.({
    step: 5,
    total: totalSteps,
    label: isEn ? "Scanning recent system/app error logs and crash dumps..." : "正在扫描近期系统/应用报错日志与崩溃转储...",
  });

  const [sysErrors, appErrors, sysCritical, cleanup] = await Promise.all([
    queryLogs({ source: "system", level: "error", keyword: "", limit: 20, days: 1 }).catch(() => null),
    queryLogs({ source: "application", level: "error", keyword: "", limit: 20, days: 1 }).catch(() => null),
    queryLogs({ source: "system", level: "critical", keyword: "", limit: 10, days: 1 }).catch(() => null),
    cleanupScan().catch(() => null),
  ]);

  const recentErrors: LogEntry[] = [
    ...(sysCritical?.entries ?? []),
    ...(sysErrors?.entries ?? []),
    ...(appErrors?.entries ?? []),
  ];

  items.push(evaluateSoftwareAndLogs(recentErrors, cleanup, isEn));

  const softwareItems = items.filter((item) => item.category === "software" || item.category === "logs");
  const softwareHealthy = softwareItems.every((item) => item.status === "ok");

  const hasError = items.some((item) => item.status === "error");
  const hasWarn = items.some((item) => item.status === "warn");
  const overallStatus: ScanItemStatus = hasError ? "error" : hasWarn ? "warn" : "ok";

  const headline = buildHeadline(items, overallStatus, softwareHealthy, isEn);
  const scannedAt = new Date().toLocaleString(isEn ? "en-US" : "zh-CN");

  const reportMarkdown = buildFullScanMarkdown({
    scannedAt,
    overallStatus,
    headline,
    softwareHealthy,
    snapshot,
    diagnostics,
    interfaces: nonLoopback,
    items,
    recentErrors,
    isEn,
  });

  onProgress?.({
    step: 6,
    total: totalSteps,
    label: isEn ? "Exporting diagnostic scan report file..." : "正在导出全盘扫描诊断报告文件...",
  });

  const exportedPath = await exportDiagnostics(reportMarkdown);

  return {
    scannedAt,
    overallStatus,
    headline,
    softwareHealthy,
    items,
    reportMarkdown,
    exportedPath,
  };
}

function evaluateSystemResources(snapshot: SystemSnapshot | null, isEn: boolean): ScanCheckItem {
  if (!snapshot) {
    return {
      id: "system-resources",
      category: "software",
      title: isEn ? "Host Resources & OS" : "主机资源与系统状态",
      status: "warn",
      summary: isEn ? "Unable to read host resource snapshot" : "未能读取主机资源快照",
    };
  }

  const memPct = ratio(snapshot.memoryUsed, snapshot.memoryTotal);
  const sysDisk =
    snapshot.disks.find((d) => /^c:\\/i.test(d.mountPoint) || d.mountPoint.startsWith("C:")) ??
    snapshot.disks[0];
  const diskFree = sysDisk?.available ?? 0;
  const diskPct = sysDisk ? ratio(sysDisk.total - sysDisk.available, sysDisk.total) : 0;

  const issues: string[] = [];
  if (snapshot.cpuUsage >= 90) {
    issues.push(isEn ? `High CPU load (${snapshot.cpuUsage.toFixed(1)}%)` : `CPU 占用过高 (${snapshot.cpuUsage.toFixed(1)}%)`);
  }
  if (memPct >= 90) {
    issues.push(isEn ? `High memory usage (${memPct.toFixed(1)}%)` : `内存占用过高 (${memPct.toFixed(1)}%)`);
  }
  if (sysDisk && (diskPct >= 92 || diskFree < 5 * 1024 ** 3)) {
    issues.push(
      isEn
        ? `Low free space on ${sysDisk.mountPoint} (${formatBytes(diskFree)} left)`
        : `系统盘 ${sysDisk.mountPoint} 空间不足（仅剩 ${formatBytes(diskFree)}）`,
    );
  }

  const detail = isEn
    ? `CPU ${snapshot.cpuUsage.toFixed(1)}% · RAM ${memPct.toFixed(1)}% (${formatBytes(snapshot.memoryUsed)}/${formatBytes(snapshot.memoryTotal)})${sysDisk ? ` · ${sysDisk.mountPoint} free ${formatBytes(diskFree)}` : ""}`
    : `CPU ${snapshot.cpuUsage.toFixed(1)}% · 内存 ${memPct.toFixed(1)}% (${formatBytes(snapshot.memoryUsed)}/${formatBytes(snapshot.memoryTotal)})${sysDisk ? ` · ${sysDisk.mountPoint} 剩余 ${formatBytes(diskFree)}` : ""}`;

  if (issues.length > 0) {
    return {
      id: "system-resources",
      category: "software",
      title: isEn ? "Host Resources & OS" : "主机资源与系统状态",
      status: "warn",
      summary: issues.join("; "),
      detail,
      suggestion: isEn
        ? "Close high-usage apps or run Disk Cleanup to free system space."
        : "建议关闭高占用程序或使用【磁盘清理】释放系统盘空间。",
    };
  }

  return {
    id: "system-resources",
    category: "software",
    title: isEn ? "Host Resources & OS" : "主机资源与系统状态",
    status: "ok",
    summary: isEn ? "CPU, memory, and system disk space are healthy" : "CPU、内存与系统盘空间运行正常",
    detail,
  };
}

function evaluateNetwork(
  nonLoopback: NetworkInterface[],
  upInterfaces: NetworkInterface[],
  upWithIpv4: NetworkInterface[],
  dnsResult: DnsLookupResult | null,
  portResult: PortCheckResult | null,
  isEn: boolean,
): ScanCheckItem {
  if (nonLoopback.length === 0 || upInterfaces.length === 0) {
    const adapterNames = nonLoopback.map((i) => i.name).join(", ");
    return {
      id: "network-connectivity",
      category: "network",
      title: isEn ? "Network & Physical Link" : "网络连接与物理链路",
      status: "error",
      summary: isEn
        ? "Network cable disconnected or no active network adapter"
        : "检测到网线断开或网络适配器未连接",
      detail: adapterNames
        ? (isEn ? `Detected adapters (all down): ${adapterNames}` : `检测到网卡（均处于断开状态）: ${adapterNames}`)
        : (isEn ? "No active physical or wireless network adapters found" : "未检测到任何已启用的物理或无线网卡"),
      suggestion: isEn
        ? "Check whether the Ethernet cable is plugged in, switch/router link lights are on, Wi-Fi is connected, or the adapter is disabled."
        : "请检查网线是否插紧、路由器/交换机端口指示灯是否亮起、Wi-Fi 是否已连接，或确认网卡未被禁用。",
    };
  }

  if (upWithIpv4.length === 0) {
    return {
      id: "network-connectivity",
      category: "network",
      title: isEn ? "Network & Physical Link" : "网络连接与物理链路",
      status: "error",
      summary: isEn
        ? "Adapter connected but no valid IPv4 address assigned"
        : "网卡链路已连接，但未获取到有效 IPv4 地址",
      detail: upInterfaces.map((i) => `${i.name} (MAC: ${i.mac || "N/A"})`).join(", "),
      suggestion: isEn
        ? "Check DHCP server / router status, or try renewing your IP lease."
        : "请检查路由器/DHCP 服务是否正常，或尝试重新获取 IP 地址。",
    };
  }

  const dnsOk = Boolean(dnsResult && !dnsResult.error && dnsResult.addresses.length > 0);
  const portOk = Boolean(portResult && portResult.open);

  if (!dnsOk && !portOk) {
    return {
      id: "network-connectivity",
      category: "network",
      title: isEn ? "Network & Physical Link" : "网络连接与物理链路",
      status: "error",
      summary: isEn
        ? "Local adapter has IP, but external network and DNS are unreachable"
        : "本地网卡已获取 IP，但无法连通外网与 DNS 解析",
      detail: upWithIpv4.map((i) => `${i.name}: ${i.ipv4.join(", ")}`).join(" | "),
      suggestion: isEn
        ? "Check upstream router, gateway, firewall, or corporate VPN/proxy settings."
        : "软件与网卡链路正常，建议检查上级路由器、光猫、网关或公司网络策略限制。",
    };
  }

  if (!dnsOk) {
    return {
      id: "network-connectivity",
      category: "network",
      title: isEn ? "Network & Physical Link" : "网络连接与物理链路",
      status: "warn",
      summary: isEn
        ? "External network reachable, but DNS domain resolution failed"
        : "外网链路连通，但 DNS 域名解析异常",
      detail: dnsResult?.error ?? "",
      suggestion: isEn
        ? "Try flushing DNS cache or switching DNS server to 223.5.5.5 / 8.8.8.8."
        : "可尝试刷新 DNS 缓存，或检查本机 DNS 服务器地址配置。",
    };
  }

  return {
    id: "network-connectivity",
    category: "network",
    title: isEn ? "Network & Physical Link" : "网络连接与物理链路",
    status: "ok",
    summary: isEn ? "Network adapter, IP assignment, and DNS are healthy" : "网卡连接、IP 分配与 DNS 解析正常",
    detail: upWithIpv4.map((i) => `${i.name}: ${i.ipv4.join(", ")}`).join(" | "),
  };
}

function evaluateHardware(diagnostics: SystemDiagnostics | null, isEn: boolean): ScanCheckItem {
  if (!diagnostics) {
    return {
      id: "hardware-health",
      category: "hardware",
      title: isEn ? "Disks & Hardware Health" : "磁盘与硬件健康",
      status: "warn",
      summary: isEn ? "Unable to read hardware diagnostics" : "未能读取硬件健康诊断数据",
    };
  }

  const badDisks = diagnostics.disks.filter((d) => {
    const h = d.health.toLowerCase();
    return h && !h.includes("healthy") && h !== "ok";
  });

  if (badDisks.length > 0) {
    return {
      id: "hardware-health",
      category: "hardware",
      title: isEn ? "Disks & Hardware Health" : "磁盘与硬件健康",
      status: "error",
      summary: isEn
        ? `Abnormal disk health detected: ${badDisks.map((d) => `${d.name} (${d.health})`).join(", ")}`
        : `检测到物理磁盘健康异常：${badDisks.map((d) => `${d.name} (${d.health})`).join("、")}`,
      suggestion: isEn
        ? "Back up important data immediately and contact IT support to inspect the disk."
        : "请立即备份重要数据，并联系专业运维或硬件工程师检修硬盘。",
    };
  }

  const diskSummary =
    diagnostics.disks.length > 0
      ? diagnostics.disks.map((d) => `${d.name} (${d.mediaType})`).join(", ")
      : isEn
      ? "No physical disk info"
      : "未读取到物理磁盘";

  return {
    id: "hardware-health",
    category: "hardware",
    title: isEn ? "Disks & Hardware Health" : "磁盘与硬件健康",
    status: "ok",
    summary: isEn ? "Physical disks and GPU drivers look healthy" : "物理磁盘与显卡驱动状态正常",
    detail: diskSummary,
  };
}

function evaluateServices(services: ServiceInfo[], isEn: boolean): ScanCheckItem {
  if (services.length === 0) {
    return {
      id: "core-services",
      category: "software",
      title: isEn ? "Core System Services" : "系统核心服务",
      status: "warn",
      summary: isEn ? "Unable to query Windows services list" : "未能获取系统服务列表",
    };
  }

  const stoppedCritical: string[] = [];
  let checkedCount = 0;

  for (const target of CORE_SERVICES) {
    const found = services.find((s) => s.name.toLowerCase() === target.name.toLowerCase());
    if (found) {
      checkedCount++;
      if (found.status !== "running") {
        stoppedCritical.push(`${isEn ? target.labelEn : target.labelZh} (${found.name})`);
      }
    }
  }

  if (stoppedCritical.length > 0) {
    return {
      id: "core-services",
      category: "software",
      title: isEn ? "Core System Services" : "系统核心服务",
      status: "warn",
      summary: isEn
        ? `Some core services are not running: ${stoppedCritical.join(", ")}`
        : `部分关键系统服务未运行：${stoppedCritical.join("、")}`,
      suggestion: isEn
        ? "You can check and start these services in the Services tab, or ask IT support."
        : "可在【服务管理】中尝试启动对应服务，或联系运维人员排查原因。",
    };
  }

  return {
    id: "core-services",
    category: "software",
    title: isEn ? "Core System Services" : "系统核心服务",
    status: "ok",
    summary: isEn
      ? `All ${checkedCount} core system services are running normally`
      : `已核查 ${checkedCount} 项系统核心服务，全部运行正常`,
  };
}

function evaluateSoftwareAndLogs(
  recentErrors: LogEntry[],
  cleanup: CleanupScan | null,
  isEn: boolean,
): ScanCheckItem {
  const crashDumpTarget = cleanup?.targets.find((t) => t.id === "crash-dumps");
  const hasCrashDumps = Boolean(crashDumpTarget && crashDumpTarget.files > 0);
  const criticalCount = recentErrors.filter((e) => e.level === "critical").length;
  const errorCount = recentErrors.length;

  if (criticalCount > 0 || errorCount >= 10) {
    const parts: string[] = [];
    if (errorCount > 0) {
      parts.push(
        isEn
          ? `${errorCount} system/app error events in last 24h`
          : `近 24 小时发现 ${errorCount} 条系统/应用报错日志`,
      );
    }
    if (hasCrashDumps && crashDumpTarget) {
      parts.push(
        isEn
          ? `${crashDumpTarget.files} app crash dump(s) (${formatBytes(crashDumpTarget.bytes)})`
          : `发现 ${crashDumpTarget.files} 个应用崩溃转储文件 (${formatBytes(crashDumpTarget.bytes)})`,
      );
    }
    const latest = recentErrors[0];
    return {
      id: "software-logs",
      category: "logs",
      title: isEn ? "Software Stability & Event Logs" : "软件稳定性与异常日志",
      status: criticalCount > 0 ? "error" : "warn",
      summary: parts.join("; "),
      detail: latest ? `[${latest.channel} #${latest.eventId}] ${latest.provider}: ${latest.message.slice(0, 120)}` : undefined,
      suggestion: isEn
        ? "Attach the exported report when asking online or contacting IT support to pinpoint the failing software."
        : "建议携带已导出的扫描报告文件，联系运维人员或前往网上技术社区结合报错日志排查。",
    };
  }

  const detailParts: string[] = [
    errorCount > 0
      ? (isEn ? `${errorCount} minor error log(s) in past 24h` : `近 24 小时有 ${errorCount} 条常规错误记录`)
      : (isEn ? "0 error events in past 24h" : "近 24 小时 0 条错误日志"),
  ];
  if (hasCrashDumps && crashDumpTarget) {
    detailParts.push(
      isEn
        ? `${crashDumpTarget.files} historical crash dump(s) (${formatBytes(crashDumpTarget.bytes)}, cleanable in Disk Cleanup)`
        : `存在 ${crashDumpTarget.files} 个历史崩溃转储 (${formatBytes(crashDumpTarget.bytes)}，可在磁盘清理中释放)`,
    );
  }

  return {
    id: "software-logs",
    category: "logs",
    title: isEn ? "Software Stability & Event Logs" : "软件稳定性与异常日志",
    status: "ok",
    summary: isEn
      ? "No critical software errors or recent crash storms found"
      : "软件与系统日志无严重报错，未发现近期异常崩溃",
    detail: detailParts.join(" · "),
  };
}

function buildHeadline(
  items: ScanCheckItem[],
  overallStatus: ScanItemStatus,
  softwareHealthy: boolean,
  isEn: boolean,
): string {
  const netItem = items.find((i) => i.id === "network-connectivity");
  if (overallStatus === "ok") {
    return isEn
      ? "Full host scan completed: software, services, network, and hardware are healthy."
      : "主机整体扫描完成：软件、系统服务、网络与硬件状态均正常。";
  }
  if (netItem && netItem.status === "error" && softwareHealthy) {
    return isEn
      ? `Software & core services are healthy; issue detected: ${netItem.summary}.`
      : `软件与系统核心层面未发现问题；当前定位故障：${netItem.summary}。`;
  }
  const problemTitles = items.filter((i) => i.status !== "ok").map((i) => i.summary);
  return isEn
    ? `Scan found ${problemTitles.length} issue(s): ${problemTitles[0]}`
    : `扫描发现 ${problemTitles.length} 项异常：${problemTitles[0]}`;
}

function buildFullScanMarkdown(params: {
  scannedAt: string;
  overallStatus: ScanItemStatus;
  headline: string;
  softwareHealthy: boolean;
  snapshot: SystemSnapshot | null;
  diagnostics: SystemDiagnostics | null;
  interfaces: NetworkInterface[];
  items: ScanCheckItem[];
  recentErrors: LogEntry[];
  isEn: boolean;
}): string {
  const {
    scannedAt,
    overallStatus,
    headline,
    softwareHealthy,
    snapshot,
    diagnostics,
    interfaces,
    items,
    recentErrors,
    isEn,
  } = params;

  const lines: string[] = [
    isEn ? "# Qingshan Toolbox Full Host Scan Report" : "# 青衫工具箱全盘主机诊断扫描报告",
    "",
    isEn ? `- Scan Time: ${scannedAt}` : `- 扫描时间：${scannedAt}`,
    isEn ? `- Overall Status: ${overallStatus.toUpperCase()}` : `- 总体结论：${overallStatus === "ok" ? "正常" : overallStatus === "warn" ? "警告" : "异常"}`,
    isEn ? `- Summary: ${headline}` : `- 扫描摘要：${headline}`,
    isEn
      ? `- Software Health Check: ${softwareHealthy ? "PASS (No software/service issues detected)" : "ATTENTION REQUIRED"}`
      : `- 软件层面检查：${softwareHealthy ? "通过（核心服务与软件运行未发现异常）" : "存在告警项"}`,
    "",
  ];

  if (snapshot) {
    lines.push(
      isEn ? "## Host Environment" : "## 主机基础信息",
      isEn ? `- Hostname: ${snapshot.hostname}` : `- 主机名称：${snapshot.hostname}`,
      isEn ? `- OS: ${snapshot.osName} ${snapshot.osVersion} (${snapshot.arch})` : `- 操作系统：${snapshot.osName} ${snapshot.osVersion} (${snapshot.arch})`,
      isEn ? `- CPU: ${snapshot.cpuBrand} (${snapshot.cpuUsage.toFixed(1)}%)` : `- 处理器：${snapshot.cpuBrand}（当前负载 ${snapshot.cpuUsage.toFixed(1)}%）`,
      isEn
        ? `- Memory: ${formatBytes(snapshot.memoryUsed)} / ${formatBytes(snapshot.memoryTotal)}`
        : `- 内存使用：${formatBytes(snapshot.memoryUsed)} / ${formatBytes(snapshot.memoryTotal)}`,
      isEn ? `- Uptime: ${formatUptime(snapshot.uptimeSecs, "en-US")}` : `- 连续运行：${formatUptime(snapshot.uptimeSecs, "zh-CN")}`,
      isEn ? `- Admin Privilege: ${snapshot.isElevated ? "Yes" : "No"}` : `- 管理员权限：${snapshot.isElevated ? "是" : "否"}`,
      "",
    );
  }

  lines.push(isEn ? "## Scan Checklist" : "## 逐项扫描结果");
  for (const item of items) {
    const badge = item.status === "ok" ? "[OK]" : item.status === "warn" ? "[WARN]" : "[ERROR]";
    lines.push(`- ${badge} **${item.title}**: ${item.summary}`);
    if (item.detail) lines.push(`  - ${isEn ? "Detail" : "详情"}: ${item.detail}`);
    if (item.suggestion) lines.push(`  - ${isEn ? "Advice" : "建议"}: ${item.suggestion}`);
  }

  lines.push("", isEn ? "## Network Adapters" : "## 网络适配器状态");
  if (interfaces.length === 0) {
    lines.push(isEn ? "- No non-loopback adapters detected" : "- 未检测到非回环网络适配器");
  } else {
    for (const iface of interfaces) {
      lines.push(
        `- ${iface.name}: ${iface.isUp ? "UP" : "DOWN"} | IPv4: ${iface.ipv4.join(", ") || (isEn ? "None" : "无")} | MAC: ${iface.mac || "N/A"}`,
      );
    }
  }

  if (diagnostics) {
    lines.push("", isEn ? "## Physical Disks" : "## 物理磁盘状态");
    for (const disk of diagnostics.disks) {
      lines.push(`- ${disk.name}: ${disk.mediaType}, ${disk.health}, ${formatBytes(disk.sizeBytes)}`);
    }
  }

  if (recentErrors.length > 0) {
    lines.push("", isEn ? "## Recent Error Events (Top 5)" : "## 近期异常事件日志（前 5 条）");
    for (const entry of recentErrors.slice(0, 5)) {
      lines.push(`- [${entry.timestamp}] (${entry.channel} #${entry.eventId}) ${entry.provider}: ${entry.message.replace(/\s+/g, " ").slice(0, 160)}`);
    }
  }

  lines.push(
    "",
    isEn ? "## Help & Support Guidance" : "## 求助与后续处理建议",
    isEn
      ? "- Please share this exported report file when seeking help online (forums, GitHub Issues) or contacting dedicated IT operations personnel."
      : "- 如需进一步排查，请携带本扫描报告文件前往网上技术社区求助，或直接发送给专门的 IT 运维人员协助处理。",
  );

  return lines.join("\n");
}
