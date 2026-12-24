/**
 * Import a Pop Mart IP from Collectsy (structure) + everytoys/Toy Pool (images).
 *
 *   node scripts/import_tracker_brand.mjs <brand>
 *   node scripts/import_tracker_brand.mjs --all
 *   node scripts/import_tracker_brand.mjs --report
 *   node scripts/import_tracker_brand.mjs --activate
 *   node scripts/import_tracker_brand.mjs --fill-missing
 *
 * Activation rule: brand.status = live only if image coverage > 50%.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MEDIA = path.join(ROOT, "server/media/figures");
const DATA = path.join(ROOT, "server/data");
const CACHE = path.join(ROOT, ".cache/tracker-import");
const PUBLIC = "http://83.149.90.247:8787/media/figures";
const UA = { "User-Agent": "BlindBoxCloset/1.1.11 (catalog import; +https://github.com/doriand752-shirly/blind-box-closet)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BRANDS = {
  hacipupu: {
    slug: "hacipupu",
    name: "Hacipupu",
    collectsy: "hacipupu",
    everytoys: "hacipupu",
    toypool: "hacipupu",
    prefix: "hacipupu",
    accent: "#F3E0C8",
    card: "#F3E0C8",
    cardEnd: "#F9F0E4",
    accentInk: "#A67A48",
    bar: "#C9A06A",
  },
  zsiga: {
    slug: "zsiga",
    name: "Zsiga",
    collectsy: "zsiga",
    everytoys: "zsiga",
    toypool: "zsiga",
    prefix: "zsiga",
    accent: "#E8DFF0",
    card: "#E8DFF0",
    cardEnd: "#F4EFF8",
    accentInk: "#7A5C92",
    bar: "#9A78B0",
  },
  polar: {
    slug: "polar",
    name: "Polar",
    collectsy: "polar",
    everytoys: "polar",
    toypool: "polar",
    prefix: "polar",
    accent: "#DCEAF4",
    card: "#DCEAF4",
    cardEnd: "#EEF5FA",
    accentInk: "#4E7A96",
    bar: "#6A96B0",
  },
  ribodiary: {
    slug: "ribodiary",
    name: "RiboDiary",
    collectsy: "ribodiary",
    everytoys: "ribodiary",
    toypool: "ribodiary",
    prefix: "ribodiary",
    accent: "#E4F0DC",
    card: "#E4F0DC",
    cardEnd: "#F2F7EE",
    accentInk: "#5A7A48",
    bar: "#7A9A68",
  },
  "sweet-bean": {
    slug: "sweet-bean",
    name: "Sweet Bean",
    collectsy: "sweetbean",
    everytoys: "sweet-bean",
    toypool: "sweet-bean",
    prefix: "sweetbean",
    accent: "#F8E0E8",
    card: "#F8E0E8",
    cardEnd: "#FBF0F4",
    accentInk: "#C45C86",
    bar: "#D98AAB",
  },
  duckoo: {
    slug: "duckoo",
    name: "Duckoo",
    collectsy: "duckoo",
    everytoys: null,
    toypool: "duckoo",
    prefix: "duckoo",
    accent: "#FFF0C8",
    card: "#FFF0C8",
    cardEnd: "#FBF6E4",
    accentInk: "#A8842E",
    bar: "#C9A24A",
  },
  azura: {
    slug: "azura",
    name: "Azura",
    collectsy: "azura",
    everytoys: "azura",
    toypool: "azura",
    prefix: "azura",
    accent: "#E0E8F8",
    card: "#E0E8F8",
    cardEnd: "#F0F4FC",
    accentInk: "#5A6AA0",
    bar: "#7A8AB8",
  },
  chaka: {
    slug: "chaka",
    name: "Chaka",
    collectsy: "chaka",
    everytoys: "chaka",
    toypool: "chaka",
    prefix: "chaka",
    accent: "#F5E6D0",
    card: "#F5E6D0",
    cardEnd: "#FAF2E6",
    accentInk: "#9A6A3A",
    bar: "#B88A5A",
  },
};

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function decode(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA, redirect: "follow" });
      if (res.ok) return { ok: true, status: res.status, text: await res.text(), url: res.url };
      if (res.status === 404) return { ok: false, status: 404, text: "", url };
    } catch {
      /* retry */
    }
    await sleep(500 * (i + 1));
  }
  return { ok: false, status: 0, text: "", url };
}

function jsonLdBlocks(html) {
  const out = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      out.push(JSON.parse(m[1]));
    } catch {
      /* ignore */
    }
  }
  return out;
}

function walkLd(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  if (Array.isArray(node)) {
    for (const x of node) walkLd(x, visit);
    return;
  }
  for (const v of Object.values(node)) walkLd(v, visit);
}

