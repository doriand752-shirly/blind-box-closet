import { useCallback, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import { getOrCreateInstallId } from "../services/installId";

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
      const res = await api.likes(id);
      const next: Record<string, true> = {};
      for (const figureId of res.figure_ids) next[figureId] = true;
      setLikedIds(next);
    } catch {
      // Likes stay on the last known local state if the network fails.
    }
  }, [identity]);

  const setLiked = useCallback(
    async (figureId: string, liked: boolean) => {
      setLikedIds((current) => {
        const next = { ...current };
        if (liked) next[figureId] = true;
        else delete next[figureId];
        return next;
      });
      try {
        const id = await identity();
        const res = await api.setLike({ ...id, figureId, liked });
        const next: Record<string, true> = {};
        for (const likedId of res.figure_ids) next[likedId] = true;
        setLikedIds(next);
        return res.like_count;
      } catch (e) {
        await load();
        throw e;
      }
    },
    [identity, load],
  );

  return {
    likedIds,
    isLiked: (figureId: string) => Boolean(likedIds[figureId]),
    load,
    setLiked,
  };
}
