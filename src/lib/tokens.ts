import { createHash, randomBytes } from "node:crypto";

/** A random URL-safe token and its SHA-256 hash (we store only the hash). */
export function newToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
