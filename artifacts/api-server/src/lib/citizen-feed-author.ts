import { canSeeCitizen, citizenFieldVisible } from "./citizen-policy";

export type CitizenFeedAuthorRow = {
  id: number; username: string; displayName: string | null; avatarUrl: string | null;
  visibility: string | null; avatarVisibility: string | null; friend: boolean; blocked: boolean;
};

/** The name and photo of the platform profile (/u/:username), under the same privacy rules as citizenProjection. */
export function citizenFeedAuthor(row: CitizenFeedAuthorRow, viewerId: number | null) {
  const self = row.id === viewerId;
  const blocked = !self && row.blocked;
  const visibility = row.visibility ?? "everyone";
  return {
    id: row.id,
    username: row.username,
    displayName: canSeeCitizen(visibility, self, row.friend, blocked) && row.displayName ? row.displayName : row.username,
    avatarUrl: citizenFieldVisible(visibility, row.avatarVisibility ?? undefined, self, row.friend, blocked) ? row.avatarUrl : null,
  };
}
