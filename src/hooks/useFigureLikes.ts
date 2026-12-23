import { useCallback, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import { figureIdKey } from "../services/catalogIndex";
import { getOrCreateInstallId } from "../services/installId";
import { localGetEntry, localUpsert } from "../services/localCollection";
import { mergeLocalWishlistIntoLikes } from "../services/wishlistMerge";

export function useFigureLikes() {
  const { token, isGuest } = useAuth();
  const [likedIds, setLikedIds] = useState<Record<string, true>>({});

  const identity = useCallback(async () => {
    if (token && !isGuest) return { token, installId: null as string | null };
    const installId = await getOrCreateInstallId();
    return { token: null as string | null, installId };
  }, [token, isGuest]);

  const load = useCallback(async () => {
    try {
      const id = await identity();
      try {
        await mergeLocalWishlistIntoLikes(id);
      } catch {
        // Keep going with the likes we can already read; merge retries later.
      }
      const res = await api.likes(id);
      const next: Record<string, true> = {};
      for (const figureId of res.figure_ids) next[figureIdKey(figureId)] = true;
      setLikedIds(next);
    } catch {
      // Likes stay on the last known local state if the network fails.
    }
  }, [identity]);

  const setLiked = useCallback(
    async (figureId: string, liked: boolean) => {
      const key = figureIdKey(figureId);
      setLikedIds((current) => {
        const next = { ...current };
        if (liked) next[key] = true;
        else delete next[key];
        return next;
      });
      try {
        const id = await identity();
        if (!liked) {
          const local = await localGetEntry(figureId);
          if (local?.wishlist) {
            await localUpsert({
              figureId,
              owned_qty: local.owned_qty,
              wishlist: false,
              trade_qty: local.trade_qty,
              notes: local.notes,
            });
          }
        }
        const res = await api.setLike({ ...id, figureId, liked });
        const next: Record<string, true> = {};
        for (const likedId of res.figure_ids) next[figureIdKey(likedId)] = true;
        setLikedIds(next);
        return res.like_count;
      } catch (e) {
        await load();
        throw e;
      }
    },
    [identity, load],
  );

  const isLiked = useCallback(
    (figureId: string) => Boolean(likedIds[figureIdKey(figureId)]),
    [likedIds],
  );

  return {
    likedIds,
    isLiked,
    load,
    setLiked,
  };
}
