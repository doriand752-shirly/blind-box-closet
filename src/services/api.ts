import Constants from "expo-constants";
import type {
  ActivityComment,
  ActivityPost,
  AdminAccount,
  AdminStats,
  Brand,
  BugReport,
  CollectionItem,
  CollectionStats,
  Figure,
  Friendship,
  FriendUser,
  RankedFigure,
  Series,
  SeriesProgress,
  User,
} from "../types/models";

const extra = Constants.expoConfig?.extra as { apiUrl?: string } | undefined;
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  extra?.apiUrl ||
  "https://83.149.90.247";

const LEGACY_HTTP_BASES = [
  "http://83.149.90.247:8787",
  "http://83.149.90.247",
  "http://85.17.145.134:8787",
  "http://85.17.145.134",
];

export function secureMediaUrl(uri?: string | null) {
  if (!uri) return uri;
  for (const base of LEGACY_HTTP_BASES) {
    if (uri === base || uri.startsWith(`${base}/`)) {
      return `${API_URL}${uri.slice(base.length)}`;
    }
  }
  return uri;
}

function rewriteMediaUrls<T>(value: T): T {
  if (typeof value === "string") return (secureMediaUrl(value) ?? value) as T;
  if (Array.isArray(value)) return value.map((item) => rewriteMediaUrls(item)) as T;
  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      next[key] = rewriteMediaUrls(entry);
    }
    return next as T;
  }
  return value;
}

