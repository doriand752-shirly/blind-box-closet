import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { FeedBanner } from "../components/FeedBanner";
import { FigureImage } from "../components/FigureImage";
import { EmptyState } from "../components/ui/EmptyState";
import { Screen } from "../components/ui/Screen";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../i18n/LocaleContext";
import { useShowAds } from "../hooks/useShowAds";
import { api } from "../services/api";
import { rowsWithAds } from "../services/adSlots";
import { AD_UNITS } from "../services/adUnits";
import { colors, fonts, radius, space, surface, type } from "../theme";
import type { ActivityComment, ActivityPost, RankedFigure } from "../types/models";

type FeedRow =
  | { key: string; kind: "post"; post: ActivityPost }
  | { key: string; kind: "ad" };

const PREVIEW_POSTS = 5;

function buildRows(posts: ActivityPost[], showAds: boolean): FeedRow[] {
  if (!showAds) return posts.map((post) => ({ key: post.id, kind: "post", post }));
  return rowsWithAds(posts, 4, (post) => post.id).map((row) =>
    row.kind === "ad"
      ? { key: row.key, kind: "ad" }
      : { key: row.key, kind: "post", post: row.item },
  );
}

function personName(
  author: { username: string | null; display_name: string | null },
  fallback: string,
) {
  return author.username || author.display_name || fallback;
}

