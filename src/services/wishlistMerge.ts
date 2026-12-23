import { api } from "./api";
import { localClearWishlistFlags, localWishlistFigureIds } from "./localCollection";

/** Turn leftover local wishlist flags into likes, then drop the old flags. */
export async function mergeLocalWishlistIntoLikes(opts: {
  token?: string | null;
  installId?: string | null;
}) {
  const figureIds = await localWishlistFigureIds();
  // Logged-in users always hit the merge route so leftover account wishlists
  // become likes, then the old wishlist flags are cleared.
  if (!figureIds.length && !opts.token) return;
  await api.mergeWishlistLikes({
    token: opts.token,
    installId: opts.token ? null : opts.installId,
    figureIds,
  });
  if (figureIds.length) await localClearWishlistFlags();
}
