import { query } from "./db";

/**
 * A post is visible when:
 * - it is an admin announcement, or
 * - the viewer wrote it, or
 * - the author shares with everyone and the viewer asked for the full feed
 *   (or is already friends with them), or
 * - the author shares with friends only and the viewer is an accepted friend.
 * `$1` is the viewer id, `$2` is 'all' | 'friends'.
 */
export const ACTIVITY_VISIBLE_SQL = `
  (
    p.kind = 'admin'
    OR p.author_id = $1
    OR (
      COALESCE(u.activity_visibility, 'friends') = 'everyone'
      AND (
        $2 = 'all'
        OR EXISTS (
          SELECT 1 FROM friendships fr
          WHERE fr.status = 'accepted'
            AND (
              (fr.requester_id = $1 AND fr.addressee_id = p.author_id)
              OR (fr.requester_id = p.author_id AND fr.addressee_id = $1)
            )
        )
      )
    )
    OR (
      COALESCE(u.activity_visibility, 'friends') <> 'everyone'
      AND EXISTS (
        SELECT 1 FROM friendships fr
        WHERE fr.status = 'accepted'
          AND (
            (fr.requester_id = $1 AND fr.addressee_id = p.author_id)
            OR (fr.requester_id = p.author_id AND fr.addressee_id = $1)
          )
      )
    )
  )
`;

export async function recordCollectionActivity(
  userId: string,
  figureId: string,
  prev: { owned_qty: number; trade_qty: number } | null,
  next: { owned_qty: number; trade_qty: number },
) {
  const prevOwned = prev?.owned_qty ?? 0;
  const prevTrade = prev?.trade_qty ?? 0;
  const kinds: Array<"acquired" | "trade"> = [];
  if (prevOwned <= 0 && next.owned_qty > 0) kinds.push("acquired");
  if (prevTrade <= 0 && next.trade_qty > 0) kinds.push("trade");
  if (!kinds.length) return;

  const fig = await query<{
    name_en: string;
    image_url: string | null;
    series_name: string;
    brand_name: string;
  }>(
    `SELECT f.name_en, f.image_url, s.name_en AS series_name, b.name AS brand_name
     FROM figures f
     JOIN series s ON s.id = f.series_id
     JOIN brands b ON b.id = s.brand_id
     WHERE f.id = $1`,
    [figureId],
  );
  const row = fig.rows[0];
  if (!row) return;

  for (const kind of kinds) {
    await query(
      `INSERT INTO activity_posts
         (author_id, kind, figure_id, brand_name, series_name, figure_name, figure_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, kind, figureId, row.brand_name, row.series_name, row.name_en, row.image_url],
    );
  }
}
