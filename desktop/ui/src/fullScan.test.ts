import { describe, expect, it, vi } from "vitest";
import * as api from "./api";
import { runOneClickFullScan } from "./fullScan";

describe("runOneClickFullScan", () => {
  it("completes full host scan in mock mode and exports report file", async () => {
    const result = await runOneClickFullScan("zh-CN");
    expect(result.items.length).toBe(5);
    expect(result.exportedPath).toContain("qingshan-diagnostics");
    expect(result.reportMarkdown).toContain("青衫工具箱全盘主机诊断扫描报告");
    expect(result.reportMarkdown).toContain("求助与后续处理建议");
    expect(result.softwareHealthy).toBe(true);
  });

  it("detects disconnected network cable while confirming software layer is healthy", async () => {
    const spy = vi.spyOn(api, "listInterfaces").mockResolvedValueOnce([
      {
        name: "以太网",
        mac: "00-11-22-33-44-55",
        ipv4: [],
        ipv6: [],
        isLoopback: false,
        isUp: false,
        totalReceived: 0,
        totalTransmitted: 0,
      },
    ]);

    const result = await runOneClickFullScan("zh-CN");
    spy.mockRestore();

    const netItem = result.items.find((item) => item.id === "network-connectivity");
    expect(netItem?.status).toBe("error");
    expect(netItem?.summary).toContain("网线断开");
    expect(result.softwareHealthy).toBe(true);
    expect(result.headline).toContain("软件与系统核心层面未发现问题");
  });
});
