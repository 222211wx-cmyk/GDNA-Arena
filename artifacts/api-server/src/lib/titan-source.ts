/** Accepts only video objects under TITAN's public `qaisypro/` prefix. */
const TYPES: Record<string, string> = {
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm",
};

export function titanSource(value: unknown, publicBase: string): { url: string; ext: string; contentType: string; filename: string } | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  let url: URL, base: URL;
  try { url = new URL(value); base = new URL(publicBase); } catch { return null; }
  const prefix = `${base.pathname.replace(/\/$/, "")}/qaisypro/`;
  if (url.origin !== base.origin || url.username || url.password || url.search || url.hash ||
      !url.pathname.startsWith(prefix)) return null;
  const ext = /\.(mp4|m4v|mov|webm)$/i.exec(url.pathname)?.[1].toLowerCase();
  if (!ext) return null;
  let filename: string;
  try { filename = decodeURIComponent(url.pathname.slice(prefix.length)); } catch { return null; }
  return { url: url.href, ext, contentType: TYPES[ext], filename: filename.replace(/^\d+-/, "") };
}