function itemListNames(html) {
  /** @type {string[][]} */
  const lists = [];
  for (const block of jsonLdBlocks(html)) {
    walkLd(block, (n) => {
      if (n["@type"] === "ItemList" && Array.isArray(n.itemListElement)) {
        const names = [];
        for (const it of n.itemListElement) {
          // Prefer direct name on ListItem (figures). Skip nested BreadcrumbList items.
          if (it?.item && typeof it.item === "object" && it.item["@type"]) continue;
          const name = decode(it?.name || "");
          if (name) names.push(name);
        }
        if (names.length >= 3) lists.push(names);
      }
    });
  }
  lists.sort((a, b) => b.length - a.length);
  return lists[0] ? [...new Set(lists[0])] : [];
}

function everytoysFigures(html) {
  /** @type {{name:string,image:string,seriesPath:string,seriesSlug:string}[]} */
  const figs = [];
  for (const block of jsonLdBlocks(html)) {
    walkLd(block, (n) => {
      if (n["@type"] === "ItemList" && Array.isArray(n.itemListElement)) {
        for (const it of n.itemListElement) {
          const name = decode(it?.name || "");
          const image = it?.image || "";
          const url = it?.url || "";
          if (!name || !image) continue;
          // url like /brands/popmart/<series-slug>/<figure>
          const parts = String(url).split("/").filter(Boolean);
          const seriesPath = parts.length >= 3 ? parts[parts.length - 2] : "";
          figs.push({
            name,
            image,
            seriesPath,
            seriesSlug: seriesPath,
          });
        }
      }
    });
  }
  return figs;
}

function productForm(seriesName) {
  if (/plush|pendant|keychain|magnet|bag|towel|charm|card holder|fridge/i.test(seriesName)) {
    return "other";
  }
  if (/action figure|1\/8|1\/12|mega/i.test(seriesName)) return "other";
  if (/standalone/i.test(seriesName)) return "other";
  return "blind_box_mini";
}

function isExtras(seriesName, form) {
  return form === "other" || /crossover|special|standalone/i.test(seriesName);
}

function cleanFigureName(name) {
  return String(name || "")
    .replace(/\s*\(Secret\)\s*$/i, "")
    .replace(/\s+Secret$/i, "")
    .replace(/\s*\(Super Secret\)\s*$/i, "")
    .trim();
}

function isSecretName(name) {
  return /\bsecret\b/i.test(name);
}

function scoreMatch(figureName, label) {
  const a = norm(figureName);
  const b = norm(label);
  if (!a || !b) return 0;
  if (a === b) return 100;
  if (b.includes(a) || a.includes(b)) return 90;
  const at = a.split(" ").filter((t) => t.length > 2);
  const bt = new Set(b.split(" ").filter((t) => t.length > 2));
  if (!at.length) return 0;
  const hit = at.filter((t) => bt.has(t) || [...bt].some((x) => x.includes(t) || t.includes(x))).length;
  return Math.round((hit / at.length) * 80);
}

function toyPoolGuesses(seriesName) {
  const base = slugify(seriesName)
    .replace(/-crossover$/, "")
    .replace(/-special$/, "")
    .replace(/-blind-box$/, "")
    .replace(/-figures?$/, "")
    .replace(/-plush-keychains?$/, "")
    .replace(/-vinyl-plush.*$/, "")
    .replace(/^hello-polar-season-1$/, "hello-polar")
    .replace(/^polar-in-monster-village-season-3$/, "polar-in-monster-village")
    .replace(/^snow-city-residents-season-4$/, "snow-city-residents");
  const out = [
    `${base}-series`,
    base,
    `${base}-series-figures`,
    // Newer Toy Pool pages often omit the brand folder and use comma titles
    `${base},-series-1-series`,
    `${base},-series-2-series`,
    `${base},-series-3-series`,
    `${base},-series-4-series`,
  ];
  const map = [
    [/kindergarten/i, "the-kindergarten-day-series"],
    [/celebration$/i, "celebration-series"],
    [/growth diary/i, "the-growth-diary-series"],
    [/little hero/i, "my-little-hero-series"],
    [/in my dream/i, "in-my-dream-series"],
    [/constellation/i, "the-constellation-series"],
    [/adventures in the woods/i, "adventures-in-the-woods-series"],
    [/night of fantasy/i, "a-night-of-fantasy-series"],
    [/walking into the forest/i, "walking-into-the-forest-series"],
    [/we all are kids/i, "we-all-are-kids-series"],
    [/let it be/i, "let-it-be-series"],
    [/^twins$/i, "twins-series"],
    [/we.?re so cute/i, "were-so-cute-series"],
    [/akihabara/i, "akihabara-series"],
    [/supermarket 2|supermarket series 2/i, "supermarket-series-2"],
    [/supermarket 1|supermarket series 1/i, "supermarket-series"],
    [/fruit world/i, "fruit-world-adventure-series"],
    [/spooky tales/i, "spooky-tales-series"],
    [/frozen time/i, "frozen-time-dessert-box-series"],
    [/growth illustration/i, "growth-illustration-series"],
    [/dream about stars/i, "a-dream-about-stars-series"],
    [/spring fantasy/i, "spring-fantasy-series"],
    [/y2k/i, "y2k-series"],
    [/ball club/i, "ball-club-series"],
    [/grand duckoo hotel/i, "the-grand-duckoo-hotel-series"],
    [/music festival/i, "music-festival-series"],
    [/^farm$/i, "farm-series"],
    [/light sprite/i, "light-sprite-series"],
    [/hello polar/i, "hello-polar,-series-1-series"],
    [/hidden forest path/i, "hidden-forest-path,-series-2-series"],
    [/monster village/i, "polar-in-monster-village,-series-3-series"],
    [/snow city/i, "snow-city-residents,-series-4-series"],
    [/instinctoy|sweet together/i, "sweet-bean-x-instinctoy-sweet-together-series"],
    [/animals.? play/i, "animals-play-series"],
    [/24.?hour convenience/i, "24-hour-convenience-store-series"],
    [/warm christmas/i, "warm-christmas-series"],
  ];
  for (const [re, slug] of map) if (re.test(seriesName)) out.unshift(slug);
  return [...new Set(out)];
}

