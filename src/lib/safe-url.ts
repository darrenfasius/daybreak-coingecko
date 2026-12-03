export function httpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function xHandle(value: string | null | undefined): string | null {
  const v = value?.trim().replace(/^@/, "");
  return v && /^[A-Za-z0-9_]{1,15}$/.test(v) ? v : null;
}
