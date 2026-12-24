import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdminSignupChart } from "../components/admin/AdminSignupChart";
import { BackButton } from "../components/ui/BackButton";
import { CenteredColumn } from "../components/ui/CenteredColumn";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { SoftPressable } from "../components/ui/SoftPressable";
import { useAuth } from "../context/AuthContext";
import { useLayout } from "../hooks/useLayout";
import { useLocale } from "../i18n/LocaleContext";
import { api, secureMediaUrl } from "../services/api";
import { colors, fonts, radius, space, type } from "../theme";
import type { AdminAccount, AdminStats, Brand, BugReport, Figure, Series } from "../types/models";

function PowerRow({
  account,
  name,
  busy,
  grantLabel,
  revokeLabel,
  onPress,
}: {
  account: AdminAccount;
  name: string;
  busy: boolean;
  grantLabel: string;
  revokeLabel: string;
  onPress: () => void;
}) {
  const label = account.is_power_user ? revokeLabel : grantLabel;
  return (
    <View style={styles.reportCard}>
      <Text style={styles.seriesName}>{name}</Text>
      {account.email && account.email !== name ? (
        <Text style={styles.meta}>{account.email}</Text>
      ) : null}
      <SoftPressable
        style={[styles.smallBtn, busy && styles.disabled]}
        onPress={onPress}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Text style={styles.smallBtnText}>{label}</Text>
      </SoftPressable>
    </View>
  );
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function AdminScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { figureColumns } = useLayout();
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const [section, setSection] = useState<"catalog" | "reports" | "stats" | "power">("stats");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [reports, setReports] = useState<BugReport[]>([]);
  const [powerUsers, setPowerUsers] = useState<AdminAccount[]>([]);
  const [powerQuery, setPowerQuery] = useState("");
  const [powerHits, setPowerHits] = useState<AdminAccount[] | null>(null);
  const [powerBusy, setPowerBusy] = useState<string | null>(null);
  const [panelLoading, setPanelLoading] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brandSlug, setBrandSlug] = useState("smiski");
  const [series, setSeries] = useState<Series[]>([]);
  const [figures, setFigures] = useState<Figure[]>([]);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);
  const [selectedFigure, setSelectedFigure] = useState<Figure | null>(null);
  const [editName, setEditName] = useState("");
  const [media, setMedia] = useState<{ name: string; url: string }[]>([]);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaQuery, setMediaQuery] = useState("");
  const [newSeriesName, setNewSeriesName] = useState("");
  const [newFigureName, setNewFigureName] = useState("");
  const [pickTarget, setPickTarget] = useState<"figure" | "series">("figure");
  const [seriesName, setSeriesName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const brand = useMemo(
    () => brands.find((b) => b.slug === brandSlug) || brands[0],
    [brands, brandSlug],
  );

  const load = useCallback(async () => {
    if (!token) return;
    const b = await api.brands();
    setBrands(b.brands.filter((x) => (x.status || "live") === "live"));
    const slug = brandSlug || b.brands[0]?.slug || "smiski";
    setBrandSlug(slug);
    const checklist = await api.brandChecklist(slug, "all");
    setSeries(checklist.series);
    setFigures(checklist.figures);
    if (!selectedSeriesId && checklist.series[0]) {
      setSelectedSeriesId(checklist.series[0].id);
    }
  }, [token, brandSlug, selectedSeriesId]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.is_admin) return;
      load().catch((e) => setMessage(e.message));
    }, [load, user?.is_admin]),
  );

  const loadPanel = useCallback(
    async (which: "reports" | "stats" | "power") => {
      if (!token || !user?.is_admin) return;
      setPanelLoading(true);
      setPanelError(null);
      try {
        if (which === "stats") {
          setStats(await api.adminStats(token));
        } else if (which === "power") {
          const res = await api.adminUsers(token, { power: true });
          setPowerUsers(res.users);
        } else {
          const res = await api.adminBugReports(token);
          setReports(res.reports);
        }
      } catch (e: unknown) {
        setPanelError(e instanceof Error ? e.message : t("error"));
      } finally {
        setPanelLoading(false);
      }
    },
    [token, user?.is_admin, t],
  );

  useFocusEffect(
    useCallback(() => {
      if (!user?.is_admin || section === "catalog") return;
      void loadPanel(section);
    }, [loadPanel, section, user?.is_admin]),
  );

  useEffect(() => {
    if (!user?.is_admin && navigation.canGoBack()) navigation.goBack();
  }, [navigation, user?.is_admin]);

  const seriesFigures = useMemo(
    () => figures.filter((f) => f.series_id === selectedSeriesId),
    [figures, selectedSeriesId],
  );

  if (!user?.is_admin) {
    return <View style={styles.root} />;
  }

  const setReportStatus = async (id: string, status: "new" | "read" | "resolved") => {
    if (!token) return;
    try {
      const res = await api.updateBugReport(token, id, status);
      setReports((list) => list.map((report) => (report.id === id ? res.report : report)));
    } catch (e: unknown) {
      Alert.alert(t("error"), e instanceof Error ? e.message : t("error"));
    }
  };

  const statusLabel = (status: string) => {
    if (status === "read") return t("adminBugRead");
    if (status === "resolved") return t("adminBugResolved");
    return t("adminBugNew");
  };

  const nextStatus = (status: string): "new" | "read" | "resolved" =>
    status === "new" ? "read" : status === "read" ? "resolved" : "new";

  const nextLabel = (status: string) =>
    status === "new" ? t("adminMarkRead") : status === "read" ? t("adminMarkResolved") : t("adminReopen");

  const accountName = (account: AdminAccount) =>
    account.username || account.display_name || account.email || account.id.slice(0, 8);

  const searchAccounts = async () => {
    if (!token) return;
    const q = powerQuery.trim();
    if (q.length < 2) {
      setPowerHits(null);
      return;
    }
    setPanelError(null);
    try {
      const res = await api.adminUsers(token, { q });
      setPowerHits(res.users);
    } catch (e: unknown) {
      Alert.alert(t("error"), e instanceof Error ? e.message : t("error"));
    }
  };

  const togglePower = async (account: AdminAccount) => {
    if (!token || powerBusy) return;
    setPowerBusy(account.id);
    try {
      const res = await api.adminSetPowerUser(token, account.id, !account.is_power_user);
      const next = res.user;
      setPowerUsers((list) => {
        const without = list.filter((item) => item.id !== next.id);
        return next.is_power_user ? [next, ...without] : without;
      });
      setPowerHits((list) => list?.map((item) => (item.id === next.id ? next : item)) ?? list);
    } catch (e: unknown) {
      Alert.alert(t("error"), e instanceof Error ? e.message : t("error"));
    } finally {
      setPowerBusy(null);
    }
  };

  const run = async (fn: () => Promise<void>) => {
    if (!token) return;
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      await load();
      setMessage("OK");
    } catch (e: any) {
      setMessage(e.message || t("error"));
    } finally {
      setBusy(false);
    }
  };

  const openMediaPicker = async (figure: Figure | null) => {
    if (!token) return;
    if (figure) {
      setPickTarget("figure");
      setSelectedFigure(figure);
      setEditName(figure.name_en);
    } else {
      setPickTarget("series");
    }
    setBusy(true);
    try {
      const res = await api.adminMedia(token, { kind: "figures", q: mediaQuery });
      let list = res.media;
      if (!figure) {
        const covers = await api.adminMedia(token, { kind: "series", q: mediaQuery });
        list = [...covers.media, ...list];
      }
      setMedia(list);
      setMediaOpen(true);
    } catch (e: any) {
      Alert.alert(t("adminServerMedia"), e.message || t("adminMediaError"));
    } finally {
      setBusy(false);
    }
  };

  const applyImage = async (url: string) => {
    if (!token) return;
    if (pickTarget === "series") {
      if (!selectedSeriesId) return;
      await run(async () => {
        await api.updateSeries(token, selectedSeriesId, { cover_image_url: url });
        setMediaOpen(false);
      });
      return;
    }
    if (!selectedFigure) return;
    await run(async () => {
      await api.updateFigure(token, selectedFigure.id, { image_url: url });
      setMediaOpen(false);
    });
  };

  const saveSeriesName = async () => {
    if (!token || !selectedSeriesId || !seriesName.trim()) return;
    await run(async () => {
      await api.updateSeries(token, selectedSeriesId, { name_en: seriesName.trim() });
    });
  };

  const saveFigureName = async () => {
    if (!token || !selectedFigure || !editName.trim()) return;
    await run(async () => {
      await api.updateFigure(token, selectedFigure.id, { name_en: editName.trim() });
    });
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 12,
          paddingLeft: Math.max(insets.left, space.xl),
          paddingRight: Math.max(insets.right, space.xl),
        },
      ]}
    >
      <CenteredColumn fill={false}>
      <View style={styles.topRow}>
        <BackButton onPress={() => navigation.goBack()} label={t("back")} />
        <Text style={styles.title}>{t("adminUi")}</Text>
      </View>
      <Text style={styles.meta}>{t("adminSubtitle")}</Text>
      <View style={{ marginTop: space.lg }}>
        <SegmentedControl
          value={section}
          onChange={(next) => {
            setSection(next);
            if (next !== "catalog") void loadPanel(next);
          }}
          options={[
            { key: "stats", label: t("adminStats") },
            { key: "reports", label: t("adminReports") },
            { key: "power", label: t("adminPower") },
            { key: "catalog", label: t("adminCatalog") },
          ]}
        />
      </View>
      {message && section === "catalog" ? <Text style={styles.msg}>{message}</Text> : null}
      {busy && section === "catalog" ? (
        <ActivityIndicator color={colors.mintDeep} style={{ marginVertical: 8 }} />
      ) : null}

      {section === "stats" ? (
        <View>
          {panelLoading ? <ActivityIndicator color={colors.mintDeep} style={{ marginTop: 24 }} /> : null}
          {panelError ? (
            <View>
              <Text style={styles.error}>{panelError}</Text>
              <SoftPressable
                onPress={() => void loadPanel("stats")}
                accessibilityRole="button"
                accessibilityLabel={t("newsRetry")}
              >
                <Text style={styles.link}>{t("newsRetry")}</Text>
              </SoftPressable>
            </View>
          ) : null}
          {stats ? (
            <>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{stats.accounts}</Text>
                <Text style={styles.statLabel}>{t("adminAccounts")}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{stats.installs_detected}</Text>
                <Text style={styles.statLabel}>{t("adminInstalls")}</Text>
                <Text style={styles.meta}>{t("adminInstallsHint")}</Text>
              </View>
              {stats.accounts_by_day?.length ? (
                <AdminSignupChart
                  days={stats.accounts_by_day}
                  locale={locale || "fr"}
                  title={t("adminSignups7d")}
                />
              ) : null}
              {stats.admob ? (
                <>
                  <View style={styles.statCard}>
                    <Text style={styles.statValue}>
                      {stats.admob.total.toLocaleString(locale || "fr", {
                        style: "currency",
                        currency: stats.admob.currency || "EUR",
                      })}
                    </Text>
                    <Text style={styles.statLabel}>{t("adminAdmobTotal")}</Text>
                    <Text style={styles.meta}>{t("adminAdmobHint")}</Text>
                  </View>
                  <AdminSignupChart
                    days={stats.admob.days.map((item) => ({ day: item.day, count: item.amount }))}
                    locale={locale || "fr"}
                    title={t("adminAdmob7d")}
                    formatValue={(value) =>
                      value.toLocaleString(locale || "fr", {
                        style: "currency",
                        currency: stats.admob?.currency || "EUR",
                        maximumFractionDigits: 2,
                      })
                    }
                  />
                </>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}

      {section === "reports" ? (
        <View>
          {panelLoading ? <ActivityIndicator color={colors.mintDeep} style={{ marginTop: 24 }} /> : null}
          {panelError ? (
            <View>
              <Text style={styles.error}>{panelError}</Text>
              <SoftPressable
                onPress={() => void loadPanel("reports")}
                accessibilityRole="button"
                accessibilityLabel={t("newsRetry")}
              >
                <Text style={styles.link}>{t("newsRetry")}</Text>
              </SoftPressable>
            </View>
          ) : null}
          {!panelLoading && !panelError && reports.length === 0 ? (
            <Text style={styles.meta}>{t("adminNoReports")}</Text>
          ) : null}
          {reports.map((report) => {
            const who =
              report.user?.username || report.user?.display_name || report.user?.email || "";
            const when = new Date(report.created_at);
            const whenLabel = Number.isNaN(when.getTime())
              ? ""
              : when.toLocaleDateString(locale || "fr", { day: "numeric", month: "short" });
            return (
              <View key={report.id} style={styles.reportCard}>
                <View style={styles.nameRow}>
                  <Text style={styles.seriesName}>{statusLabel(report.status)}</Text>
                  <Text style={styles.meta}>{whenLabel}</Text>
                </View>
                {who ? <Text style={styles.meta}>{who}</Text> : null}
                {report.screen ? <Text style={styles.meta}>{report.screen}</Text> : null}
                <Text style={styles.reportBody}>{report.description}</Text>
                <SoftPressable
                  style={styles.smallBtn}
                  onPress={() => void setReportStatus(report.id, nextStatus(report.status))}
                  accessibilityRole="button"
                  accessibilityLabel={nextLabel(report.status)}
                >
                  <Text style={styles.smallBtnText}>{nextLabel(report.status)}</Text>
                </SoftPressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {section === "power" ? (
        <View>
          <Text style={styles.meta}>{t("adminPowerHint")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("adminPowerSearch")}
            placeholderTextColor={colors.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            value={powerQuery}
            onChangeText={setPowerQuery}
            onSubmitEditing={() => void searchAccounts()}
            accessibilityLabel={t("adminPowerSearch")}
          />
          <SoftPressable
            style={styles.btn}
            onPress={() => void searchAccounts()}
            accessibilityRole="button"
            accessibilityLabel={t("adminPowerFind")}
          >
            <Text style={styles.btnText}>{t("adminPowerFind")}</Text>
          </SoftPressable>
          {panelLoading ? <ActivityIndicator color={colors.mintDeep} style={{ marginTop: 24 }} /> : null}
          {panelError ? <Text style={styles.error}>{panelError}</Text> : null}
          {powerHits ? (
            <>
              <Text style={styles.section}>{t("adminPowerResults")}</Text>
              {powerHits.length === 0 ? <Text style={styles.meta}>{t("adminPowerNoMatch")}</Text> : null}
              {powerHits.map((account) => (
                <PowerRow
                  key={account.id}
                  account={account}
                  name={accountName(account)}
                  busy={powerBusy === account.id}
                  grantLabel={t("adminPowerGrant")}
                  revokeLabel={t("adminPowerRevoke")}
                  onPress={() => void togglePower(account)}
                />
              ))}
            </>
          ) : null}
          <Text style={styles.section}>{t("adminPowerList")}</Text>
          {!panelLoading && powerUsers.length === 0 ? (
            <Text style={styles.meta}>{t("adminPowerEmpty")}</Text>
          ) : null}
          {powerUsers.map((account) => (
            <PowerRow
              key={account.id}
              account={account}
              name={accountName(account)}
              busy={powerBusy === account.id}
              grantLabel={t("adminPowerGrant")}
              revokeLabel={t("adminPowerRevoke")}
              onPress={() => void togglePower(account)}
            />
          ))}
        </View>
      ) : null}

      {section === "catalog" ? (
      <>
      <Text style={styles.section}>{t("adminBrand")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {brands.map((b) => (
          <SoftPressable
            key={b.id}
            style={[styles.chip, brandSlug === b.slug && styles.chipOn]}
            onPress={() => {
              setBrandSlug(b.slug);
              setSelectedSeriesId(null);
            }}
          >
            <Text style={styles.chipText}>{b.name}</Text>
          </SoftPressable>
        ))}
      </ScrollView>

      <Text style={styles.section}>{t("adminNewSeries")}</Text>
      <TextInput
        style={styles.input}
        placeholder={t("adminSeriesName")}
        placeholderTextColor={colors.textDim}
        value={newSeriesName}
        onChangeText={setNewSeriesName}
      />
      <SoftPressable
        style={styles.btn}
        onPress={() =>
          run(async () => {
            if (!brand || !newSeriesName.trim()) throw new Error(t("adminNameRequired"));
            await api.createSeries(token!, {
              brand_id: brand.id,
              slug: slugify(newSeriesName),
              name_en: newSeriesName.trim(),
              product_form: "blind_box_mini",
              sort_order: series.length + 1,
            });
            setNewSeriesName("");
          })
        }
      >
        <Text style={styles.btnText}>{t("adminCreateSeries")}</Text>
      </SoftPressable>

      <Text style={styles.section}>{t("adminSeries")}</Text>
      {series.map((s) => (
        <SoftPressable
          key={s.id}
          style={[styles.seriesRow, selectedSeriesId === s.id && styles.seriesOn]}
          onPress={() => {
            setSelectedSeriesId(s.id);
            setSeriesName(s.name_en);
          }}
        >
          <Text style={styles.seriesName}>{s.name_en}</Text>
          <Text style={styles.meta}>{s.product_form}</Text>
        </SoftPressable>
      ))}

      {selectedSeriesId ? (
        <>
          <View style={styles.editBox}>
            <TextInput
              style={styles.input}
              value={seriesName}
              onChangeText={setSeriesName}
              placeholder={t("adminSeriesName")}
              placeholderTextColor={colors.textDim}
            />
            <SoftPressable style={styles.btn} onPress={saveSeriesName}>
              <Text style={styles.btnText}>{t("adminSaveText")}</Text>
            </SoftPressable>
            <Pressable onPress={() => openMediaPicker(null)}>
              <Text style={styles.link}>{t("adminSeriesCover")}</Text>
            </Pressable>
          </View>

          <Text style={styles.section}>{t("adminFigures")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("adminNewFigure")}
            placeholderTextColor={colors.textDim}
            value={newFigureName}
            onChangeText={setNewFigureName}
          />
          <SoftPressable
            style={styles.btn}
            onPress={() =>
              run(async () => {
                if (!newFigureName.trim()) throw new Error(t("adminNameRequired"));
                await api.createFigure(token!, {
                  series_id: selectedSeriesId,
                  name_en: newFigureName.trim(),
                  sort_order: seriesFigures.length + 1,
                });
                setNewFigureName("");
              })
            }
          >
            <Text style={styles.btnText}>{t("adminAddFigure")}</Text>
          </SoftPressable>

          {seriesFigures.map((f) => (
            <View key={f.id} style={styles.figRow}>
              <Image source={{ uri: secureMediaUrl(f.image_url) || undefined }} style={styles.thumb} contentFit="contain" />
              <View style={{ flex: 1 }}>
                <Text style={styles.seriesName}>{f.name_en}</Text>
                <View style={styles.rowActions}>
                  <Pressable onPress={() => openMediaPicker(f)}>
                    <Text style={styles.link}>{t("adminServerImage")}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setSelectedFigure(f);
                      setEditName(f.name_en);
                    }}
                  >
                    <Text style={styles.link}>{t("adminRename")}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))}

          {selectedFigure ? (
            <View style={styles.editBox}>
              <Text style={styles.section}>{t("adminEdit", { name: selectedFigure.name_en })}</Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholderTextColor={colors.textDim}
              />
              <SoftPressable style={styles.btn} onPress={saveFigureName}>
                <Text style={styles.btnText}>{t("adminSaveText")}</Text>
              </SoftPressable>
            </View>
          ) : null}
        </>
      ) : null}
      </>
      ) : null}

      <Modal visible={mediaOpen} animationType="slide" onRequestClose={() => setMediaOpen(false)}>
        <View style={styles.modal}>
          <Text style={styles.title}>{t("adminServerMedia")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("adminFilter")}
            placeholderTextColor={colors.textDim}
            value={mediaQuery}
            onChangeText={setMediaQuery}
            onSubmitEditing={() =>
              openMediaPicker(pickTarget === "figure" ? selectedFigure : null)
            }
          />
          <FlatList
            data={media.filter((m) =>
              !mediaQuery.trim()
                ? true
                : m.name.toLowerCase().includes(mediaQuery.trim().toLowerCase()),
            )}
            keyExtractor={(item) => item.url}
            numColumns={figureColumns}
            contentContainerStyle={{ paddingBottom: 40 }}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.mediaCell, { width: `${100 / figureColumns}%` }]}
                onPress={() => applyImage(item.url)}
              >
                <Image source={{ uri: secureMediaUrl(item.url) || undefined }} style={styles.mediaImg} contentFit="contain" />
              </Pressable>
            )}
          />
          <SoftPressable style={styles.btn} onPress={() => setMediaOpen(false)}>
            <Text style={styles.btnText}>{t("adminClose")}</Text>
          </SoftPressable>
        </View>
      </Modal>
      </CenteredColumn>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.xl, paddingBottom: space.xxl },
  topRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { ...type.title, color: colors.text, flex: 1 },
  error: { color: colors.danger, fontFamily: fonts.semibold, marginTop: 12 },
  statCard: {
    marginTop: space.lg,
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  statValue: { fontFamily: fonts.bold, fontSize: 28, color: colors.text },
  statLabel: { ...type.bodyStrong, color: colors.text, marginTop: 4 },
  reportCard: {
    marginTop: space.md,
    backgroundColor: colors.bgCard,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  nameRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  reportBody: { ...type.body, color: colors.text, marginTop: 8 },
  smallBtn: {
    alignSelf: "flex-start",
    marginTop: 10,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallBtnText: { fontFamily: fonts.bold, color: colors.text },
  disabled: { opacity: 0.5 },
  meta: { ...type.caption, color: colors.textMuted, marginTop: 4 },
  msg: { color: colors.mintDeep, marginTop: 8, fontFamily: fonts.semibold },
  section: {
    ...type.caption,
    color: colors.textMuted,
    marginTop: space.xl,
    marginBottom: space.sm,
  },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.text,
    marginBottom: 10,
    fontFamily: fonts.medium,
  },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 8,
  },
  btnText: { color: colors.white, fontFamily: fonts.bold },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipOn: { backgroundColor: colors.mintWash, borderColor: colors.mint },
  chipText: { fontFamily: fonts.semibold, color: colors.text },
  seriesRow: {
    backgroundColor: colors.bgCard,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  seriesOn: { borderColor: colors.progressActive },
  seriesName: { fontFamily: fonts.bold, color: colors.text },
  figRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    backgroundColor: colors.bgCard,
    borderRadius: radius.md,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: colors.figureTile },
  rowActions: { flexDirection: "row", gap: 14, marginTop: 6 },
  link: { color: colors.mintDeep, fontFamily: fonts.semibold },
  editBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modal: { flex: 1, backgroundColor: colors.bg, padding: space.xl, paddingTop: 56 },
  mediaCell: { padding: 4 },
  mediaImg: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: colors.figureTile,
    borderRadius: 10,
  },
});