function parseToyPoolImages(html) {
  /** @type {{file:string,url:string,label:string}[]} */
  const out = [];
  const re =
    /(https?:\/\/(?:[1234]\.bp\.blogspot\.com|blogger\.googleusercontent\.com)\/[^"'\\\s>]+\/s(?:800|1600)\/)([^"'?\\\s>]+\.(?:jpg|jpeg|png|webp))/gi;
  let m;
  const seen = new Set();
  while ((m = re.exec(html))) {
    const file = decodeURIComponent(m[2]);
    if (!/Pop-Mart-Figure|Figure-/i.test(file)) continue;
    if (/Background|Banner|Button|amazon|ebay/i.test(file)) continue;
    const key = file.replace(/-1\.(jpg|jpeg|png|webp)$/i, ".$1");
    if (seen.has(key)) continue;
    seen.add(key);
    const label = key
      .replace(/-Pop-Mart-Figure.*$/i, "")
      .replace(/\.(jpg|jpeg|png|webp)$/i, "")
      .replace(/-/g, " ");
    out.push({ file: key, url: m[1] + m[2], label });
  }
  return out;
}

async function downloadImage(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 800) return true;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 800) continue;
      fs.writeFileSync(dest, buf);
      return true;
    } catch {
      /* retry */
    }
    await sleep(400 * (i + 1));
  }
  return false;
}

function extFromUrl(url) {
  const clean = String(url || "").split("?")[0];
  const ext = path.extname(clean).toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) return ext === ".jpeg" ? ".jpg" : ext;
  return ".jpg";
}

async function loadCollectsyBrand(cfg) {
  const page = await get(`https://collectsyapp.com/characters/${cfg.collectsy}/`);
  if (!page.ok) throw new Error(`collectsy character ${cfg.collectsy}: ${page.status}`);

  // Series links with visible titles (avoid fuzzy table collisions)
  const linkMap = new Map();
  const linkRe = new RegExp(`href="(/series/(${cfg.collectsy}-[^"/]+))/"[^>]*>([^<]*)<`, "gi");
  let lm;
  while ((lm = linkRe.exec(page.text))) {
    const linkSlug = lm[2];
    const linkTitle = decode(lm[3]).replace(/\s+/g, " ").trim();
    if (!linkMap.has(linkSlug)) linkMap.set(linkSlug, linkTitle);
  }
  // Fallback: links without capture of title text
  for (const m of page.text.matchAll(new RegExp(`href="/series/(${cfg.collectsy}-[^"/]+)/"`, "gi"))) {
    if (!linkMap.has(m[1])) linkMap.set(m[1], "");
  }

  // Table rows for year + counts (exact name match only)
  const tableBySlug = new Map();
  const trRe =
    /<tr[^>]*>\s*<td[^>]*>\s*(?:<a[^>]*>)?([^<]+)(?:<\/a>)?\s*<\/td>\s*<td[^>]*>\s*([^<]*)\s*<\/td>\s*<td[^>]*>\s*(\d+)\s*<\/td>/gi;
  let tm;
  while ((tm = trRe.exec(page.text))) {
    const name = decode(tm[1]).trim();
    if (!name || /series|released|figures/i.test(name)) continue;
    tableBySlug.set(slugify(name), {
      name,
      year: (tm[2].match(/20\d{2}/) || [])[0] || null,
      figures: Number(tm[3]),
    });
  }

  const series = [];
  for (const [linkSlug, linkTitle] of linkMap) {
    await sleep(80);
    const sp = await get(`https://collectsyapp.com/series/${linkSlug}/`);
    if (!sp.ok) continue;
    const names = itemListNames(sp.text);
    if (!names.length) continue;

    const h1 = decode((sp.text.match(/<h1[^>]*>([^<]+)<\/h1>/i) || [])[1] || "").replace(/\s+/g, " ").trim();
    const fromSlug = linkSlug.replace(new RegExp(`^${cfg.collectsy}-`), "").replace(/-/g, " ");
    let title = linkTitle || h1 || fromSlug;
    title = title.replace(/\s+/g, " ").trim();

    // Prefer exact table row when title slug matches
    const tab =
      tableBySlug.get(slugify(title)) ||
      tableBySlug.get(slugify(h1)) ||
      tableBySlug.get(linkSlug.replace(new RegExp(`^${cfg.collectsy}-`), ""));

    if (tab && slugify(tab.name) === slugify(title)) title = tab.name;
    else if (!linkTitle && tab && slugify(linkSlug).endsWith(slugify(tab.name))) title = tab.name;

    const year =
      (tab?.year ? Number(tab.year) : null) ||
      Number((sp.text.match(/Released\s+(20\d{2})/i) || [])[1]) ||
      null;

    series.push({
      collectsySlug: linkSlug,
      name_en: title,
      titleRaw: title,
      release_year: year,
      figures: names.map((n, i) => ({
        name_en: cleanFigureName(n),
        is_secret: isSecretName(n),
        sort_order: i + 1,
      })),
    });
  }

  return series;
}

