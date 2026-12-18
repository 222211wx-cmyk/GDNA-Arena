import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { citizenFetch } from "@/lib/citizen";
import { useCitizenViewerScope, type CitizenProfile, type CitizenViewerScope } from "@/hooks/use-citizen";

export type ListingType = "market" | "service";

export interface CitizenListing {
  id: number;
  type: ListingType;
  title: string;
  description: string;
  price: number;
  city: string | null;
  createdAt: string;
  seller: CitizenProfile;
  gate: ServiceGate | null;
  deliveryDays: number | null;
  guarantee: string | null;
  templateKind: TemplateKind | null;
  downloadUrl: string | null;
  online: boolean;
}

export type TemplateKind = "stream_overlay" | "video_kit" | "ai_prompt" | "web_template";

export type ServiceGate = "ai_lab" | "creators" | "cyber_vault" | "growth";

export interface CreateListingInput {
  type: ListingType;
  title: string;
  description: string;
  price: number;
  city?: string | null;
  gate?: ServiceGate;
  deliveryDays?: number;
  guarantee?: string;
  templateKind?: TemplateKind;
  assetUrl?: string;
}

export const listingKeys = {
  // Listings embed a viewer-personalized seller projection (isSelf / canMessage /
  // isFollowing), so they must be scoped to the authenticated viewer too.
  typePrefix: (scope: CitizenViewerScope, type: ListingType) =>
    ["citizen", "v", scope, "listings", type] as const,
  list: (scope: CitizenViewerScope, type: ListingType, city?: string) =>
    ["citizen", "v", scope, "listings", type, city ?? ""] as const,
};

function listingQuery(type: ListingType, city?: string): string {
  const q = new URLSearchParams({ type });
  if (city) q.set("city", city);
  return `?${q.toString()}`;
}

export function useCitizenListings(type: ListingType, city?: string, gate?: ServiceGate, q?: string) {
  const { scope, ready } = useCitizenViewerScope();
  return useQuery({
    queryKey: [...listingKeys.list(scope, type, city), gate ?? "", q ?? ""],
    queryFn: () => {
      const extra = new URLSearchParams();
      if (gate) extra.set("gate", gate);
      if (q) extra.set("q", q);
      const e = extra.toString();
      return citizenFetch<{ listings: CitizenListing[] }>(`/api/citizen-listings${listingQuery(type, city)}${e ? `&${e}` : ""}`);
    },
    enabled: ready,
    refetchInterval: type === "service" ? 15_000 : false,
  });
}

export interface ServicesRadar { onlineUsers: number; arcotimeNow: number; sameSearch: number; experts: number; expertUserIds: number[] }
export function useServicesRadar(gate?: ServiceGate, q?: string) {
  const { scope, ready } = useCitizenViewerScope();
  return useQuery({
    queryKey: ["citizen", "v", scope, "services-radar", gate ?? "", q ?? ""],
    queryFn: () => {
      const p = new URLSearchParams();
      if (gate) p.set("gate", gate);
      if (q) p.set("q", q);
      return citizenFetch<ServicesRadar>(`/api/services/radar?${p.toString()}`);
    },
    enabled: ready,
    refetchInterval: 10_000,
  });
}

export type LiveDropStatus = "pending" | "accepted" | "rejected" | "expired";
export interface LiveDrop {
  id: number; gate: ServiceGate; title: string; description: string; budget: number | null;
  status: LiveDropStatus; acceptedBy: number | null; acceptedServiceId: number | null;
  createdAt: string; expiresAt: string; targets: number; pending: number; rejected: number;
  requesterName?: string; requesterId?: number;
}
export function useMyLiveDrops() {
  const { scope, ready } = useCitizenViewerScope();
  return useQuery({
    queryKey: ["citizen", "v", scope, "live-drops", "mine"],
    queryFn: () => citizenFetch<{ drops: LiveDrop[] }>("/api/services/live-drops/mine"),
    enabled: ready && scope !== "anon",
    refetchInterval: 5_000,
  });
}
export function useIncomingLiveDrops() {
  const { scope, ready } = useCitizenViewerScope();
  return useQuery({
    queryKey: ["citizen", "v", scope, "live-drops", "incoming"],
    queryFn: () => citizenFetch<{ drops: LiveDrop[] }>("/api/services/live-drops/incoming"),
    enabled: ready && scope !== "anon",
    refetchInterval: 5_000,
  });
}
export function useCreateLiveDrop() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: { gate: ServiceGate; title: string; description?: string; budget?: number }) =>
      citizenFetch<LiveDrop>("/api/services/live-drops", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["citizen"] }); },
  });
}
export function useRespondLiveDrop() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: number; accept: boolean }) =>
      citizenFetch<{ status: LiveDropStatus; serviceId: number; requesterId: number }>(`/api/services/live-drops/${id}/respond`, { method: "POST", body: JSON.stringify({ accept }) }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["citizen"] }); },
  });
}

export function useCreateListing() {
  const qc = useQueryClient();
  const { scope } = useCitizenViewerScope();
  return useMutation({
    mutationFn: (data: CreateListingInput) =>
      citizenFetch<CitizenListing>("/api/citizen-listings", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: (listing) => {
      void qc.invalidateQueries({ queryKey: listingKeys.typePrefix(scope, listing.type) });
    },
  });
}

export function useDeleteListing() {
  const qc = useQueryClient();
  const { scope } = useCitizenViewerScope();
  return useMutation({
    mutationFn: ({ id }: { id: number; type: ListingType }) =>
      citizenFetch<{ success: true }>(`/api/citizen-listings/${id}`, { method: "DELETE" }),
    onSuccess: (_r, { type }) => {
      void qc.invalidateQueries({ queryKey: listingKeys.typePrefix(scope, type) });
    },
  });
}

export function useTemplates(kind?: TemplateKind) {
  const { scope, ready } = useCitizenViewerScope();
  return useQuery({
    queryKey: ["citizen", "v", scope, "listings", "service", "templates", kind ?? "any"],
    queryFn: () => citizenFetch<{ listings: CitizenListing[] }>(`/api/citizen-listings?type=service&gate=creators&template=${kind ?? "any"}`),
    enabled: ready,
  });
}