type RequestOptions = {
  method?: string;
  token?: string | null;
  body?: unknown;
  formData?: FormData;
};

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.formData) {
    body = opts.formData;
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const res = await fetch(`${API_URL}${path}`, {
    method: opts.method || "GET",
    headers,
    body,
  });

  const data = rewriteMediaUrls(await res.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request<{ ok: boolean }>("/health"),

  register: (body: {
    email: string;
    password: string;
    username: string;
    displayName?: string;
    installId?: string;
  }) =>
    request<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body,
    }),

  login: (body: { email: string; password: string; installId?: string }) =>
    request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body,
    }),

  me: (token: string) => request<{ user: User }>("/me", { token }),

  updateProfile: (
    token: string,
    body: { activity_visibility: "everyone" | "friends" },
  ) => request<{ user: User }>("/me", { method: "PATCH", token, body }),

  deleteAccount: (token: string) =>
    request<{ ok: boolean }>("/me", { method: "DELETE", token }),

  reportInstall: (installId: string, token?: string | null) =>
    request<{ ok: boolean }>("/installs", {
      method: "POST",
      token,
      body: { installId },
    }),

  activity: (token: string, scope: "all" | "friends") =>
    request<{ posts: ActivityPost[] }>(`/activity?scope=${scope}`, { token }),

  communityRankings: () =>
    request<{ most_liked: RankedFigure[]; most_owned: RankedFigure[] }>(
      "/community/rankings",
    ),

  figureLikeCount: (figureId: string) =>
    request<{ like_count: number }>(`/community/figures/${figureId}`),

  likes: (opts: { token?: string | null; installId?: string | null }) => {
    const qs = opts.token || !opts.installId ? "" : `?installId=${encodeURIComponent(opts.installId)}`;
    return request<{ figure_ids: string[] }>(`/likes${qs}`, { token: opts.token });
  },

  mergeWishlistLikes: (opts: {
    token?: string | null;
    installId?: string | null;
    figureIds: string[];
  }) =>
    request<{ figure_ids: string[] }>("/likes/from-wishlist", {
      method: "PUT",
      token: opts.token,
      body: {
        figureIds: opts.figureIds,
        installId: opts.token ? undefined : opts.installId,
      },
    }),

  setLike: (opts: {
    token?: string | null;
    installId?: string | null;
    figureId: string;
    liked: boolean;
  }) =>
    request<{ liked: boolean; like_count: number; figure_ids: string[] }>("/likes", {
      method: "PUT",
      token: opts.token,
      body: {
        figureId: opts.figureId,
        liked: opts.liked,
        installId: opts.token ? undefined : opts.installId,
      },
    }),

  clearGuestLikes: (installId: string) =>
    request<{ ok: boolean }>(`/likes?installId=${encodeURIComponent(installId)}`, {
      method: "DELETE",
    }),

  publishAnnouncement: (token: string, body: string) =>
    request<{ post: ActivityPost }>("/activity", {
      method: "POST",
      token,
      body: { body },
    }),

  activityComments: (token: string, postId: string) =>
    request<{ comments: ActivityComment[] }>(`/activity/${postId}/comments`, { token }),

  addComment: (token: string, postId: string, body: string) =>
    request<{ comment: ActivityComment }>(`/activity/${postId}/comments`, {
      method: "POST",
      token,
      body: { body },
    }),

  submitBug: (token: string, body: { description: string; screen?: string }) =>
    request<{ report: BugReport }>("/bugs", { method: "POST", token, body }),

  adminBugReports: (token: string) =>
    request<{ reports: BugReport[] }>("/admin/bugs", { token }),

  updateBugReport: (
    token: string,
    id: string,
    status: "new" | "read" | "resolved",
  ) =>
    request<{ report: BugReport }>(`/admin/bugs/${id}`, {
      method: "PATCH",
      token,
      body: { status },
    }),

  adminStats: (token: string) => request<AdminStats>("/admin/stats", { token }),

  adminUsers: (token: string, params?: { q?: string; power?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.q) q.set("q", params.q);
    if (params?.power) q.set("power", "1");
    const qs = q.toString();
    return request<{ users: AdminAccount[] }>(`/admin/users${qs ? `?${qs}` : ""}`, { token });
  },

  adminSetPowerUser: (token: string, id: string, isPowerUser: boolean) =>
    request<{ user: AdminAccount }>(`/admin/users/${id}`, {
      method: "PATCH",
      token,
      body: { is_power_user: isPowerUser },
    }),

  brands: () => request<{ brands: Brand[] }>("/catalog/brands"),

  brandChecklist: (slug: string, bucket: "all" | "main" | "extras" = "all") =>
    request<{
      brand: Brand;
      series: Series[];
      figures: Figure[];
    }>(`/catalog/brands/${encodeURIComponent(slug)}/checklist?bucket=${bucket}`),

  series: (params?: { brandId?: string; brandSlug?: string }) => {
    const q = new URLSearchParams();
    if (params?.brandId) q.set("brandId", params.brandId);
    if (params?.brandSlug) q.set("brandSlug", params.brandSlug);
    const qs = q.toString();
    return request<{ series: Series[] }>(`/catalog/series${qs ? `?${qs}` : ""}`);
  },

  seriesDetail: (id: string) =>
    request<{ series: Series; figures: Figure[] }>(`/catalog/series/${id}`),

  searchCatalog: (q: string, brandSlugs: string[]) => {
    const params = new URLSearchParams();
    params.set("q", q);
    if (brandSlugs.length) params.set("brands", brandSlugs.join(","));
    return request<{
      series: {
        id: string;
        name_en: string;
        product_form: string | null;
        cover_image_url: string | null;
        image_url: string | null;
        brand_slug: string;
        brand_name: string;
      }[];
      figures: {
        id: string;
        name_en: string;
        image_url: string | null;
        series_id: string;
        series_name: string;
        product_form: string | null;
        brand_slug: string;
        brand_name: string;
      }[];
    }>(`/catalog/search?${params.toString()}`);
  },

  figures: (params?: { q?: string; seriesId?: string; secretsOnly?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.q) q.set("q", params.q);
    if (params?.seriesId) q.set("seriesId", params.seriesId);
    if (params?.secretsOnly) q.set("secretsOnly", "1");
    const qs = q.toString();
    return request<{ figures: Figure[] }>(`/catalog/figures${qs ? `?${qs}` : ""}`);
  },

  collection: (token: string) =>
    request<{
      items: CollectionItem[];
      stats: CollectionStats;
      seriesProgress: SeriesProgress[];
    }>("/me/collection", { token }),

  upsertCollection: (
    token: string,
    body: {
      figureId: string;
      owned_qty?: number;
      wishlist?: boolean;
      trade_qty?: number;
      notes?: string | null;
      emitActivity?: boolean;
    },
  ) =>
    request<{ item?: CollectionItem; deleted?: boolean }>("/me/collection", {
      method: "PUT",
      token,
      body,
    }),

  syncCollection: (
    token: string,
    entries: {
      figureId: string;
      owned_qty?: number;
      wishlist?: boolean;
      trade_qty?: number;
      notes?: string | null;
    }[],
  ) =>
    request<{ ok: boolean; received: number; written: number }>("/me/collection/bulk", {
      method: "PUT",
      token,
      body: { entries },
    }),

  friends: (token: string) =>
    request<{ friends: Friendship[] }>("/friends", { token }),

  friendRequest: (token: string, username: string) =>
    request<{ friendship: unknown; user?: FriendUser; autoAccepted?: boolean }>(
      "/friends/request",
      { method: "POST", token, body: { username } },
    ),

  acceptFriend: (token: string, friendshipId: string) =>
    request<{ friendship: unknown }>(`/friends/${friendshipId}/accept`, {
      method: "POST",
      token,
      body: {},
    }),

  rejectFriend: (token: string, friendshipId: string) =>
    request<{ friendship: unknown }>(`/friends/${friendshipId}/reject`, {
      method: "POST",
      token,
      body: {},
    }),

  removeFriend: (token: string, friendshipId: string) =>
    request<{ ok: boolean }>(`/friends/${friendshipId}`, {
      method: "DELETE",
      token,
    }),

  friendCollection: (token: string, friendUserId: string) =>
    request<{
      user: FriendUser;
      items: CollectionItem[];
      liked_figure_ids?: string[];
      liked_items?: CollectionItem[];
    }>(`/friends/${friendUserId}/collection`, { token }),

  createBrand: (
    token: string,
    body: { slug: string; name: string; name_ja?: string; logo_url?: string },
  ) =>
    request<{ brand: Brand }>("/admin/brands", { method: "POST", token, body }),

  createSeries: (
    token: string,
    body: {
      brand_id: string;
      slug: string;
      name_en: string;
      name_ja?: string;
      product_form?: string;
      sort_order?: number;
      release_year?: number;
      cover_image_url?: string;
      official_url?: string;
    },
  ) =>
    request<{ series: Series }>("/admin/series", { method: "POST", token, body }),

  updateSeries: (token: string, id: string, body: Partial<Series>) =>
    request<{ series: Series }>(`/admin/series/${id}`, {
      method: "PATCH",
      token,
      body,
    }),

  deleteSeries: (token: string, id: string) =>
    request<{ ok: boolean }>(`/admin/series/${id}`, { method: "DELETE", token }),

  createFigure: (
    token: string,
    body: {
      series_id: string;
      name_en: string;
      name_ja?: string;
      is_secret?: boolean;
      is_limited?: boolean;
      is_bonus?: boolean;
      is_duo?: boolean;
      image_url?: string;
      sort_order?: number;
    },
  ) =>
    request<{ figure: Figure }>("/admin/figures", { method: "POST", token, body }),

  updateFigure: (token: string, id: string, body: Partial<Figure>) =>
    request<{ figure: Figure }>(`/admin/figures/${id}`, {
      method: "PATCH",
      token,
      body,
    }),

  deleteFigure: (token: string, id: string) =>
    request<{ ok: boolean }>(`/admin/figures/${id}`, { method: "DELETE", token }),

  adminMedia: (token: string, params?: { kind?: string; q?: string }) => {
    const q = new URLSearchParams();
    if (params?.kind) q.set("kind", params.kind);
    if (params?.q) q.set("q", params.q);
    const qs = q.toString();
    return request<{ media: { name: string; url: string }[] }>(
      `/admin/media${qs ? `?${qs}` : ""}`,
      { token },
    );
  },

  upload: async (token: string, uri: string, kind: "figures" | "series" | "brands" = "figures") => {
    const form = new FormData();
    const name = uri.split("/").pop() || "upload.jpg";
    form.append("file", {
      uri,
      name,
      type: "image/jpeg",
    } as any);
    form.append("kind", kind);
    return request<{ url: string }>("/admin/upload", {
      method: "POST",
      token,
      formData: form,
    });
  },
};
