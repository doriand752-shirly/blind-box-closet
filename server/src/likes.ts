import type { FastifyInstance, FastifyRequest } from "fastify";
import { optionalUser } from "./auth";
import { query } from "./db";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RankedFigure = {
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

function cleanInstallId(raw: unknown) {
  const id = String(raw ?? "").trim();
  return UUID_RE.test(id) ? id : null;
}

async function likeCount(figureId: string) {
  const result = await query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM figure_likes WHERE figure_id = $1`,
    [figureId],
  );
  return result.rows[0]?.n ?? 0;
}

async function likedFigureIds(userId: string | null, installId: string | null) {
  if (userId) {
    const result = await query<{ figure_id: string }>(
      `SELECT figure_id FROM figure_likes WHERE user_id = $1`,
      [userId],
    );
    return result.rows.map((row) => row.figure_id);
  }
  if (installId) {
    const result = await query<{ figure_id: string }>(
      `SELECT figure_id FROM figure_likes WHERE install_id = $1`,
      [installId],
    );
    return result.rows.map((row) => row.figure_id);
  }
  return [];
}

export async function mergeInstallLikes(userId: string, installId: string) {
  if (!UUID_RE.test(installId)) return;
  await query(
    `INSERT INTO figure_likes (figure_id, user_id)
     SELECT figure_id, $1
     FROM figure_likes
     WHERE install_id = $2
     ON CONFLICT (user_id, figure_id) WHERE user_id IS NOT NULL DO NOTHING`,
    [userId, installId],
  );
  await query(`DELETE FROM figure_likes WHERE install_id = $1`, [installId]);
}

/** Copy account wishlists into likes so the two lists become one. */
export async function mergeAccountWishlistLikes(userId?: string) {
  if (userId) {
    await query(
      `INSERT INTO figure_likes (figure_id, user_id)
       SELECT figure_id, user_id
       FROM user_figures
       WHERE user_id = $1 AND wishlist = true
       ON CONFLICT (user_id, figure_id) WHERE user_id IS NOT NULL DO NOTHING`,
      [userId],
    );
    return;
  }
  await query(
    `INSERT INTO figure_likes (figure_id, user_id)
     SELECT figure_id, user_id
     FROM user_figures
     WHERE wishlist = true
     ON CONFLICT (user_id, figure_id) WHERE user_id IS NOT NULL DO NOTHING`,
  );
}

export async function likeFigureIds(
  userId: string | null,
  installId: string | null,
  figureIds: string[],
) {
  const ids = [...new Set(figureIds.filter((id) => UUID_RE.test(id)))];
  if (!ids.length) return;
  if (userId) {
    await query(
      `INSERT INTO figure_likes (figure_id, user_id)
       SELECT f.id, $1
       FROM figures f
       WHERE f.id = ANY($2::uuid[])
       ON CONFLICT (user_id, figure_id) WHERE user_id IS NOT NULL DO NOTHING`,
      [userId, ids],
    );
    return;
  }
  if (!installId) return;
  await query(
    `INSERT INTO figure_likes (figure_id, install_id)
     SELECT f.id, $1
     FROM figures f
     WHERE f.id = ANY($2::uuid[])
     ON CONFLICT (install_id, figure_id) WHERE install_id IS NOT NULL DO NOTHING`,
    [installId, ids],
  );
}

export async function likedFigureIdsForUser(userId: string) {
  return likedFigureIds(userId, null);
}

async function resolveLiker(request: FastifyRequest, installRaw: unknown) {
  const user = await optionalUser(request);
  if (user) return { userId: user.id, installId: null as string | null };
  const installId = cleanInstallId(installRaw);
  if (!installId) {
    throw Object.assign(new Error("installId requis"), { statusCode: 400 });
  }
  return { userId: null as string | null, installId };
}

export function registerLikeRoutes(app: FastifyInstance) {
  app.get("/community/rankings", async (_request, reply) => {
    try {
      const liked = await query<RankedFigure>(
        `SELECT f.id AS figure_id, f.name_en, f.image_url, f.series_id,
                s.name_en AS series_name, b.name AS brand_name, b.slug AS brand_slug,
                COUNT(*)::int AS like_count
         FROM figure_likes fl
         JOIN figures f ON f.id = fl.figure_id
         JOIN series s ON s.id = f.series_id
         JOIN brands b ON b.id = s.brand_id
         GROUP BY f.id, f.name_en, f.image_url, f.series_id, s.name_en, b.name, b.slug
         ORDER BY like_count DESC, f.name_en ASC
         LIMIT 10`,
      );
      const owned = await query<RankedFigure>(
        `SELECT f.id AS figure_id, f.name_en, f.image_url, f.series_id,
                s.name_en AS series_name, b.name AS brand_name, b.slug AS brand_slug,
                COUNT(*)::int AS owned_count
         FROM user_figures uf
         JOIN figures f ON f.id = uf.figure_id
         JOIN series s ON s.id = f.series_id
         JOIN brands b ON b.id = s.brand_id
         WHERE uf.owned_qty > 0
         GROUP BY f.id, f.name_en, f.image_url, f.series_id, s.name_en, b.name, b.slug
         ORDER BY owned_count DESC, f.name_en ASC
         LIMIT 10`,
      );
      return { most_liked: liked.rows, most_owned: owned.rows };
    } catch (e: any) {
      return reply.code(500).send({ error: e.message || "Server error" });
    }
  });

  app.get<{
    Params: { id: string };
  }>("/community/figures/:id", async (request, reply) => {
    try {
      const id = request.params.id;
      if (!UUID_RE.test(id)) return reply.code(400).send({ error: "figureId invalide" });
      const exists = await query(`SELECT id FROM figures WHERE id = $1`, [id]);
      if (!exists.rows[0]) return reply.code(404).send({ error: "Not found" });
      return { like_count: await likeCount(id) };
    } catch (e: any) {
      return reply.code(500).send({ error: e.message || "Server error" });
    }
  });

  app.get<{
    Querystring: { installId?: string };
  }>("/likes", async (request, reply) => {
    try {
      const user = await optionalUser(request);
      const installId = user ? null : cleanInstallId(request.query.installId);
      if (!user && !installId) {
        return reply.code(400).send({ error: "installId requis" });
      }
      if (user) await mergeAccountWishlistLikes(user.id);
      return { figure_ids: await likedFigureIds(user?.id ?? null, installId) };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.put<{
    Body: { figureId?: string; liked?: boolean; installId?: string };
  }>("/likes", async (request, reply) => {
    try {
      const figureId = String(request.body?.figureId || "").trim();
      if (!UUID_RE.test(figureId)) {
        return reply.code(400).send({ error: "figureId invalide" });
      }
      const liked = Boolean(request.body?.liked);
      const liker = await resolveLiker(request, request.body?.installId);
      const exists = await query(`SELECT id FROM figures WHERE id = $1`, [figureId]);
      if (!exists.rows[0]) return reply.code(404).send({ error: "Not found" });

      if (liked) {
        if (liker.userId) {
          await query(
            `INSERT INTO figure_likes (figure_id, user_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, figure_id) WHERE user_id IS NOT NULL DO NOTHING`,
            [figureId, liker.userId],
          );
        } else {
          await query(
            `INSERT INTO figure_likes (figure_id, install_id)
             VALUES ($1, $2)
             ON CONFLICT (install_id, figure_id) WHERE install_id IS NOT NULL DO NOTHING`,
            [figureId, liker.installId],
          );
        }
      } else if (liker.userId) {
        await query(`DELETE FROM figure_likes WHERE figure_id = $1 AND user_id = $2`, [
          figureId,
          liker.userId,
        ]);
      } else {
        await query(`DELETE FROM figure_likes WHERE figure_id = $1 AND install_id = $2`, [
          figureId,
          liker.installId,
        ]);
      }

      return {
        liked,
        like_count: await likeCount(figureId),
        figure_ids: await likedFigureIds(liker.userId, liker.installId),
      };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.put<{
    Body: { figureIds?: string[]; installId?: string };
  }>("/likes/from-wishlist", async (request, reply) => {
    try {
      const liker = await resolveLiker(request, request.body?.installId);
      const figureIds = Array.isArray(request.body?.figureIds) ? request.body.figureIds : [];
      if (liker.userId) {
        await mergeAccountWishlistLikes(liker.userId);
        await query(
          `UPDATE user_figures SET wishlist = false, updated_at = now()
           WHERE user_id = $1 AND wishlist = true`,
          [liker.userId],
        );
      }
      await likeFigureIds(liker.userId, liker.installId, figureIds.map(String));
      return { figure_ids: await likedFigureIds(liker.userId, liker.installId) };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });

  app.delete<{
    Querystring: { installId?: string };
    Body: { installId?: string };
  }>("/likes", async (request, reply) => {
    try {
      const user = await optionalUser(request);
      if (user) {
        return reply.code(400).send({ error: "Utilise un compte pour gérer ces likes" });
      }
      const installId = cleanInstallId(request.query.installId || request.body?.installId);
      if (!installId) return reply.code(400).send({ error: "installId requis" });
      await query(`DELETE FROM figure_likes WHERE install_id = $1`, [installId]);
      return { ok: true };
    } catch (e: any) {
      return reply.code(e.statusCode || 400).send({ error: e.message });
    }
  });
}
