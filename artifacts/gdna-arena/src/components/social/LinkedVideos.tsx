import type { CSSProperties } from "react";

/** Players for the video files linked in a post or story. Taps stay on the player. */
export default function LinkedVideos({ urls, style, autoPlay, onEnded }: { urls: string[]; style?: CSSProperties; autoPlay?: boolean; onEnded?: () => void }) {
  return <>{urls.map(url => (
    <video key={url} src={url} controls playsInline preload="metadata" autoPlay={autoPlay} data-testid="linked-video"
      onClick={e => e.stopPropagation()} onEnded={onEnded}
      style={{ display: "block", width: "100%", maxHeight: "70vh", background: "#000", borderRadius: 12, marginBottom: 10, ...style }} />
  ))}</>;
}