async function loadEverytoysIndex(cfg) {
  if (!cfg.everytoys) return [];
  const page = await get(`https://everytoys.com/brands/popmart/ip/${cfg.everytoys}`);
  if (!page.ok) return [];
  return everytoysFigures(page.text);
}

async function loadToyPoolSeries(cfg, seriesName) {
  const cands = toyPoolGuesses(seriesName);
  const urls = [];
  for (const cand of cands) {
    urls.push(`https://www.thetoypool.com/pop-mart/series/${cfg.toypool}/${cand}/`);
    urls.push(`https://www.thetoypool.com/pop-mart/series/${cand}/`);
  }
  for (const url of [...new Set(urls)]) {
    const page = await get(url);
    if (!page.ok) continue;
    if (/No dolls found/i.test(page.text)) continue;
    const imgs = parseToyPoolImages(page.text);
    if (imgs.length) return { url, imgs };
  }
  return { url: null, imgs: [] };
}

/** Pop Mart US product pages embed figure name → image URL pairs. */
const POPMART_SEED_PRODUCTS = [
  // Polar
  "https://www.popmart.com/us/products/1611/polar-hello-polar-season-1-series-figures",
  "https://www.popmart.com/us/products/4257/polar-season-2-hidden-forest-path-series-figures",
  "https://www.popmart.com/us/products/4506/polar-season-3-polar-in-monster-village-series-figures",
  "https://www.popmart.com/us/products/8958/polar-season-4-snow-city-residents-series-figures",
  "https://www.popmart.com/us/products/2342/polar-smudge-puff-series",
  "https://www.popmart.com/us/products/6006/polar-monster-baby-collection-series-plush-pendant-ver.1",
  // Zsiga
  "https://www.popmart.com/us/products/2840/zsiga-take-it-slow-series-figures",
  "https://www.popmart.com/us/products/2054/zsiga-borderline-drifter-series-figures",
  "https://www.popmart.com/us/products/3789/zsiga-care-bears-series-figures",
  "https://www.popmart.com/us/products/4264/zsiga-the-winter-of-gifts-series-figures",
  "https://www.popmart.com/us/products/5817/zsiga-under-the-sun-series-figures",
  "https://www.popmart.com/us/products/3485/zsiga-we-all-are-kids-series-figures",
  // Hacipupu / Sweet Bean / Duckoo / Azura / Chaka
  "https://www.popmart.com/us/products/1054/sweet-bean-afternoon-tea-series-figures",
  "https://www.popmart.com/us/products/3498/sweet-bean-the-language-of-love-series-figures",
  "https://www.popmart.com/us/products/3775/sweet-bean-celebrate-ordinary-days-series-scene-sets",
  "https://www.popmart.com/us/products/1977/sweet-bean-i-want-a-hug-series-figures",
  "https://www.popmart.com/us/products/7996/mini-duckoo-citywalk-series-figures",
  "https://www.popmart.com/us/products/2321/chaka-candle-whisper-series-figures",
  "https://www.popmart.com/us/products/4699/chaka-luminous-reverie-series-figures",
  "https://www.popmart.com/us/products/6194/chaka-candlelit-wander-series-figures",
  // Extra IDs discovered via related-product crawl seeds
  "https://www.popmart.com/us/products/4075/polar",
  "https://www.popmart.com/us/products/4258/polar",
  "https://www.popmart.com/us/products/6269/polar",
  "https://www.popmart.com/us/products/9565/polar",
  "https://www.popmart.com/us/products/1434/polar",
  // Azura / Hacipupu collabs
  "https://www.popmart.com/us/products/1642/azura-warm-christmas-series-figures",
  "https://www.popmart.com/us/products/1391/azura-a-dream-about-stars-series-figures",
  "https://www.popmart.com/us/products/1130/HACIPUPU-x-Teletubbies-Figurine",
  "https://www.popmart.com/us/products/1655/HACIPUPU-A-Night-of-Fantasy-Series-Figures",
  "https://www.popmart.com/us/products/8908/duckoo-in-the-kitchen-series",
  "https://www.popmart.com/us/products/144/sweet-bean-instinctoy-sweet-together-series",
];

