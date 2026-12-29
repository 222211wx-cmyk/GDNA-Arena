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
