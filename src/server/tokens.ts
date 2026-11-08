import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";

// No 0/o, 1/l/i: slugs are sometimes read aloud or typed from a screen.
const SLUG_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function randomSlug(length = 10): string {
  let slug = "";
  for (let i = 0; i < length; i++) slug += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)];
  return slug;
}

/** 256-bit secret, base64url (43 chars). */
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Tokens are high-entropy, so a fast unsalted hash is enough to make a DB leak useless. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
