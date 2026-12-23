// The visitor's internet address (IP), for counting tries per visitor.
import "server-only";
import { headers } from "next/headers";

// Online, a visitor's request passes through the host's own server first, which adds
// the address it saw to the END of x-forwarded-for. Anything before that can be made
// up by the visitor, so only the last one counts. If a host puts the real address in
// another header, name it in CLIENT_IP_HEADER.
export async function clientIp() {
  const value = (await headers()).get(process.env.CLIENT_IP_HEADER || "x-forwarded-for");
  const ip = value?.split(",").at(-1).trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, "");
  if (!ip) return "unknown";
  return ip.includes(":") ? ipv6Network(ip) : ip;
}

// One home gets billions of IPv6 addresses that share the first half, so count by
// that half: "2001:db8::1" -> "2001:db8:0:0".
function ipv6Network(ip) {
  const [start, end] = ip.split("::");
  const parts = start ? start.split(":") : [];
  if (end !== undefined) {
    const after = end ? end.split(":").length : 0;
    while (parts.length + after < 8) parts.push("0");
  }
  return parts.slice(0, 4).join(":");
}