export function NewsScreen() {
  const navigation = useNavigation<any>();
  const { t, locale } = useLocale();
  const { token, isGuest, user, refreshMe } = useAuth();
  const showAds = useShowAds();
  const signedIn = Boolean(token) && !isGuest;
  const [scope, setScope] = useState<"all" | "friends">("all");
  const [posts, setPosts] = useState<ActivityPost[]>([]);
  const [showAllPosts, setShowAllPosts] = useState(false);
  const [mostLiked, setMostLiked] = useState<RankedFigure[]>([]);
  const [mostOwned, setMostOwned] = useState<RankedFigure[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [comments, setComments] = useState<ActivityComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const commentsReq = useRef(0);

  const load = useCallback(
    async (soft = false) => {
      if (soft) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const rankings = await api.communityRankings();
        setMostLiked(rankings.most_liked);
        setMostOwned(rankings.most_owned);
        if (!token || isGuest) {
          setPosts([]);
          return;
        }
        const res = await api.activity(token, scope);
        setPosts(res.posts);
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : t("connectionError");
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, isGuest, scope, t],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
      if (token && !isGuest) void refreshMe().catch(() => undefined);
    }, [load, token, isGuest, refreshMe]),
  );

  const visiblePosts = showAllPosts ? posts : posts.slice(0, PREVIEW_POSTS);
  const rows = useMemo(
    () => (signedIn ? buildRows(visiblePosts, showAds) : []),
    [signedIn, visiblePosts, showAds],
  );

  const openFigure = (figure: RankedFigure) => {
    navigation.navigate("CollectionsTab", {
      screen: "BrandCollection",
      params: {
        brandSlug: figure.brand_slug,
        focusSeriesId: figure.series_id,
        initialQuery: figure.name_en,
      },
    });
  };

  const publish = async () => {
    if (!token || publishing || draft.trim().length < 2) return;
    setPublishing(true);
    try {
      await api.publishAnnouncement(token, draft.trim());
      setDraft("");
      await load(true);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("connectionError");
      Alert.alert(t("error"), message);
    } finally {
      setPublishing(false);
    }
  };

  const openComments = async (id: string) => {
    if (!token) return;
    if (openId === id) {
      setOpenId(null);
      return;
    }
    const req = ++commentsReq.current;
    setOpenId(id);
    setCommentDraft("");
    setComments([]);
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const res = await api.activityComments(token, id);
      if (commentsReq.current !== req) return;
      setComments(res.comments);
    } catch (e: unknown) {
      if (commentsReq.current !== req) return;
      const message = e instanceof Error ? e.message : t("connectionError");
      setCommentsError(message);
    } finally {
      if (commentsReq.current === req) setCommentsLoading(false);
    }
  };

  const sendComment = async (postId: string) => {
    if (!token || commentBusy || !commentDraft.trim()) return;
    setCommentBusy(true);
    try {
      const res = await api.addComment(token, postId, commentDraft.trim());
      setComments((list) => [...list, res.comment]);
      setCommentDraft("");
      setPosts((list) =>
        list.map((post) =>
          post.id === postId ? { ...post, comment_count: post.comment_count + 1 } : post,
        ),
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t("connectionError");
      Alert.alert(t("error"), message);
    } finally {
      setCommentBusy(false);
    }
  };

  const formatWhen = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(locale || "fr", { day: "numeric", month: "short" });
  };

  const postBody = (post: ActivityPost) => {
    const name = personName(post.author, t("newsSomeone"));
    if (post.kind === "acquired") {
      return t("newsAcquired", {
        name,
        brand: post.brand_name || "",
        series: post.series_name || "",
        figure: post.figure_name || "",
      });
    }
    if (post.kind === "trade") {
      return t("newsTrade", {
        name,
        series: post.series_name || "",
        figure: post.figure_name || "",
      });
    }
    return post.body || "";
  };

  const podium = mostLiked.slice(0, 3);

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.title}>{t("news")}</Text>
              <Text style={styles.subtitle}>{t("newsSubtitle")}</Text>
            </View>

            <Text style={styles.sectionTitle}>{t("communityMostLiked")}</Text>
            {loading && !podium.length ? (
              <ActivityIndicator color={colors.progressActive} style={{ marginVertical: 16 }} />
            ) : podium.length ? (
              <View style={styles.podium}>
                {podium.map((figure, index) => (
                  <SoftPressable
                    key={figure.figure_id}
                    style={styles.podiumItem}
                    onPress={() => openFigure(figure)}
                    accessibilityRole="button"
                    accessibilityLabel={figure.name_en}
                  >
                    <Text style={styles.podiumRank}>{index + 1}</Text>
                    <FigureImage
                      uri={figure.image_url}
                      brandSlug={figure.brand_slug}
                      style={styles.podiumImage}
                    />
                    <Text style={styles.podiumCount}>
                      {t("communityLikedCount", { count: figure.like_count || 0 })}
                    </Text>
                    <Text style={styles.podiumName} numberOfLines={2}>
                      {figure.name_en}
                    </Text>
                  </SoftPressable>
                ))}
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>{t("communityLatest")}</Text>
            {signedIn ? (
              <View style={styles.filter}>
                <SegmentedControl
                  value={scope}
                  onChange={setScope}
                  options={[
                    { key: "all", label: t("newsEveryone") },
                    { key: "friends", label: t("newsFriends") },
                  ]}
                />
              </View>
            ) : (
              <View style={styles.guestNews}>
                <Text style={styles.guestNewsText}>{t("newsLogin")}</Text>
              </View>
            )}
            {signedIn && user?.is_admin ? (
              <View style={styles.composer}>
                <TextInput
                  style={styles.input}
                  placeholder={t("newsAdminPlaceholder")}
                  placeholderTextColor={colors.textDim}
                  value={draft}
                  onChangeText={setDraft}
                  multiline
                  accessibilityLabel={t("newsAdminPlaceholder")}
                />
                <SoftPressable
                  style={[styles.publish, (publishing || draft.trim().length < 2) && styles.disabled]}
                  onPress={() => void publish()}
                  disabled={publishing || draft.trim().length < 2}
                  accessibilityRole="button"
                  accessibilityLabel={t("newsPublish")}
                >
                  <Text style={styles.publishText}>{t("newsPublish")}</Text>
                </SoftPressable>
              </View>
            ) : null}
            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.error}>{error}</Text>
                <SoftPressable
                  onPress={() => void load()}
                  accessibilityRole="button"
                  accessibilityLabel={t("newsRetry")}
                >
                  <Text style={styles.link}>{t("newsRetry")}</Text>
                </SoftPressable>
              </View>
            ) : null}
            {signedIn && loading && !posts.length ? (
              <ActivityIndicator color={colors.progressActive} style={{ marginTop: 24 }} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          signedIn && !loading ? (
            <EmptyState title={t("newsEmpty")} subtitle={t("newsEmptyBody")} />
          ) : undefined
        }
        ListFooterComponent={
          <View>
            {signedIn && !showAllPosts && posts.length > PREVIEW_POSTS ? (
              <SoftPressable
                onPress={() => setShowAllPosts(true)}
                accessibilityRole="button"
                accessibilityLabel={t("communitySeeMore")}
                style={styles.seeMore}
              >
                <Text style={styles.link}>{t("communitySeeMore")}</Text>
              </SoftPressable>
            ) : null}

            <Text style={styles.sectionTitle}>{t("communityFigures")}</Text>
            <Text style={styles.listTitle}>{t("communityLikedList")}</Text>
            {mostLiked.map((figure, index) => (
              <SoftPressable
                key={`liked-${figure.figure_id}`}
                style={styles.rankRow}
                onPress={() => openFigure(figure)}
                accessibilityRole="button"
                accessibilityLabel={figure.name_en}
              >
                <Text style={styles.rankIndex}>{index + 1}</Text>
                <FigureImage
                  uri={figure.image_url}
                  brandSlug={figure.brand_slug}
                  style={styles.rankImage}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rankName} numberOfLines={1}>
                    {figure.name_en}
                  </Text>
                  <Text style={styles.rankMeta} numberOfLines={1}>
                    {figure.brand_name}
                  </Text>
                </View>
                <Text style={styles.rankCount}>
                  {t("communityLikedCount", { count: figure.like_count || 0 })}
                </Text>
              </SoftPressable>
            ))}

            <Text style={styles.listTitle}>{t("communityMostOwned")}</Text>
            {mostOwned.map((figure, index) => (
              <SoftPressable
                key={`owned-${figure.figure_id}`}
                style={styles.rankRow}
                onPress={() => openFigure(figure)}
                accessibilityRole="button"
                accessibilityLabel={figure.name_en}
              >
                <Text style={styles.rankIndex}>{index + 1}</Text>
                <FigureImage
                  uri={figure.image_url}
                  brandSlug={figure.brand_slug}
                  style={styles.rankImage}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rankName} numberOfLines={1}>
                    {figure.name_en}
                  </Text>
                  <Text style={styles.rankMeta} numberOfLines={1}>
                    {figure.brand_name}
                  </Text>
                </View>
                <Text style={styles.rankCount}>
                  {t("communityOwnedCount", { count: figure.owned_count || 0 })}
                </Text>
              </SoftPressable>
            ))}
          </View>
        }
        renderItem={({ item }) => {
          if (item.kind === "ad") return <FeedBanner unitId={AD_UNITS.news} />;
          const post = item.post;
          const open = openId === post.id;
          const chip =
            post.kind === "admin"
              ? t("newsAnnouncement")
              : post.kind === "trade"
                ? t("trade")
                : null;
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>{personName(post.author, t("newsSomeone"))}</Text>
                    {chip ? (
                      <View style={[styles.chip, post.kind === "trade" && styles.chipTrade]}>
                        <Text style={styles.chipText}>{chip}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.when}>{formatWhen(post.created_at)}</Text>
                </View>
                {post.figure_image_url ? (
                  <Image
                    source={{ uri: post.figure_image_url }}
                    style={styles.thumb}
                    contentFit="contain"
                    accessibilityLabel={post.figure_name || t("news")}
                  />
                ) : null}
              </View>
              <Text style={styles.body}>{postBody(post)}</Text>
              <SoftPressable
                onPress={() => void openComments(post.id)}
                accessibilityRole="button"
                accessibilityLabel={t("newsComments")}
                hitSlop={6}
              >
                <Text style={styles.link}>
                  {t("newsComments")} ({post.comment_count})
                </Text>
              </SoftPressable>
              {open ? (
                <View style={styles.thread}>
                  {commentsLoading ? (
                    <ActivityIndicator color={colors.progressActive} />
                  ) : commentsError ? (
                    <Text style={styles.error}>{commentsError}</Text>
                  ) : comments.length === 0 ? (
                    <Text style={styles.meta}>{t("newsNoComments")}</Text>
                  ) : (
                    comments.map((comment) => (
                      <View key={comment.id} style={styles.comment}>
                        <Text style={styles.commentName}>
                          {personName(comment.author, t("newsSomeone"))}
                        </Text>
                        <Text style={styles.commentBody}>{comment.body}</Text>
                      </View>
                    ))
                  )}
                  <View style={styles.commentRow}>
                    <TextInput
                      style={[styles.input, styles.commentInput]}
                      placeholder={t("newsCommentPlaceholder")}
                      placeholderTextColor={colors.textDim}
                      value={commentDraft}
                      onChangeText={setCommentDraft}
                      accessibilityLabel={t("newsCommentPlaceholder")}
                    />
                    <SoftPressable
                      style={[styles.publish, (!commentDraft.trim() || commentBusy) && styles.disabled]}
                      onPress={() => void sendComment(post.id)}
                      disabled={!commentDraft.trim() || commentBusy}
                      accessibilityRole="button"
                      accessibilityLabel={t("newsSend")}
                    >
                      <Text style={styles.publishText}>{t("newsSend")}</Text>
                    </SoftPressable>
                  </View>
                </View>
              ) : null}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl },
  header: { paddingHorizontal: space.xl, paddingTop: space.md, marginBottom: space.md },
  title: { ...type.title, color: colors.text },
  subtitle: { ...type.caption, color: colors.textMuted, marginTop: 4 },
  sectionTitle: {
    ...type.display,
    color: colors.text,
    paddingHorizontal: space.xl,
    marginTop: space.md,
    marginBottom: space.sm,
  },
  listTitle: {
    ...type.bodyStrong,
    color: colors.text,
    paddingHorizontal: space.xl,
    marginTop: space.sm,
    marginBottom: space.sm,
  },
  podium: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: space.xl,
    marginBottom: space.md,
  },
  podiumItem: {
    flex: 1,
    maxWidth: "32%",
    ...surface.card,
    padding: 10,
    alignItems: "center",
  },
  podiumRank: { ...type.caption, color: colors.textMuted, marginBottom: 6 },
  podiumImage: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
    backgroundColor: colors.figureTile,
  },
  podiumCount: { ...type.bodyStrong, color: colors.text, marginTop: 8 },
  podiumName: { ...type.micro, color: colors.textMuted, textAlign: "center", marginTop: 2 },
  filter: { paddingHorizontal: space.xl, marginBottom: space.md },
  guestNews: { paddingHorizontal: space.xl, marginBottom: space.md },
  guestNewsText: { ...type.body, color: colors.textMuted },
  composer: { paddingHorizontal: space.xl, marginBottom: space.md },
  input: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontFamily: fonts.regular,
    minHeight: 44,
  },
  publish: {
    alignSelf: "flex-end",
    marginTop: 8,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  publishText: { color: colors.white, fontFamily: fonts.bold },
  disabled: { opacity: 0.45 },
  errorBox: { paddingHorizontal: space.xl, marginBottom: space.md },
  error: { color: colors.danger, fontFamily: fonts.semibold },
  link: { color: colors.mintDeep, fontFamily: fonts.bold, marginTop: 8 },
  seeMore: { paddingHorizontal: space.xl, marginBottom: space.md },
  rankRow: {
    marginHorizontal: space.xl,
    marginBottom: space.sm,
    ...surface.card,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rankIndex: { ...type.bodyStrong, color: colors.textMuted, width: 28 },
  rankImage: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.figureTile,
  },
  rankName: { ...type.bodyStrong, color: colors.text },
  rankMeta: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  rankCount: { ...type.bodyStrong, color: colors.text },
  card: {
    marginHorizontal: space.xl,
    marginBottom: space.md,
    ...surface.card,
    padding: 14,
  },
  cardTop: { flexDirection: "row", gap: 12, alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { ...type.bodyStrong, color: colors.text },
  when: { ...type.caption, color: colors.textDim, marginTop: 2 },
  chip: {
    backgroundColor: colors.mintWash,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chipTrade: { backgroundColor: colors.tradeSoft },
  chipText: { ...type.caption, color: colors.text },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: colors.figureTile,
  },
  body: { ...type.body, color: colors.text, marginTop: 10 },
  thread: { marginTop: 12, gap: 8 },
  meta: { ...type.caption, color: colors.textMuted },
  comment: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 10,
  },
  commentName: { fontFamily: fonts.bold, color: colors.text, marginBottom: 2 },
  commentBody: { ...type.body, color: colors.text },
  commentRow: { marginTop: 4 },
  commentInput: { minHeight: 42 },
});