function parsePopMartFigureImages(html) {
  /** @type {{name:string,url:string}[]} */
  const out = [];
  const re =
    /"name"\s*:\s*"((?:\\.|[^"\\])*)"\s*,\s*"type"\s*:\s*1\s*,\s*"url"\s*:\s*"(https:\/\/[^"]+)"/g;
  let m;
  const seen = new Set();
  while ((m = re.exec(html))) {
    const name = cleanFigureName(
      decode(m[1].replace(/\\u003c/g, "<").replace(/\\u003e/g, ">").replace(/\\"/g, '"')).replace(/^"|"$/g, ""),
    );
    const url = m[2];
    if (!name || !url || seen.has(name)) continue;
    if (/banner|logo|icon|gift|shipping|blind box collection/i.test(name)) continue;
    seen.add(name);
    out.push({ name, url });
  }
  return out;
}

function seriesTitleFromPopMartPage(html, url) {
  const h1 = decode((html.match(/<h1[^>]*>([^<]+)<\/h1>/i) || [])[1] || "").trim();
  if (h1) return h1;
  const slug = (url.split("/products/")[1] || "").split("/").slice(1).join(" ");
  return decodeURIComponent(slug).replace(/-/g, " ");
}

async function crawlPopMartSeeds(extraSeeds = []) {
  const queue = [...POPMART_SEED_PRODUCTS, ...extraSeeds];
  const seenIds = new Set();
  /** @type {{title:string,url:string,figures:{name:string,url:string}[]}[]} */
  const products = [];

  while (queue.length && products.length < 80) {
    const url = queue.shift();
    const id = (url.match(/\/products\/(\d+)/) || [])[1];
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    await sleep(120);
    const page = await get(url);
    if (!page.ok) continue;
    const figures = parsePopMartFigureImages(page.text);
    if (figures.length >= 3) {
      products.push({
        title: seriesTitleFromPopMartPage(page.text, url),
        url,
        figures,
      });
    }
    // Discover related product pages for same IPs
    for (const m of page.text.matchAll(/\/us\/products\/(\d+)\/([A-Za-z0-9%._\-]+)/g)) {
      const slug = decodeURIComponent(m[2]);
      if (
        !/hacipupu|zsiga|polar|sweet-bean|sweetbean|duckoo|azura|chaka|ribodiary|ribo/i.test(slug)
      ) {
        continue;
      }
      const next = `https://www.popmart.com/us/products/${m[1]}/${slug}`;
      if (!seenIds.has(m[1])) queue.push(next);
    }
  }
  return products;
}

function matchPopMartProduct(seriesName, products) {
  const sn = norm(seriesName);
  let best = null;
  let bestScore = 0;
  for (const p of products) {
    const tn = norm(p.title);
    let sc = 0;
    if (tn.includes(sn) || sn.includes(tn)) sc = 90;
    else {
      const tokens = sn.split(" ").filter((t) => t.length > 2 && !["series", "figures", "season", "blind", "box"].includes(t));
      const hit = tokens.filter((t) => tn.includes(t)).length;
      sc = tokens.length ? Math.round((hit / tokens.length) * 85) : 0;
    }
    if (sc > bestScore) {
      bestScore = sc;
      best = p;
    }
  }
  return bestScore >= 50 ? best : null;
}

function pickImage(figureName, etCandidates, tpCandidates) {
  let best = null;
  let bestScore = 0;
  for (const c of etCandidates) {
    const sc = scoreMatch(figureName, c.name);
    if (sc > bestScore) {
      bestScore = sc;
      best = { url: c.image, source: "everytoys", score: sc, label: c.name };
    }
  }
  for (const c of tpCandidates) {
    const sc = scoreMatch(figureName, c.label);
    if (sc > bestScore) {
      bestScore = sc;
      best = { url: c.url, source: "toypool", score: sc, label: c.label };
    }
  }
  return bestScore >= 55 ? best : null;
}

function seriesSlugForCatalog(name, used) {
  let slug = slugify(name).slice(0, 60) || "series";
  let i = 2;
  let out = slug;
  while (used.has(out)) {
    out = `${slug}-${i++}`;
  }
  used.add(out);
  return out;
}

async function importBrand(key) {
  const cfg = BRANDS[key];
  if (!cfg) throw new Error(`unknown brand ${key}`);
  fs.mkdirSync(MEDIA, { recursive: true });
  fs.mkdirSync(CACHE, { recursive: true });
  console.log(`\n=== import ${cfg.name} ===`);

  const seriesIn = await loadCollectsyBrand(cfg);
  console.log(`collectsy series: ${seriesIn.length}`);
  const etFigs = await loadEverytoysIndex(cfg);
  console.log(`everytoys figures indexed: ${etFigs.length}`);

  const usedSeries = new Set();
  const outSeries = [];
  let total = 0;
  let withImg = 0;
  const missing = [];

  for (const s of seriesIn) {
    if (!s.figures.length) continue;
    const form = productForm(s.name_en);
    const slug = seriesSlugForCatalog(s.name_en, usedSeries);
    const tp = await loadToyPoolSeries(cfg, s.name_en);
    if (tp.imgs.length) console.log(`  toy pool ${s.name_en}: ${tp.imgs.length} imgs`);

    // everytoys candidates for this series: path fuzzy match
    const seriesTokens = norm(s.name_en)
      .split(" ")
      .filter((t) => t.length > 2 && !["series", "the", "and", "with", "for"].includes(t));
    const etForSeries = etFigs.filter((f) => {
      const p = norm(f.seriesPath.replace(/-/g, " "));
      if (!seriesTokens.length) return true;
      const hit = seriesTokens.filter((t) => p.includes(t)).length;
      return hit >= Math.min(2, seriesTokens.length) || p.includes(norm(slug).replace(/-/g, " "));
    });
    // Also allow global et pool as fallback
    const etPool = etForSeries.length ? etForSeries : etFigs;

    const figures = [];
    for (const [fi, f] of s.figures.entries()) {
      total++;
      const pick = pickImage(f.name_en, etPool, tp.imgs);
      let image_source = null;
      if (pick) {
        const file = `${cfg.prefix}-${slug}-${slugify(f.name_en) || fi + 1}${extFromUrl(pick.url)}`.slice(0, 150);
        const ok = await downloadImage(pick.url, path.join(MEDIA, file));
        if (ok) {
          image_source = `${PUBLIC}/${file}`;
          withImg++;
        } else {
          missing.push({ series: s.name_en, figure: f.name_en, tried: pick.url, source: pick.source });
        }
      } else {
        missing.push({ series: s.name_en, figure: f.name_en, tried: null, source: null });
      }
      figures.push({
        name_en: f.name_en,
        name_ja: null,
        is_secret: !!f.is_secret,
        is_limited: false,
        is_bonus: false,
        is_duo: false,
        sort_order: f.sort_order || fi + 1,
        image_source,
      });
      await sleep(30);
    }

    outSeries.push({
      slug,
      name_en: s.name_en,
      name_ja: null,
      product_form: form,
      sort_order: outSeries.length + 1,
      release_year: s.release_year,
      official_url: null,
      bucket_hint: isExtras(s.name_en, form) ? "extras" : "main",
      figures,
    });
    const got = figures.filter((x) => x.image_source).length;
    console.log(`  ${s.name_en}: ${got}/${figures.length} images`);
  }

  const pct = total ? Math.round((withImg / total) * 100) : 0;
  const status = pct > 50 ? "live" : "coming_soon";
  const hero =
    outSeries.flatMap((s) => s.figures).find((f) => f.image_source)?.image_source || null;

  const catalog = {
    brand: {
      slug: cfg.slug,
      name: cfg.name,
      name_ja: null,
      accent_color: cfg.accent,
      status,
      hero_image_url: hero,
    },
    series: outSeries,
    _import: {
      at: new Date().toISOString(),
      totalFigures: total,
      withImages: withImg,
      coveragePct: pct,
      missingCount: missing.length,
    },
  };

  const catPath = path.join(DATA, `${cfg.slug}-catalog.json`);
  fs.writeFileSync(catPath, JSON.stringify(catalog, null, 2) + "\n");
  fs.writeFileSync(
    path.join(CACHE, `${cfg.slug}-missing.json`),
    JSON.stringify({ brand: cfg.slug, pct, missing }, null, 2) + "\n",
  );
  console.log(`wrote ${catPath} coverage=${pct}% status=${status} missing=${missing.length}`);
  return catalog;
}

function coverageOf(catalog) {
  const figs = catalog.series.flatMap((s) => s.figures);
  const withImg = figs.filter((f) => f.image_source).length;
  const total = figs.length;
  const pct = total ? Math.round((withImg / total) * 100) : 0;
  return { total, withImg, pct };
}

function reportAll() {
  const rows = [];
  for (const key of Object.keys(BRANDS)) {
    const p = path.join(DATA, `${key}-catalog.json`);
    if (!fs.existsSync(p)) {
      rows.push({ brand: key, status: "not_imported" });
      continue;
    }
    const cat = JSON.parse(fs.readFileSync(p, "utf8"));
    const cov = coverageOf(cat);
    const bySeries = cat.series.map((s) => {
      const t = s.figures.length;
      const w = s.figures.filter((f) => f.image_source).length;
      return {
        series: s.name_en,
        slug: s.slug,
        have: w,
        total: t,
        pct: t ? Math.round((w / t) * 100) : 0,
        missing: s.figures.filter((f) => !f.image_source).map((f) => f.name_en),
      };
    });
    rows.push({
      brand: cat.brand.slug,
      name: cat.brand.name,
      status: cat.brand.status,
      ...cov,
      series: bySeries,
    });
  }
  return rows;
}

function applyActivation() {
  const summary = [];
  for (const key of Object.keys(BRANDS)) {
    const p = path.join(DATA, `${key}-catalog.json`);
    if (!fs.existsSync(p)) continue;
    const cat = JSON.parse(fs.readFileSync(p, "utf8"));
    const cov = coverageOf(cat);
    const next = cov.pct > 50 ? "live" : "coming_soon";
    cat.brand.status = next;
    cat._import = { ...(cat._import || {}), coveragePct: cov.pct, withImages: cov.withImg, totalFigures: cov.total };
    fs.writeFileSync(p, JSON.stringify(cat, null, 2) + "\n");
    summary.push({ brand: key, pct: cov.pct, status: next, withImg: cov.withImg, total: cov.total });
  }
  return summary;
}

/** Fill missing via Toy Pool retries + Pop Mart official product pages + everytoys. */
async function fillMissing(key, popmartProducts = null) {
  const cfg = BRANDS[key];
  const p = path.join(DATA, `${cfg.slug}-catalog.json`);
  if (!fs.existsSync(p)) return null;
  const cat = JSON.parse(fs.readFileSync(p, "utf8"));
  const etFigs = await loadEverytoysIndex(cfg);
  const pmProducts = popmartProducts || (await crawlPopMartSeeds());
  let filled = 0;
  let still = 0;
  const stillList = [];

  for (const s of cat.series) {
    const missingFigs = s.figures.filter((f) => !f.image_source);
    if (!missingFigs.length) continue;

    const tp = await loadToyPoolSeries(cfg, s.name_en);
    if (tp.imgs.length) console.log(`  toy pool hit ${s.name_en}: ${tp.imgs.length}`);
    const pm = matchPopMartProduct(s.name_en, pmProducts);
    if (pm) console.log(`  popmart hit ${s.name_en} <- ${pm.title} (${pm.figures.length} imgs)`);

    for (const f of missingFigs) {
      let url = null;
      const pick = pickImage(f.name_en, etFigs, tp.imgs);
      if (pick) url = pick.url;
      if (!url && pm) {
        let best = null;
        let bestScore = 0;
        for (const pf of pm.figures) {
          const sc = scoreMatch(f.name_en, pf.name);
          if (sc > bestScore) {
            bestScore = sc;
            best = pf;
          }
        }
        if (best && bestScore >= 55) url = best.url;
      }
      if (!url && cfg.everytoys) {
        const guesses = [
          `https://media.everytoys.com/popmart/${slugify(s.name_en)}/${slugify(f.name_en)}.png`,
          `https://media.everytoys.com/popmart/${slugify(s.name_en)}/${slugify(f.name_en)}.jpg`,
          `https://media.everytoys.com/popmart/${cfg.everytoys}-${slugify(s.name_en)}-series-figures/${slugify(f.name_en)}.png`,
          `https://media.everytoys.com/popmart/${cfg.everytoys}-${slugify(s.name_en)}-series-figures/${slugify(f.name_en)}.jpg`,
        ];
        for (const g of guesses) {
          try {
            const head = await fetch(g, { method: "HEAD", headers: UA });
            if (head.ok) {
              url = g;
              break;
            }
          } catch {
            /* next */
          }
        }
      }
      if (!url) {
        still++;
        stillList.push({ series: s.name_en, figure: f.name_en });
        continue;
      }
      const file = `${cfg.prefix}-${s.slug}-${slugify(f.name_en)}${extFromUrl(url)}`.slice(0, 150);
      const ok = await downloadImage(url, path.join(MEDIA, file));
      if (ok) {
        f.image_source = `${PUBLIC}/${file}`;
        filled++;
      } else {
        still++;
        stillList.push({ series: s.name_en, figure: f.name_en });
      }
      await sleep(40);
    }
  }

  const cov = coverageOf(cat);
  cat.brand.status = cov.pct > 50 ? "live" : "coming_soon";
  cat.brand.hero_image_url =
    cat.series.flatMap((s) => s.figures).find((f) => f.image_source)?.image_source || cat.brand.hero_image_url;
  cat._import = {
    ...(cat._import || {}),
    filledAt: new Date().toISOString(),
    filled,
    stillMissing: still,
    coveragePct: cov.pct,
    withImages: cov.withImg,
    totalFigures: cov.total,
  };
  fs.writeFileSync(p, JSON.stringify(cat, null, 2) + "\n");
  fs.writeFileSync(
    path.join(CACHE, `${cfg.slug}-missing.json`),
    JSON.stringify({ brand: cfg.slug, pct: cov.pct, missing: stillList }, null, 2) + "\n",
  );
  console.log(`${key}: filled=${filled} still=${still} coverage=${cov.pct}% status=${cat.brand.status}`);
  return { key, filled, still, ...cov, status: cat.brand.status };
}

function syncAppWiring(liveSlugs) {
  const baseLive = [
    "smiski",
    "sonny-angel",
    "labubu",
    "hirono",
    "skullpanda",
    "dimoo",
    "molly",
    "crybaby",
    "chiikawa",
    "mofusand",
    "animal-bakery",
    "nyota",
    "peach-riot",
    "twinkle-twinkle",
    "pucky",
    "sanrio",
    "mini-brands",
    "kubo",
    "baby-three",
    "lulu",
    "sylvanian",
    "nanci",
  ];
  const merged = [...baseLive];
  for (const s of liveSlugs) if (!merged.includes(s)) merged.push(s);

  const prefsPath = path.join(ROOT, "src/services/brandPrefs.ts");
  let prefs = fs.readFileSync(prefsPath, "utf8");
  prefs = prefs.replace(
    /export const LIVE_BRAND_SLUGS = \[[\s\S]*?\] as const;/,
    `export const LIVE_BRAND_SLUGS = [\n${merged.map((s) => `  "${s}",`).join("\n")}\n] as const;`,
  );
  fs.writeFileSync(prefsPath, prefs);

  // seed.ts catalog files — include all imported brands (status lives in catalog JSON)
  const seedPath = path.join(ROOT, "server/scripts/seed.ts");
  let seed = fs.readFileSync(seedPath, "utf8");
  for (const key of Object.keys(BRANDS)) {
    const file = `"${key}-catalog.json"`;
    if (fs.existsSync(path.join(DATA, `${key}-catalog.json`)) && !seed.includes(file)) {
      seed = seed.replace(/"nanci-catalog\.json",/, `"nanci-catalog.json",\n  ${file},`);
    }
  }
  fs.writeFileSync(seedPath, seed);

  // theme colors
  const colorsPath = path.join(ROOT, "src/theme/colors.ts");
  let colors = fs.readFileSync(colorsPath, "utf8");
  for (const key of Object.keys(BRANDS)) {
    const cfg = BRANDS[key];
    const catPath = path.join(DATA, `${cfg.slug}-catalog.json`);
    if (!fs.existsSync(catPath)) continue;
    const status = JSON.parse(fs.readFileSync(catPath, "utf8")).brand.status;
    const entry = `  "${cfg.slug}": {
    slug: "${cfg.slug}",
    label: "${cfg.name}",
    card: "${cfg.card}",
    cardEnd: "${cfg.cardEnd}",
    accent: "${cfg.accentInk}",
    bar: "${cfg.bar}",
    status: "${status}",
  },`;
    if (colors.includes(`"${cfg.slug}":`)) {
      colors = colors.replace(
        new RegExp(`  "${cfg.slug}": \\{[\\s\\S]*?\\},`),
        entry,
      );
    } else {
      colors = colors.replace(
        /\n\};\n\nexport function getBrandTheme/,
        `\n${entry}\n};\n\nexport function getBrandTheme`,
      );
    }
  }
  fs.writeFileSync(colorsPath, colors);
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--report") {
    console.log(JSON.stringify(reportAll(), null, 2));
    return;
  }
  if (args[0] === "--activate") {
    console.log(JSON.stringify(applyActivation(), null, 2));
    const live = applyActivation()
      .filter((x) => x.status === "live")
      .map((x) => x.brand);
    syncAppWiring(live);
    console.log("wired live:", live.join(", "));
    return;
  }
  if (args[0] === "--fill-missing") {
    const keys = args[1] ? [args[1]] : Object.keys(BRANDS);
    console.log("crawling Pop Mart product pages…");
    const pm = await crawlPopMartSeeds();
    console.log(`popmart products with figure images: ${pm.length}`);
    for (const p of pm) console.log(`  - ${p.title} (${p.figures.length})`);
    const out = [];
    for (const k of keys) {
      if (!BRANDS[k]) continue;
      console.log(`\n=== fill ${k} ===`);
      out.push(await fillMissing(k, pm));
    }
    const act = applyActivation();
    const live = act.filter((x) => x.status === "live").map((x) => x.brand);
    syncAppWiring(live);
    console.log(JSON.stringify({ fill: out, activation: act }, null, 2));
    console.log(JSON.stringify(reportAll(), null, 2));
    return;
  }
  if (args[0] === "--all") {
    for (const k of Object.keys(BRANDS)) {
      try {
        await importBrand(k);
      } catch (e) {
        console.error(`FAIL ${k}`, e);
      }
    }
    const act = applyActivation();
    console.log("activation", act);
    const live = act.filter((x) => x.status === "live").map((x) => x.brand);
    syncAppWiring(live);
    console.log(JSON.stringify(reportAll(), null, 2));
    return;
  }
  const key = args[0];
  if (!key || !BRANDS[key]) {
    console.error(
      "usage: import_tracker_brand.mjs <brand|--all|--report|--activate|--fill-missing [brand]>",
    );
    console.error("brands:", Object.keys(BRANDS).join(", "));
    process.exit(1);
  }
  await importBrand(key);
}

await main();
