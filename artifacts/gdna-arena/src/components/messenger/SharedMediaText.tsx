import { splitSharedMedia } from "../../lib/video-links";

const box = { maxWidth: 240, maxHeight: 240, borderRadius: 8, display: "block", marginBottom: 4 } as const;

/** Message text; a shared video, sound or photo of ours is shown playable instead of as its address. */
export function SharedMediaText({ content, color }: { content: string | null | undefined; color: string }) {
  const { text, media, post } = splitSharedMedia(content);
  return (
    <>
      {media.map(m => m.kind === "video" ? <video key={m.url} controls playsInline preload="metadata" src={m.url} style={box} />
        : m.kind === "audio" ? <audio key={m.url} controls preload="metadata" src={m.url} style={{ width: "min(220px, 100%)", height: 38 }} />
        : <img key={m.url} src={m.url} alt="" style={box} />)}
      {text && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color, wordBreak: "break-word", whiteSpace: "pre-wrap" }} dir="auto">{text}</p>}
      {post && <a href={post} data-testid="shared-post-link" style={{ color, fontSize: 13, fontWeight: 700 }}>↗ Publication</a>}
    </>
  );
}
