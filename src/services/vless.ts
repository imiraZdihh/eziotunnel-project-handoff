import type { ProfileDraft, SecurityMode } from "./types";

export class VlessParseError extends Error {}

const KNOWN_PARAMS = [
  "encryption",
  "security",
  "type",
  "host",
  "path",
  "sni",
  "fp",
  "pbk",
  "sid",
  "flow",
  "alpn",
  "headerType",
  "allowInsecure",
] as const;

const URL_PATTERN = /^vless:\/\/([^@/?#]+)@(\[[^\]]+\]|[^:/?#]+):(\d+)\/?(?:\?([^#]*))?(?:#(.*))?$/i;

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Parses a vless:// share link. Runs entirely locally; nothing leaves the machine. */
export function parseVlessUrl(input: string): ProfileDraft {
  const text = input.trim();
  if (!text) throw new VlessParseError("Paste a VLESS URL to continue.");
  if (!/^vless:\/\//i.test(text)) {
    throw new VlessParseError("This is not a VLESS URL. It must start with vless://");
  }
  const match = URL_PATTERN.exec(text);
  if (!match) {
    throw new VlessParseError("The URL is incomplete. Expected vless://uuid@address:port?parameters#name");
  }
  const [, rawUuid = "", rawAddress = "", rawPort = "", rawQuery = "", rawName = ""] = match;
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new VlessParseError("The port must be between 1 and 65535.");
  }

  const params = new URLSearchParams(rawQuery);
  const known: Record<string, string> = {};
  const extraParams: Record<string, string> = {};
  for (const [key, value] of params) {
    if ((KNOWN_PARAMS as readonly string[]).includes(key)) known[key] = value;
    else extraParams[key] = value;
  }

  const securityRaw = (known["security"] ?? "none").toLowerCase();
  let security: SecurityMode = "none";
  if (securityRaw === "tls" || securityRaw === "reality") security = securityRaw;
  else if (securityRaw !== "none" && securityRaw !== "") extraParams["security"] = securityRaw;

  const address = rawAddress.replace(/^\[|\]$/g, "");
  const name = decode(rawName).trim() || `${address}:${port}`;
  const alpn = (known["alpn"] ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  const allowInsecureValue = (known["allowInsecure"] ?? "").toLowerCase();

  return {
    name,
    location: "Unknown location",
    address,
    port,
    uuid: decode(rawUuid),
    encryption: known["encryption"] ?? "none",
    security,
    transport: (known["type"] ?? "tcp").toLowerCase(),
    host: known["host"] ?? "",
    path: known["path"] ?? "",
    sni: known["sni"] ?? "",
    fingerprint: known["fp"] ?? "",
    publicKey: known["pbk"] ?? "",
    shortId: known["sid"] ?? "",
    flow: known["flow"] ?? "",
    alpn,
    headerType: known["headerType"] ?? "none",
    allowInsecure: allowInsecureValue === "1" || allowInsecureValue === "true",
    extraParams,
  };
}

/** Shows only the first and last few characters of a secret. */
export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const VLESS_RE = /vless:\/\/\S+/gi;
const KEY_PARAM_RE = /\b(pbk|sid|password|privateKey|private_key)=([^&\s]+)/gi;

/** Strips share links, UUIDs and key material from text before it is logged or exported. */
export function redactSensitive(text: string): string {
  return text
    .replace(VLESS_RE, "vless://[redacted]")
    .replace(UUID_RE, "[redacted-uuid]")
    .replace(KEY_PARAM_RE, "$1=[redacted]");
}
