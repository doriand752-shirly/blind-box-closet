import type { FastifyInstance } from "fastify";
import { USER_SELECT, requireAdmin, requireUser, type AuthUser } from "./auth";
import { ACTIVITY_VISIBLE_SQL } from "./activity";
import { fetchAdmobRevenueLast7Days } from "./admob";
import { query } from "./db";
import { mergeAccountWishlistLikes, mergeInstallLikes } from "./likes";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PostRow = {
  id: string;
  kind: string;
  body: string | null;
  figure_id: string | null;
  brand_name: string | null;
  series_name: string | null;
  figure_name: string | null;
  figure_image_url: string | null;
  created_at: string;
  comment_count: number;
  author_id: string;
  username: string | null;
  display_name: string | null;
};

function mapPost(row: PostRow) {
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    figure_id: row.figure_id,
    brand_name: row.brand_name,
    series_name: row.series_name,
    figure_name: row.figure_name,
    figure_image_url: row.figure_image_url,
    created_at: row.created_at,
    comment_count: row.comment_count,
    author: {
      id: row.author_id,
      username: row.username,
      display_name: row.display_name,
    },
  };
}

function cleanText(raw: unknown, max: number) {
  return String(raw ?? "").trim().slice(0, max);
}

async function canSeePost(viewerId: string, postId: string) {
  const result = await query(
    `SELECT p.id
     FROM activity_posts p
     JOIN users u ON u.id = p.author_id
     WHERE p.id = $3 AND ${ACTIVITY_VISIBLE_SQL}`,
    [viewerId, "all", postId],
  );
  return Boolean(result.rows[0]);
}

