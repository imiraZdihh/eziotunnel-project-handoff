import { describe, expect, it } from "vitest";

import { createMockTunnelServiceAdapter as createMockTunnelService } from "@/services/adapters/mock-tunnel-service-adapter";
import { SAMPLE_VLESS_URL } from "@/services/mock-data";
import { maskSecret, parseVlessUrl, redactSensitive, VlessParseError } from "@/services/vless";

const UUID = "3f8a1c52-7b6e-4d19-9a40-c2e5d7f01b86";

describe("VLESS import", () => {
  it("reads the common URL parameters", () => {
    const p = parseVlessUrl(
      `vless://${UUID}@host.example:8443?encryption=none&security=tls&type=ws&host=cdn.example&path=%2Fws&sni=sni.example&fp=chrome&flow=xtls-rprx-vision#My%20Server`,
    );
    expect(p).toMatchObject({
      name: "My Server",
      address: "host.example",
      port: 8443,
      uuid: UUID,
      encryption: "none",
      security: "tls",
      transport: "ws",
      host: "cdn.example",
      path: "/ws",
      sni: "sni.example",
      fingerprint: "chrome",
      flow: "xtls-rprx-vision",
      alpn: [],
      headerType: "none",
      allowInsecure: false,
    });
  });

  it("reads TLS TCP options, URL-encoded ALPN and the optional slash", () => {
    const p = parseVlessUrl(
      `vless://${UUID}@host.example:443/?encryption=none&security=tls&type=tcp&sni=sni.example&alpn=h2%2chttp%2f1.1&headerType=none&allowInsecure=1#TLS%20Server`,
    );

    expect(p).toMatchObject({
      name: "TLS Server",
      security: "tls",
      sni: "sni.example",
      transport: "tcp",
      alpn: ["h2", "http/1.1"],
      headerType: "none",
      allowInsecure: true,
    });
  });

  it.each([
    ["1", true],
    ["true", true],
    ["0", false],
    ["false", false],
  ])("reads allowInsecure=%s as %s", (value, expected) => {
    const p = parseVlessUrl(`vless://${UUID}@host.example:443?security=tls&allowInsecure=${value}`);
    expect(p.allowInsecure).toBe(expected);
  });

  it("keeps unsupported parameters instead of dropping them", () => {
    const p = parseVlessUrl(SAMPLE_VLESS_URL);
    expect(p.security).toBe("reality");
    expect(p.publicKey).not.toBe("");
    expect(p.shortId).toBe("6ba85179e30d4fc2");
    expect(p.extraParams).toEqual({ spx: "/" });
  });

  it("rejects text that is not a usable VLESS URL", () => {
    expect(() => parseVlessUrl("https://example.com")).toThrow(VlessParseError);
    expect(() => parseVlessUrl(`vless://${UUID}@host.example:99999`)).toThrow(VlessParseError);
    expect(() => parseVlessUrl("")).toThrow(VlessParseError);
  });

  it("masks secrets so the full value is never shown", () => {
    const masked = maskSecret(UUID);
    expect(masked).not.toContain(UUID.slice(4, -4));
    expect(masked.startsWith("3f8a")).toBe(true);
    expect(maskSecret("short")).not.toContain("short");
  });
});

describe("Logs", () => {
  it("redacts UUIDs, keys and complete VLESS URLs", () => {
    const out = redactSensitive(`import ${SAMPLE_VLESS_URL} user ${UUID} pbk=SECRETKEY123`);
    expect(out).not.toContain(UUID);
    expect(out).not.toContain("eziotunnel.example:443?");
    expect(out).not.toContain("SECRETKEY123");
  });

  it("never records credentials when a profile is imported", async () => {
    const service = createMockTunnelService();
    const profile = await service.importProfile(SAMPLE_VLESS_URL);
    const text = (await service.getLogs()).map((l) => l.message).join("\n");
    expect(text).not.toContain(profile.uuid);
    expect(text).not.toContain(profile.publicKey);
    expect(text).not.toContain("vless://");
  });
});

describe("Settings", () => {
  it("turns auto-connect off when EzioTunnel does not start with Windows", async () => {
    const service = createMockTunnelService();
    const settings = await service.getSettings();
    const saved = await service.saveSettings({ ...settings, startWithWindows: false, autoConnect: true });
    expect(saved.autoConnect).toBe(false);
  });
});
