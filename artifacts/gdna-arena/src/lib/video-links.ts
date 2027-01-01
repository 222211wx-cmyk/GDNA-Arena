/** Links in a post or story that point at a video file, and the text without them. */
export function splitVideoLinks(text: string | null | undefined): { text: string; videos: string[] } {
  const videos: string[] = [];
  const rest = (text ?? "").replace(/https?:\/\/[^\s<>"']+/gi, found => {
    const url = found.replace(/[.,;:!?)\]}،؛؟]+$/, "");
    if (!/\.(mp4|webm|mov)([?#].*)?$/i.test(url)) return found;
    if (!videos.includes(url)) videos.push(url);
    return found.slice(url.length);
  });
  return { text: videos.length ? rest.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim() : (text ?? ""), videos };
}

// Our own file hosts only: a chat never loads media from an address someone else controls.
const OWN_MEDIA = /https:\/\/(?:cdn\.gdnaarena\.app|pub-cc5e4e02b9e1497ea4c772ac67d3f45f\.r2\.dev)\/[^\s<>"']+\.(mp4|m4v|mov|webm|mp3|m4a|wav|ogg|jpe?g|png|webp|gif)(?:\?[^\s<>"']*)?(?=\s|$)/gi;
// A post's file, served by our own sites; without an extension it is a photo.
const POST_MEDIA = /https:\/\/(?:www\.)?(?:gdnaarena\.app|zenith-royal\.net)\/api\/social\/v2\/media\/\d+\/[a-f0-9-]{36}(?:\.(mp4|mov|webm))?(?=\s|$)/gi;
const POST_LINK = /https:\/\/(?:www\.)?(?:gdnaarena\.app|zenith-royal\.net)\/messages\?tab=actus&post=\d+(?=\s|$)/i;
export type SharedMedia = { url: string; kind: "video" | "audio" | "image" };

/** A message that carries one of our media addresses: the files to play, the words without them, and the post they came from. */
export function splitSharedMedia(content: string | null | undefined): { text: string; media: SharedMedia[]; post?: string } {
  const media: SharedMedia[] = [];
  const take = (url: string, ext = "jpg") => {
    const kind = /^(mp4|m4v|mov|webm)$/i.test(ext) ? "video" : /^(mp3|m4a|wav|ogg)$/i.test(ext) ? "audio" : "image";
    if (!media.some(m => m.url === url)) media.push({ url, kind });
    return "";
  };
  let rest = (content ?? "").replace(OWN_MEDIA, take).replace(POST_MEDIA, take);
  if (!media.length) return { text: content ?? "", media };
  const post = POST_LINK.exec(rest)?.[0];
  if (post) rest = rest.replace(post, "");
  return { text: rest.replace(/\n{2,}/g, "\n").trim(), media, ...(post ? { post } : {}) };
}
