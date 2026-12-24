export type User = {
  id: string;
  apple_sub: string;
  email: string | null;
  display_name: string | null;
  username?: string | null;
  is_admin: boolean;
  is_power_user?: boolean;
  activity_visibility?: "everyone" | "friends";
};

export type AdminAccount = {
  id: string;
  username: string | null;
  display_name: string | null;
  email: string | null;
  is_admin: boolean;
  is_power_user: boolean;
};

export type ActivityAuthor = {
  id: string;
  username: string | null;
  display_name: string | null;
};

export type ActivityPost = {
  id: string;
  kind: "admin" | "acquired" | "trade" | string;
  body: string | null;
  figure_id: string | null;
  brand_name: string | null;
  series_name: string | null;
  figure_name: string | null;
  figure_image_url: string | null;
  created_at: string;
  comment_count: number;
  author: ActivityAuthor;
};

export type ActivityComment = {
  id: string;
  body: string;
  created_at: string;
  author: ActivityAuthor;
};

export type BugReport = {
  id: string;
  description: string;
  screen: string | null;
  status: "new" | "read" | "resolved" | string;
  created_at: string;
  user?: {
    id: string;
    username: string | null;
    display_name: string | null;
    email: string | null;
  };
};

export type AdminDayCount = {
  day: string;
  count: number;
};

export type AdminDayAmount = {
  day: string;
  amount: number;
};

export type AdminAdmobRevenue = {
  currency: string;
  total: number;
  days: AdminDayAmount[];
};

export type AdminStats = {
  accounts: number;
  installs_detected: number;
  accounts_by_day?: AdminDayCount[];
  admob?: AdminAdmobRevenue | null;
};

export type FriendUser = {
  id: string;
  username: string | null;
  display_name: string | null;
};

export type Friendship = {
  id: string;
  status: "pending" | "accepted" | "rejected" | string;
  created_at: string;
  direction: "incoming" | "outgoing" | string;
  user: FriendUser;
};

export type Brand = {
  id: string;
  slug: string;
  name: string;
  name_ja: string | null;
  logo_url: string | null;
  accent_color?: string | null;
  hero_image_url?: string | null;
  status?: "live" | "coming_soon" | string;
  series_count?: number;
  figure_count?: number;
  main_figure_count?: number;
};

export type Series = {
  id: string;
  brand_id: string;
  slug: string;
  name_en: string;
  name_ja: string | null;
  product_form: string;
  sort_order: number;
  release_year: number | null;
  cover_image_url: string | null;
  official_url: string | null;
  brand_slug?: string;
  brand_name?: string;
  figure_count?: number;
  secret_count?: number;
};

export type Figure = {
  id: string;
  series_id: string;
  name_en: string;
  name_ja: string | null;
  is_secret: boolean;
  is_limited: boolean;
  is_bonus: boolean;
  is_duo: boolean;
  image_url: string | null;
  sort_order: number;
  series_name?: string;
  series_slug?: string;
  brand_name?: string;
  brand_slug?: string;
};

export type CollectionItem = {
  user_id?: string;
  figure_id: string;
  owned_qty: number;
  wishlist: boolean;
  trade_qty?: number;
  notes: string | null;
  name_en: string;
  name_ja: string | null;
  image_url: string | null;
  is_secret: boolean;
  is_limited: boolean;
  is_bonus: boolean;
  is_duo: boolean;
  series_id: string;
  series_name: string;
  series_slug: string;
  brand_name: string;
  brand_slug?: string;
};

export type CollectionStats = {
  owned_figures: number;
  owned_qty_total: number;
  wishlist_count: number;
  total_figures: number;
};

export type SeriesProgress = {
  id: string;
  name_en: string;
  slug: string;
  cover_image_url: string | null;
  total: number;
  owned: number;
};

export type RankedFigure = {
  figure_id: string;
  name_en: string;
  image_url: string | null;
  series_id: string;
  series_name: string;
  brand_name: string;
  brand_slug: string;
  like_count?: number;
  owned_count?: number;
};
