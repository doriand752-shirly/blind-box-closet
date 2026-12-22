CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_ja TEXT,
  logo_url TEXT,
  accent_color TEXT,
  hero_image_url TEXT,
  status TEXT NOT NULL DEFAULT 'live',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE brands ADD COLUMN IF NOT EXISTS accent_color TEXT;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS hero_image_url TEXT;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'live';

CREATE TABLE IF NOT EXISTS series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ja TEXT,
  product_form TEXT NOT NULL DEFAULT 'blind_box_mini',
  sort_order INT NOT NULL DEFAULT 0,
  release_year INT,
  cover_image_url TEXT,
  official_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id, slug)
);

CREATE TABLE IF NOT EXISTS figures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_ja TEXT,
  is_secret BOOLEAN NOT NULL DEFAULT false,
  is_limited BOOLEAN NOT NULL DEFAULT false,
  is_bonus BOOLEAN NOT NULL DEFAULT false,
  is_duo BOOLEAN NOT NULL DEFAULT false,
  image_url TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS figures_series_idx ON figures(series_id);
CREATE INDEX IF NOT EXISTS series_brand_idx ON series(brand_id);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  apple_sub TEXT NOT NULL UNIQUE,
  email TEXT,
  display_name TEXT,
  username TEXT,
  password_hash TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_email_password_idx
  ON users (lower(email))
  WHERE email IS NOT NULL AND password_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx
  ON users (lower(username))
  WHERE username IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_figures (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  figure_id UUID NOT NULL REFERENCES figures(id) ON DELETE CASCADE,
  owned_qty INT NOT NULL DEFAULT 0,
  wishlist BOOLEAN NOT NULL DEFAULT false,
  trade_qty INT NOT NULL DEFAULT 0,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, figure_id)
);

ALTER TABLE user_figures ADD COLUMN IF NOT EXISTS trade_qty INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS user_figures_user_idx ON user_figures(user_id);

CREATE TABLE IF NOT EXISTS friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id),
  CHECK (status IN ('pending', 'accepted', 'rejected'))
);

CREATE INDEX IF NOT EXISTS friendships_requester_idx ON friendships(requester_id);
CREATE INDEX IF NOT EXISTS friendships_addressee_idx ON friendships(addressee_id);

ALTER TABLE users ADD COLUMN IF NOT EXISTS activity_visibility TEXT NOT NULL DEFAULT 'friends';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_power_user BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  ALTER TABLE users
    ADD CONSTRAINT users_activity_visibility_chk
    CHECK (activity_visibility IN ('everyone', 'friends'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS activity_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body TEXT,
  figure_id UUID REFERENCES figures(id) ON DELETE SET NULL,
  brand_name TEXT,
  series_name TEXT,
  figure_name TEXT,
  figure_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (kind IN ('admin', 'acquired', 'trade'))
);

CREATE INDEX IF NOT EXISTS activity_posts_created_idx ON activity_posts (created_at DESC);
CREATE INDEX IF NOT EXISTS activity_posts_author_idx ON activity_posts (author_id);

CREATE TABLE IF NOT EXISTS activity_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES activity_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_comments_post_idx ON activity_comments (post_id, created_at);

CREATE TABLE IF NOT EXISTS bug_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  screen TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status IN ('new', 'read', 'resolved'))
);

CREATE INDEX IF NOT EXISTS bug_reports_created_idx ON bug_reports (created_at DESC);
CREATE INDEX IF NOT EXISTS bug_reports_user_idx ON bug_reports (user_id);

CREATE TABLE IF NOT EXISTS app_installs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  install_id TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS figure_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  figure_id UUID NOT NULL REFERENCES figures(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  install_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (user_id IS NOT NULL AND install_id IS NULL)
    OR (user_id IS NULL AND install_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS figure_likes_user_figure_idx
  ON figure_likes (user_id, figure_id)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS figure_likes_install_figure_idx
  ON figure_likes (install_id, figure_id)
  WHERE install_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS figure_likes_figure_idx ON figure_likes (figure_id);