export function registerSocialRoutes(app: FastifyInstance) {
  app.patch<{
    Body: { activity_visibility?: string };
  }>("/me", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const visibility = request.body?.activity_visibility;
      if (visibility !== "everyone" && visibility !== "friends") {
        return reply.code(400).send({ error: "Visibilité invalide" });
      }
      const updated = await query<AuthUser>(
        `UPDATE users
         SET activity_visibility = $2, updated_at = now()
         WHERE id = $1
         RETURNING ${USER_SELECT}`,
        [user.id, visibility],
      );
      return { user: updated.rows[0] };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.get<{
    Querystring: { scope?: string };
  }>("/activity", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const scope = request.query.scope === "friends" ? "friends" : "all";
      const result = await query<PostRow>(
        `SELECT p.id, p.kind, p.body, p.figure_id, p.brand_name, p.series_name,
                p.figure_name, p.figure_image_url, p.created_at, p.author_id,
                u.username, u.display_name,
                (SELECT COUNT(*)::int FROM activity_comments c WHERE c.post_id = p.id) AS comment_count
         FROM activity_posts p
         JOIN users u ON u.id = p.author_id
         WHERE ${ACTIVITY_VISIBLE_SQL}
         ORDER BY p.created_at DESC
         LIMIT 80`,
        [user.id, scope],
      );
      return { posts: result.rows.map(mapPost) };
    } catch (e: any) {
      return reply.code(e.statusCode || 401).send({ error: e.message });
    }
  });

  app.post<{
    Body: { body?: string };
  }>("/activity", async (request, reply) => {
    try {
      const user = await requireAdmin(request);
      const body = cleanText(request.body?.body, 600);
      if (body.length < 2) {
        return reply.code(400).send({ error: "Message requis" });
      }
      const inserted = await query<{
        id: string;
        kind: string;
        body: string | null;
        figure_id: string | null;
        brand_name: string | null;
        series_name: string | null;
        figure_name: string | null;
        figure_image_url: string | null;
        created_at: string;
      }>(
        `INSERT INTO activity_posts (author_id, kind, body)
         VALUES ($1, 'admin', $2)
         RETURNING id, kind, body, figure_id, brand_name, series_name,
                   figure_name, figure_image_url, created_at`,
        [user.id, body],
      );
      const row = inserted.rows[0];
      return {
        post: mapPost({
          ...row,
          comment_count: 0,
          author_id: user.id,
          username: user.username,
          display_name: user.display_name,
        }),
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.get<{
    Params: { id: string };
  }>("/activity/:id/comments", async (request, reply) => {
    try {
      const user = await requireUser(request);
      if (!UUID_RE.test(request.params.id)) {
        return reply.code(400).send({ error: "Publication invalide" });
      }
      if (!(await canSeePost(user.id, request.params.id))) {
        return reply.code(404).send({ error: "Publication introuvable" });
      }
      const result = await query<{
        id: string;
        body: string;
        created_at: string;
        author_id: string;
        username: string | null;
        display_name: string | null;
      }>(
        `SELECT c.id, c.body, c.created_at, c.author_id, u.username, u.display_name
         FROM activity_comments c
         JOIN users u ON u.id = c.author_id
         WHERE c.post_id = $1
         ORDER BY c.created_at ASC
         LIMIT 100`,
        [request.params.id],
      );
      return {
        comments: result.rows.map((row) => ({
          id: row.id,
          body: row.body,
          created_at: row.created_at,
          author: {
            id: row.author_id,
            username: row.username,
            display_name: row.display_name,
          },
        })),
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 401).send({ error: e.message });
    }
  });

  app.post<{
    Params: { id: string };
    Body: { body?: string };
  }>("/activity/:id/comments", async (request, reply) => {
    try {
      const user = await requireUser(request);
      if (!UUID_RE.test(request.params.id)) {
        return reply.code(400).send({ error: "Publication invalide" });
      }
      const body = cleanText(request.body?.body, 400);
      if (body.length < 1) {
        return reply.code(400).send({ error: "Commentaire requis" });
      }
      if (!(await canSeePost(user.id, request.params.id))) {
        return reply.code(404).send({ error: "Publication introuvable" });
      }
      const inserted = await query<{ id: string; body: string; created_at: string }>(
        `INSERT INTO activity_comments (post_id, author_id, body)
         VALUES ($1, $2, $3)
         RETURNING id, body, created_at`,
        [request.params.id, user.id, body],
      );
      const row = inserted.rows[0];
      return {
        comment: {
          id: row.id,
          body: row.body,
          created_at: row.created_at,
          author: {
            id: user.id,
            username: user.username,
            display_name: user.display_name,
          },
        },
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.post<{
    Body: { description?: string; screen?: string };
  }>("/bugs", async (request, reply) => {
    try {
      const user = await requireUser(request);
      const description = cleanText(request.body?.description, 4000);
      const screen = cleanText(request.body?.screen, 120);
      if (description.length < 3) {
        return reply.code(400).send({ error: "Description trop courte" });
      }
      const inserted = await query<{
        id: string;
        description: string;
        screen: string | null;
        status: string;
        created_at: string;
      }>(
        `INSERT INTO bug_reports (user_id, description, screen)
         VALUES ($1, $2, $3)
         RETURNING id, description, screen, status, created_at`,
        [user.id, description, screen || null],
      );
      return { report: inserted.rows[0] };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.get("/admin/bugs", async (request, reply) => {
    try {
      await requireAdmin(request);
      const result = await query(
        `SELECT b.id, b.description, b.screen, b.status, b.created_at,
                u.id AS user_id, u.username, u.display_name, u.email
         FROM bug_reports b
         JOIN users u ON u.id = b.user_id
         ORDER BY
           CASE b.status WHEN 'new' THEN 0 WHEN 'read' THEN 1 ELSE 2 END,
           b.created_at DESC
         LIMIT 200`,
      );
      return {
        reports: result.rows.map((row) => ({
          id: row.id,
          description: row.description,
          screen: row.screen,
          status: row.status,
          created_at: row.created_at,
          user: {
            id: row.user_id,
            username: row.username,
            display_name: row.display_name,
            email: row.email,
          },
        })),
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 401).send({ error: e.message });
    }
  });

  app.patch<{
    Params: { id: string };
    Body: { status?: string };
  }>("/admin/bugs/:id", async (request, reply) => {
    try {
      await requireAdmin(request);
      const status = request.body?.status;
      if (status !== "new" && status !== "read" && status !== "resolved") {
        return reply.code(400).send({ error: "Statut invalide" });
      }
      if (!UUID_RE.test(request.params.id)) {
        return reply.code(400).send({ error: "Signalement invalide" });
      }
      const updated = await query(
        `UPDATE bug_reports
         SET status = $2, updated_at = now()
         WHERE id = $1
         RETURNING id`,
        [request.params.id, status],
      );
      if (!updated.rows[0]) {
        return reply.code(404).send({ error: "Signalement introuvable" });
      }
      const result = await query(
        `SELECT b.id, b.description, b.screen, b.status, b.created_at,
                u.id AS user_id, u.username, u.display_name, u.email
         FROM bug_reports b
         JOIN users u ON u.id = b.user_id
         WHERE b.id = $1`,
        [request.params.id],
      );
      const row = result.rows[0];
      return {
        report: {
          id: row.id,
          description: row.description,
          screen: row.screen,
          status: row.status,
          created_at: row.created_at,
          user: {
            id: row.user_id,
            username: row.username,
            display_name: row.display_name,
            email: row.email,
          },
        },
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.get<{
    Querystring: { q?: string; power?: string };
  }>("/admin/users", async (request, reply) => {
    try {
      await requireAdmin(request);
      const raw = String(request.query.q || "").trim().slice(0, 80);
      const powerOnly = request.query.power === "1";
      if (!powerOnly && raw.length < 2) {
        return reply.code(400).send({ error: "Recherche trop courte" });
      }
      const like = `%${raw.toLowerCase().replace(/[%_]/g, "")}%`;
      const result = await query<{
        id: string;
        username: string | null;
        display_name: string | null;
        email: string | null;
        is_admin: boolean;
        is_power_user: boolean;
      }>(
        `SELECT id, username, display_name, email, is_admin, is_power_user
         FROM users
         WHERE ($1::boolean = false OR is_power_user = true)
           AND (
             $2::text = ''
             OR lower(COALESCE(username, '')) LIKE $3
             OR lower(COALESCE(email, '')) LIKE $3
             OR lower(COALESCE(display_name, '')) LIKE $3
           )
         ORDER BY lower(COALESCE(username, email, display_name, ''))
         LIMIT 40`,
        [powerOnly, raw, like],
      );
      return {
        users: result.rows.map((row) => ({
          id: row.id,
          username: row.username,
          display_name: row.display_name,
          email: row.email,
          is_admin: Boolean(row.is_admin),
          is_power_user: Boolean(row.is_power_user),
        })),
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 401).send({ error: e.message });
    }
  });

  app.patch<{
    Params: { id: string };
    Body: { is_power_user?: boolean };
  }>("/admin/users/:id", async (request, reply) => {
    try {
      await requireAdmin(request);
      if (!UUID_RE.test(request.params.id)) {
        return reply.code(400).send({ error: "Compte invalide" });
      }
      if (typeof request.body?.is_power_user !== "boolean") {
        return reply.code(400).send({ error: "Valeur invalide" });
      }
      const updated = await query<{
        id: string;
        username: string | null;
        display_name: string | null;
        email: string | null;
        is_admin: boolean;
        is_power_user: boolean;
      }>(
        `UPDATE users
         SET is_power_user = $2, updated_at = now()
         WHERE id = $1
         RETURNING id, username, display_name, email, is_admin, is_power_user`,
        [request.params.id, request.body.is_power_user],
      );
      const row = updated.rows[0];
      if (!row) return reply.code(404).send({ error: "Compte introuvable" });
      return {
        user: {
          id: row.id,
          username: row.username,
          display_name: row.display_name,
          email: row.email,
          is_admin: Boolean(row.is_admin),
          is_power_user: Boolean(row.is_power_user),
        },
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.get("/admin/stats", async (request, reply) => {
    try {
      await requireAdmin(request);
      const result = await query<{ accounts: number; installs_detected: number }>(
        `SELECT
           (SELECT COUNT(*)::int FROM users) AS accounts,
           (SELECT COUNT(*)::int FROM app_installs) AS installs_detected`,
      );
      const daily = await query<{ day: string; count: number }>(
        `WITH days AS (
           SELECT generate_series(
             ((CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Paris')::date - 6),
             (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Paris')::date,
             '1 day'::interval
           )::date AS day
         )
         SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
                COUNT(users.id)::int AS count
         FROM days
         LEFT JOIN users
           ON (users.created_at AT TIME ZONE 'Europe/Paris')::date = days.day
         GROUP BY days.day
         ORDER BY days.day`,
      );
      let admob = null;
      try {
        admob = await fetchAdmobRevenueLast7Days();
      } catch (admobError) {
        request.log.warn({ err: admobError }, "AdMob revenue unavailable");
      }
      return {
        ...result.rows[0],
        accounts_by_day: daily.rows,
        admob,
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 401).send({ error: e.message });
    }
  });

  app.post<{
    Body: { installId?: string };
  }>("/installs", async (request, reply) => {
    const installId = String(request.body?.installId || "").trim();
    if (!UUID_RE.test(installId)) {
      return reply.code(400).send({ error: "installId invalide" });
    }
    let userId: string | null = null;
    if (request.headers.authorization?.startsWith("Bearer ")) {
      try {
        const user = await requireUser(request);
        userId = user.id;
      } catch {
        userId = null;
      }
    }
    await query(
      `INSERT INTO app_installs (install_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (install_id) DO UPDATE SET
         last_seen_at = now(),
         user_id = COALESCE(app_installs.user_id, EXCLUDED.user_id)`,
      [installId, userId],
    );
    if (userId) {
      await mergeInstallLikes(userId, installId);
      await mergeAccountWishlistLikes(userId);
    }
    return { ok: true };
  });
}
