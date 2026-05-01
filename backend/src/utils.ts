import { randomInt } from "crypto";

const ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export const MAX_URL_LENGTH = 2048;

export function generateShortCode(length = 7): string {
    let out = "";
    for (let i = 0; i < length; i++) {
        out += ALPHABET[randomInt(0, ALPHABET.length)];
    }
    return out;
}

// Refuse to shorten URLs whose hostname is an IP literal in any form
// (decimal integer, dotted decimal/octal, hex, IPv6) and refuse `localhost`
// or `*.localhost`. This prevents the shortener from being used to redirect
// to private/internal hosts (RFC1918, loopback, link-local, AWS metadata
// 169.254.169.254, etc.) regardless of the encoding used to obfuscate the IP.
// DNS-rebinding attacks where a public hostname resolves to a private IP
// cannot be caught at submit time and require runtime mitigations.
function isIpLiteralOrLocalhost(host: string): boolean {
    const lower = host.toLowerCase();
    if (lower === "localhost" || lower.endsWith(".localhost")) return true;
    if (host.includes(":")) return true;             // IPv6 literal in any form
    if (/^[0-9.]+$/.test(host)) return true;         // dec/octal/dotted IPv4
    if (/^0x[0-9a-f]+$/i.test(host)) return true;    // hex IPv4 integer
    return false;
}

export function isValidUrl(input: string): boolean {
    if (!input || input.length > MAX_URL_LENGTH) return false;

    let u: URL;
    try {
        u = new URL(input);
    } catch {
        return false;
    }

    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    if (u.username || u.password) return false; // userinfo is a phishing trick

    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (!host) return false;
    if (isIpLiteralOrLocalhost(host)) return false;

    return true;
}
