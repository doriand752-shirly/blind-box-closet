import React, { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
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
import { SplitPane } from "../components/ui/SplitPane";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../i18n/LocaleContext";
import { useLayout } from "../hooks/useLayout";
import { useShowAds } from "../hooks/useShowAds";
import { api, secureMediaUrl } from "../services/api";
import { AD_UNITS } from "../services/adUnits";
import { colors, fonts, radius, space, surface, type } from "../theme";
import type { ActivityComment, ActivityPost, RankedFigure } from "../types/models";

const PREVIEW_RANKS = 3;
const PREVIEW_POSTS = 5;

function personName(
  author: { username: string | null; display_name: string | null },
  fallback: string,
) {
  return author.username || author.display_name || fallback;
}

function RankRow({
  figure,
  index,
  countLabel,
  onPress,
}: {
  figure: RankedFigure;
  index: number;
  countLabel: string;
  onPress: () => void;
}) {
  return (
    <SoftPressable
      style={styles.rankRow}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={figure.name_en}
    >
      <Text style={styles.rankIndex}>{index + 1}</Text>
      <FigureImage
        uri={figure.image_url}
        brandSlug={figure.brand_slug}
        style={styles.rankImage}
      />
      <View style={styles.rankCopy}>
        <Text style={styles.rankName} numberOfLines={1}>
          {figure.name_en}
        </Text>
        <Text style={styles.rankMeta} numberOfLines={1}>
          {figure.brand_name}
        </Text>
      </View>
      <Text style={styles.rankCount}>{countLabel}</Text>
    </SoftPressable>
  );
}

export function NewsScreen() {
  const navigation = useNavigation<any>();
  const { t, locale } = useLocale();
  const { token, isGuest, user, refreshMe } = useAuth();
  const { split } = useLayout();
  const showAds = useShowAds();
  const signedIn = Boolean(token) && !isGuest;
  const [scope, setScope] = useState<"all" | "friends">("all");
  const [posts, setPosts] = useState<ActivityPost[]>([]);
  const [postsVisible, setPostsVisible] = useState(PREVIEW_POSTS);
  const [mostLiked, setMostLiked] = useState<RankedFigure[]>([]);
  const [mostOwned, setMostOwned] = useState<RankedFigure[]>([]);
  const [likedVisible, setLikedVisible] = useState(PREVIEW_RANKS);
  const [ownedVisible, setOwnedVisible] = useState(PREVIEW_RANKS);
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

  const visiblePosts = posts.slice(0, postsVisible);
  const visibleLiked = mostLiked.slice(0, likedVisible);
  const visibleOwned = mostOwned.slice(0, ownedVisible);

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

  const changeScope = (next: "all" | "friends") => {
    setScope(next);
    setPostsVisible(PREVIEW_POSTS);
  };

  const rankings = (
    <View>
      <Text style={styles.sectionTitle}>{t("communityMostLiked")}</Text>
      {loading && !mostLiked.length ? (
        <ActivityIndicator color={colors.progressActive} style={styles.inlineLoader} />
      ) : (
        visibleLiked.map((figure, index) => (
          <RankRow
            key={`liked-${figure.figure_id}`}
            figure={figure}
            index={index}
            countLabel={t("communityLikedCount", { count: figure.like_count || 0 })}
            onPress={() => openFigure(figure)}
          />
        ))
      )}
      {mostLiked.length > likedVisible ? (
        <SoftPressable
          onPress={() => setLikedVisible(mostLiked.length)}
          accessibilityRole="button"
          accessibilityLabel={t("communityShowMore")}
          style={styles.seeMore}
        >
          <Text style={styles.link}>{t("communityShowMore")}</Text>
        </SoftPressable>
      ) : null}

      {signedIn ? (
        <View>
          <Text style={styles.sectionTitle}>{t("communityMostOwned")}</Text>
          {loading && !mostOwned.length ? (
            <ActivityIndicator color={colors.progressActive} style={styles.inlineLoader} />
          ) : (
            visibleOwned.map((figure, index) => (
              <RankRow
                key={`owned-${figure.figure_id}`}
                figure={figure}
                index={index}
                countLabel={t("communityOwnedCount", { count: figure.owned_count || 0 })}
                onPress={() => openFigure(figure)}
              />
            ))
          )}
          {mostOwned.length > ownedVisible ? (
            <SoftPressable
              onPress={() => setOwnedVisible(mostOwned.length)}
              accessibilityRole="button"
              accessibilityLabel={t("communityShowMore")}
              style={styles.seeMore}
            >
              <Text style={styles.link}>{t("communityShowMore")}</Text>
            </SoftPressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const feed = (
      <FlatList
        data={signedIn ? visiblePosts : []}
        keyExtractor={(item) => item.id}
        extraData={{ openId, comments, commentsLoading, commentsError, commentDraft }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />
        }
        ListHeaderComponent={
          <View>
            {split ? null : (
              <View style={styles.header}>
                <Text style={styles.title}>{t("news")}</Text>
              </View>
            )}

            {split ? null : rankings}

            {showAds ? <FeedBanner unitId={AD_UNITS.news} /> : null}

            <Text style={styles.sectionTitle}>{t("communityLatest")}</Text>
            {signedIn ? (
              <View style={styles.filter}>
                <SegmentedControl
                  value={scope}
                  onChange={changeScope}
                  options={[
                    { key: "all", label: t("newsEveryone") },
                    { key: "friends", label: t("newsFriends") },
                  ]}
                />
              </View>
            ) : null}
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
              <ActivityIndicator color={colors.progressActive} style={styles.postsLoader} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          signedIn && !loading ? (
            <EmptyState title={t("newsEmpty")} />
          ) : undefined
        }
        ListFooterComponent={
          signedIn && posts.length > postsVisible ? (
            <SoftPressable
              onPress={() => setPostsVisible((count) => count + PREVIEW_POSTS)}
              accessibilityRole="button"
              accessibilityLabel={t("communitySeeMore")}
              style={styles.seeMore}
            >
              <Text style={styles.link}>{t("communitySeeMore")}</Text>
            </SoftPressable>
          ) : undefined
        }
        renderItem={({ item: post }) => {
          const open = openId === post.id;
          const chip =
            post.kind === "admin"
              ? t("newsAnnouncement")
              : post.kind === "trade"
                ? t("trade")
                : null;
          return (
            <View style={styles.card}>
              <View style={styles.cardMain}>
                <View style={styles.cardCopy}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {personName(post.author, t("newsSomeone"))}
                    </Text>
                    {chip ? (
                      <View style={[styles.chip, post.kind === "trade" && styles.chipTrade]}>
                        <Text style={styles.chipText}>{chip}</Text>
                      </View>
                    ) : null}
                    <Text style={styles.when}>{formatWhen(post.created_at)}</Text>
                  </View>
                  <Text style={styles.body}>{postBody(post)}</Text>
                  <SoftPressable
                    onPress={() => void openComments(post.id)}
                    accessibilityRole="button"
                    accessibilityLabel={t("newsComments")}
                    hitSlop={10}
                  >
                    <Text style={styles.cardLink}>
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
                {post.figure_image_url ? (
                  <View style={styles.thumbCol}>
                    <Image
                      source={{ uri: secureMediaUrl(post.figure_image_url) || undefined }}
                      style={styles.thumb}
                      contentFit="cover"
                      accessibilityLabel={post.figure_name || t("news")}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          );
        }}
      />
  );

  return (
    <Screen>
      {split ? (
        <SplitPane
          primary={
            <ScrollView
              contentContainerStyle={styles.content}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />
              }
            >
              <View style={styles.header}>
                <Text style={styles.title}>{t("news")}</Text>
              </View>
              {rankings}
            </ScrollView>
          }
          secondary={feed}
          primaryFlex={0.42}
          secondaryFlex={0.58}
        />
      ) : (
        feed
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.xl },
  header: { paddingHorizontal: space.lg, paddingTop: space.sm, marginBottom: space.sm },
  title: { ...type.title, color: colors.text },
  sectionTitle: {
    ...type.display,
    color: colors.text,
    paddingHorizontal: space.lg,
    marginTop: space.sm,
    marginBottom: space.xs,
  },
  filter: { paddingHorizontal: space.lg, marginBottom: space.sm },
  composer: { paddingHorizontal: space.lg, marginBottom: space.sm },
  input: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: colors.text,
    fontFamily: fonts.regular,
    minHeight: 40,
  },
  publish: {
    alignSelf: "flex-end",
    marginTop: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  publishText: { color: colors.white, fontFamily: fonts.bold },
  disabled: { opacity: 0.45 },
  errorBox: { paddingHorizontal: space.lg, marginBottom: space.sm },
  error: { color: colors.danger, fontFamily: fonts.semibold },
  link: { color: colors.mintDeep, fontFamily: fonts.bold, marginTop: 2 },
  cardLink: {
    color: colors.mintDeep,
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
    paddingVertical: 2,
  },
  seeMore: { paddingHorizontal: space.lg, marginBottom: space.sm, marginTop: 2 },
  inlineLoader: { marginVertical: space.sm },
  postsLoader: { marginTop: space.md },
  rankRow: {
    marginHorizontal: space.lg,
    marginBottom: 6,
    ...surface.card,
    paddingVertical: 6,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rankIndex: { ...type.caption, color: colors.textMuted, width: 22 },
  rankImage: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.figureTile,
  },
  rankCopy: { flex: 1 },
  rankName: { ...type.bodyStrong, color: colors.text },
  rankMeta: { ...type.micro, color: colors.textMuted },
  rankCount: { ...type.bodyStrong, color: colors.text },
  card: {
    marginHorizontal: space.lg,
    marginBottom: space.xs,
    ...surface.card,
  },
  cardMain: { flexDirection: "row", alignItems: "stretch" },
  cardCopy: {
    flex: 1,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 8,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, color: colors.text },
  when: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.textDim },
  chip: {
    backgroundColor: colors.mintWash,
    borderRadius: radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 0,
  },
  chipTrade: { backgroundColor: colors.tradeSoft },
  chipText: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.text },
  thumbCol: {
    width: 72,
    minHeight: 72,
    alignSelf: "stretch",
    backgroundColor: colors.figureTile,
    overflow: "hidden",
    borderTopRightRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  thumb: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  body: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.text, marginTop: 0 },
  thread: { marginTop: 6, gap: 4 },
  meta: { ...type.micro, color: colors.textMuted },
  comment: {
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  commentName: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: colors.text, marginBottom: 1 },
  commentBody: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.text },
  commentRow: { marginTop: 2 },
  commentInput: { minHeight: 36 },
});
