var Scraper = (function () {
  var BASE = "https://athreascans.com";

  function fail(error) { return { success: false, error: String(error || "Request failed") }; }
  function text(el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function getAttr(el, name) { return el ? (el.getAttribute(name) || "") : ""; }
  function abs(url, base) {
    if (!url) return "";
    try { return new URL(url, base || BASE).href; } catch (_) { return url; }
  }
  async function load(url) {
    var response = await window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "User-Agent": "Mozilla/5.0" }));
    if (typeof response === "string") return response;
    if (response && typeof response.status === "number" && (response.status < 200 || response.status >= 400)) {
      throw new Error("HTTP " + response.status + (response.error ? " " + response.error : ""));
    }
    if (response && typeof response.body === "string") return response.body;
    if (response && typeof response.data === "string") return response.data;
    throw new Error("Unexpected HTTP response");
  }
  function parse(html) { return new DOMParser().parseFromString(html, "text/html"); }
  function seriesCards(doc, base) {
    var out = [], seen = {};
    var seriesNodes = doc.querySelectorAll("a.series[href]");
    if (!seriesNodes || !seriesNodes.length) seriesNodes = doc.querySelectorAll(".bsx a[href], .utao a[href], .listupd a[href], article a[href]");
    if (!seriesNodes || !seriesNodes.length) seriesNodes = doc.querySelectorAll('a[href*="/series/"], a[href*="/manga/"], a[href*="/comic/"]');
    Array.prototype.forEach.call(seriesNodes, function (a) {
      var href = abs(getAttr(a, "href"), base);
      if (!href || seen[href]) return;
      seen[href] = true;
      var image = a.querySelector("img");
      var title = text(a) || getAttr(image, "alt") || getAttr(image, "title");
      if (title || image) out.push({ title: title, url: href, cover: abs(getAttr(image, "src") || getAttr(image, "data-src"), base) });
    });
    return out;
  }
  function fastRegexCards(html, base) {
    if (!html || typeof html !== "string") return [];
    var byUrl = Object.create(null), order = [];
    var re = /<a\b[^>]*href=["']([^"']*\/(?:manga|series|comic|comics)\/[^"'?#]+\/?)["'][^>]*>([\s\S]{0,1200}?)<\/a>/gi;
    var m;
    while ((m = re.exec(html)) !== null && order.length < 80) {
      var href = abs(m[1], base);
      if (!href || /\/(?:chapter|chapters|genre|genres|tag|tags|page|login|register|search|bookmark|privacy|terms|dmca)(?:[/?#]|$)/i.test(href)) continue;
      if (/^https?:\/\/(?:www\.)?athreascans\.com\/(?:manga|series|comic|comics)\/?$/i.test(href)) continue;
      var inner = m[2] || "";
      var imgM = inner.match(/<img\b[^>]*>/i);
      var cover = "";
      var imgAlt = "";
      if (imgM) {
        var tag = imgM[0];
        var srcM = tag.match(/(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["']/i);
        if (srcM && !/^data:image/i.test(srcM[1])) cover = abs(srcM[1], base);
        var altM = tag.match(/alt=["']([^"']+)["']/i);
        if (altM) imgAlt = altM[1].replace(/\s+/g, " ").trim();
      }
      var titleM = inner.match(/<(?:h[1-4]|div|span)[^>]*class=["'][^"']*(?:tt|title|name|post-title)[^"']*["'][^>]*>([^<]{2,140})</i);
      var rawText = (titleM ? titleM[1] : (imgAlt || inner.replace(/<[^>]+>/g, " "))).replace(/&amp;/gi, "&").replace(/&#8211;|&#8217;/gi, "-").replace(/&quot;/gi, '"').replace(/\s+/g, " ").trim();
      if (/^(?:home|latest|popular|read more|view all|manga|series)$/i.test(rawText)) rawText = imgAlt || "";
      var cur = byUrl[href];
      if (!cur) {
        cur = { title: rawText, url: href, cover: cover };
        byUrl[href] = cur;
        order.push(cur);
      } else {
        if (!cur.cover && cover) cur.cover = cover;
        if ((!cur.title || cur.title.length < 2) && rawText) cur.title = rawText;
      }
    }
    return order.filter(function (x) { return Boolean(x.url && (x.title || x.cover)); });
  }
  var HOME_SECTIONS = [
    {
        "id": "latest",
        "label": "الأحدث",
        "options": {
            "section": "latest"
        }
    },
    {
        "id": "genre_action",
        "label": "Action",
        "options": {
            "section": "genre_action",
            "genre": "action"
        }
    },
    {
        "id": "genre_adventure",
        "label": "Adventure",
        "options": {
            "section": "genre_adventure",
            "genre": "adventure"
        }
    },
    {
        "id": "genre_drama",
        "label": "Drama",
        "options": {
            "section": "genre_drama",
            "genre": "drama"
        }
    },
    {
        "id": "genre_fantasy",
        "label": "Fantasy",
        "options": {
            "section": "genre_fantasy",
            "genre": "fantasy"
        }
    },
    {
        "id": "genre_romance",
        "label": "Romance",
        "options": {
            "section": "genre_romance",
            "genre": "romance"
        }
    },
    {
        "id": "genre_smut",
        "label": "Smut",
        "options": {
            "section": "genre_smut",
            "genre": "smut"
        }
    },
    {
        "id": "genre_yuri",
        "label": "Yuri",
        "options": {
            "section": "genre_yuri",
            "genre": "yuri"
        }
    },
    {
        "id": "genre_sci_fi",
        "label": "Sci-fi",
        "options": {
            "section": "genre_sci_fi",
            "genre": "sci-fi"
        }
    },
    {
        "id": "genre_shoujo_ai",
        "label": "Shoujo Ai",
        "options": {
            "section": "genre_shoujo_ai",
            "genre": "shoujo-ai"
        }
    },
    {
        "id": "genre_adult",
        "label": "Adult",
        "options": {
            "section": "genre_adult",
            "genre": "adult"
        }
    },
    {
        "id": "genre_josei",
        "label": "Josei",
        "options": {
            "section": "genre_josei",
            "genre": "josei"
        }
    },
    {
        "id": "genre_supernatural",
        "label": "Supernatural",
        "options": {
            "section": "genre_supernatural",
            "genre": "supernatural"
        }
    },
    {
        "id": "genre_mature",
        "label": "Mature",
        "options": {
            "section": "genre_mature",
            "genre": "mature"
        }
    },
    {
        "id": "genre_ecchi",
        "label": "Ecchi",
        "options": {
            "section": "genre_ecchi",
            "genre": "ecchi"
        }
    },
    {
        "id": "genre_school_life",
        "label": "School Life",
        "options": {
            "section": "genre_school_life",
            "genre": "school-life"
        }
    },
    {
        "id": "genre_slice_of_life",
        "label": "Slice of Life",
        "options": {
            "section": "genre_slice_of_life",
            "genre": "slice-of-life"
        }
    },
    {
        "id": "genre_comedy",
        "label": "Comedy",
        "options": {
            "section": "genre_comedy",
            "genre": "comedy"
        }
    },
    {
        "id": "genre_historical",
        "label": "Historical",
        "options": {
            "section": "genre_historical",
            "genre": "historical"
        }
    },
    {
        "id": "genre_isekai",
        "label": "Isekai",
        "options": {
            "section": "genre_isekai",
            "genre": "isekai"
        }
    },
    {
        "id": "genre_mystery",
        "label": "Mystery",
        "options": {
            "section": "genre_mystery",
            "genre": "mystery"
        }
    },
    {
        "id": "genre_office_workers",
        "label": "Office Workers",
        "options": {
            "section": "genre_office_workers",
            "genre": "office-workers"
        }
    },
    {
        "id": "genre_childhood_friends",
        "label": "Childhood Friends",
        "options": {
            "section": "genre_childhood_friends",
            "genre": "childhood-friends"
        }
    }
];
  function getHomeSections() { return HOME_SECTIONS; }
  async function scrapeHome(options) {
    try {
      var url;
      if (typeof options === "string") { url = options; options = {}; }
      options = options || {};
      if (options.section === "latest") url = BASE + "/manga/?order=update";
      else if (options.genre) url = BASE + "/manga/?genre%5B%5D=" + encodeURIComponent(options.genre) + "&status=&type=&order=";
      else url = (typeof options.url === "string" && options.url) || BASE + "/";
      if (options.page && Number(options.page) > 1) url += (url.indexOf("?") >= 0 ? "&" : "?") + "page=" + encodeURIComponent(options.page);
      var rawHtml = await load(url);
      var items = [];
      try {
        var doc = parse(rawHtml);
        items = seriesCards(doc, url);
      } catch (_) { items = []; }
      if (!items.length) items = fastRegexCards(rawHtml, url);
      return { success: true, data: { contentType: "comic", items: items } };
    } catch (e) { return fail(e && e.message); }
  }
  async function scrapeSearch(query, page) {
    try {
      var url = BASE + "/?s=" + encodeURIComponent(query || "") + "&post_type=wp-manga";
      if (page && Number(page) > 1) url += "&paged=" + encodeURIComponent(page);
      var doc = parse(await load(url));
      return { success: true, data: { contentType: "comic", items: seriesCards(doc, url) } };
    } catch (e) { return fail(e && e.message); }
  }
  async function scrapeDetails(url) {
    try {
      var doc = parse(await load(url));
      var titleEl = doc.querySelector(".entry-title");
      var cover = doc.querySelector("img.wp-post-image");
      var chapters = Array.prototype.map.call(doc.querySelectorAll("#athrp-chapter-list .arp-chapter-row[href]"), function (a) {
        return { title: text(a), url: abs(getAttr(a, "href"), url) };
      });
      var descEl = doc.querySelector(".seriestucont, .manga-info");
      var genres = Array.prototype.map.call(doc.querySelectorAll(".seriestugenre a"), function (a) { return text(a); }).filter(Boolean);
      return { success: true, data: { contentType: "comic", title: text(titleEl), url: url, cover: abs(getAttr(cover, "src"), url), description: text(descEl), genres: genres, chapters: chapters } };
    } catch (e) { return fail(e && e.message); }
  }
  async function scrapeChapters(url) {
    try {
      var doc = parse(await load(url));
      var items = Array.prototype.map.call(doc.querySelectorAll("#athrp-chapter-list .arp-chapter-row[href]"), function (a) {
        return { title: text(a), url: abs(getAttr(a, "href"), url) };
      });
      return { success: true, data: { contentType: "comic", items: items } };
    } catch (e) { return fail(e && e.message); }
  }
  async function scrapePages(url) {
    try {
      var doc = parse(await load(url));
      var items = Array.prototype.map.call(doc.querySelectorAll(".wmu-attached-images img.wmu-attached-image"), function (img) {
        return { imageUrl: abs(getAttr(img, "src") || getAttr(img, "wmu-data-src"), url), title: getAttr(img, "alt") || getAttr(img, "title") };
      }).filter(function (item) { return !!item.imageUrl; });
      return { success: true, data: { contentType: "comic", items: items } };
    } catch (e) { return fail(e && e.message); }
  }
  return { scrapeHome: scrapeHome, getHomeSections: getHomeSections, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
})();

/* HIKARI_QUERY_BRIDGE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper ||
      typeof Scraper.scrapeHome !== "function" ||
      Scraper.__hikariQueryBridgeWrapped) return;

  var originalScrapeHome = Scraper.scrapeHome;
  Scraper.scrapeHome = function (options, cookies, userAgent) {
    if (options && typeof options === "object" &&
        typeof options.query === "string") {
      var incoming = options;
      var queryOptions = {};
      var parsed = null;
      try { parsed = JSON.parse(incoming.query); } catch (ignored) {}

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        queryOptions = parsed;
      } else {
        queryOptions.section = incoming.query;
      }

      for (var key in incoming) {
        if (Object.prototype.hasOwnProperty.call(incoming, key) && key !== "query") {
          queryOptions[key] = incoming[key];
        }
      }
      options = queryOptions;
    }
    return originalScrapeHome.call(this, options, cookies, userAgent);
  };
  Scraper.__hikariQueryBridgeWrapped = true;
})();


/* HIKARI_SMART_FALLBACK_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper || Scraper.__hikariSmartFallbackV1) return;
  var SITE_BASE = "https://athreascans.com";
  var LAST_HTML = "";
  var LAST_URL = SITE_BASE + "/";
  var EXCLUDE_PATH_RE = /\/(?:login|logout|register|signin|signup|account|profile|settings|search|browse|view-all|genres?|tags?|category|categories|author|artist|studio|publisher|privacy|terms|dmca|contact|about|faq|help|discord|donate|shop|store|blog|news|rss|feed|sitemap|wp-content|wp-admin|wp-json|api|assets|static|images?|img|cdn-cgi|reader|read|chapter|chapters|ch|page|list|filter|bookmark|bookmarks|history|favorites?|library|notifications?|messages?|comments?|forum|community|app|download)(?:[/?#]|$)/i;
  var SERIES_PATH_RE = /\/(?:manga|series|comic|comics|manhwa|manhua|webtoon|novel|novels|work|title|book|story)\/([^/?#]+)/i;
  var JUNK_TITLE_RE = /^(?:home|الرئيسية|المزيد|عرض الكل|التفاصيل|مكتبة المانجا|قراءة|التالي|السابق|view all|more|read more|details|next|prev|previous|latest|popular|new|login|register|sign in|sign up|discord)$/i;
  var IMG_EXT_RE = /\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)/i;

  function decodeEntities(s) {
    return String(s || "")
      .replace(/&quot;/gi, '"')
      .replace(/&#34;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&amp;/gi, "&")
      .replace(/&nbsp;/gi, " ");
  }
  function cleanText(s) {
    return decodeEntities(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  }
  function absUrl(u, base) {
    if (!u || typeof u !== "string") return "";
    var t = u.trim();
    if (!t || /^(?:#|javascript:|mailto:|tel:|data:)/i.test(t)) return "";
    try { return new URL(t, base || LAST_URL || SITE_BASE).href; } catch (_) { return ""; }
  }
  function sameOrigin(u) {
    try {
      var a = new URL(u);
      var b = new URL(SITE_BASE);
      return a.hostname.replace(/^www\./i, "").toLowerCase() === b.hostname.replace(/^www\./i, "").toLowerCase();
    } catch (_) { return false; }
  }
  function extractBody(resp) {
    if (typeof resp === "string") return resp;
    if (resp && typeof resp.body === "string") return resp.body;
    if (resp && typeof resp.text === "string") return resp.text;
    if (resp && typeof resp.data === "string") return resp.data;
    return "";
  }
  function pickImg(el, base) {
    if (!el) return "";
    var attrs = ["data-src", "data-lazy-src", "data-original", "data-bg", "src"];
    for (var i = 0; i < attrs.length; i++) {
      var v = el.getAttribute && el.getAttribute(attrs[i]);
      var u = absUrl(v, base);
      if (u && !/^data:image/i.test(u)) return u;
    }
    var ss = el.getAttribute && (el.getAttribute("data-srcset") || el.getAttribute("srcset"));
    if (ss) {
      var first = String(ss).split(",")[0].trim().split(/\s+/)[0];
      var su = absUrl(first, base);
      if (su) return su;
    }
    return "";
  }
  function titleFromAnchor(a, img) {
    var candidates = [];
    if (a && a.querySelector) {
      var h = a.querySelector("h1, h2, h3, h4, .title, .name, .series-title, .manga-title, [class*='title']");
      if (h) candidates.push(cleanText(h.textContent));
    }
    if (img && img.getAttribute) {
      candidates.push(cleanText(img.getAttribute("alt")));
      candidates.push(cleanText(img.getAttribute("title")));
    }
    if (a && a.getAttribute) {
      candidates.push(cleanText(a.getAttribute("title")));
      candidates.push(cleanText(a.getAttribute("aria-label")));
    }
    if (a) candidates.push(cleanText(a.textContent));
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c && c.length >= 2 && c.length <= 160 && !JUNK_TITLE_RE.test(c)) return c;
    }
    return "";
  }
  function addItem(map, order, url, title, cover, rating) {
    var u = absUrl(url, LAST_URL);
    if (!u || !sameOrigin(u)) return;
    if (EXCLUDE_PATH_RE.test(u)) return;
    try {
      var p = new URL(u).pathname;
      if (!p || p === "/") return;
    } catch (_) { return; }
    var t = cleanText(title);
    if (t && JUNK_TITLE_RE.test(t)) t = "";
    var c = absUrl(cover, LAST_URL);
    if (c && /data:image/i.test(c)) c = "";
    var cur = map[u];
    if (!cur) {
      cur = { url: u, title: t, cover: c };
      if (rating) cur.rating = String(rating);
      map[u] = cur;
      order.push(cur);
    } else {
      if (!cur.cover && c) cur.cover = c;
      if (!cur.rating && rating) cur.rating = String(rating);
      if ((!cur.title || cur.title.length < 2) && t) cur.title = t;
      else if (t && cur.title && t.length > cur.title.length && cur.title.length < 4) cur.title = t;
    }
  }
  function walkJson(node, map, order, depth) {
    if (!node || depth > 8 || order.length >= 80) return;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length && order.length < 80; i++) walkJson(node[i], map, order, depth + 1);
      return;
    }
    if (typeof node !== "object") return;
    var rawTitle = typeof node.title === "string" ? node.title :
                   typeof node.name === "string" ? node.name :
                   typeof node.seriesTitle === "string" ? node.seriesTitle :
                   typeof node.mangaTitle === "string" ? node.mangaTitle : "";
    var rawUrl = typeof node.url === "string" ? node.url :
                 typeof node.href === "string" ? node.href :
                 typeof node.link === "string" ? node.link : "";
    var rawSlug = typeof node.slug === "string" ? node.slug : "";
    var rawCover = typeof node.cover === "string" ? node.cover :
                   typeof node.coverUrl === "string" ? node.coverUrl :
                   typeof node.cover_url === "string" ? node.cover_url :
                   typeof node.thumbnail === "string" ? node.thumbnail :
                   typeof node.image === "string" ? node.image :
                   typeof node.poster === "string" ? node.poster : "";
    var rawRating = node.rating != null ? String(node.rating) : (node.score != null ? String(node.score) : "");
    if (rawTitle && (rawUrl || rawSlug)) {
      var candidate = rawUrl || (SERIES_PATH_RE.test("/" + rawSlug) ? "/" + rawSlug : "/manga/" + rawSlug.replace(/^\/+/, ""));
      if (SERIES_PATH_RE.test(absUrl(candidate, LAST_URL)) || /\/manga\//i.test(candidate) || /\/series\//i.test(candidate)) {
        addItem(map, order, candidate, rawTitle, rawCover, rawRating);
      }
    }
    var keys = Object.keys(node);
    for (var k = 0; k < keys.length && order.length < 80; k++) {
      var v = node[keys[k]];
      if (v && (typeof v === "object" || Array.isArray(v))) walkJson(v, map, order, depth + 1);
    }
  }
  function extractFromHtml(html, baseUrl) {
    if (!html || typeof html !== "string" || html.length < 64) return [];
    LAST_URL = baseUrl || SITE_BASE + "/";
    var doc;
    try { doc = new DOMParser().parseFromString(html, "text/html"); } catch (_) { return []; }
    var map = Object.create(null);
    var order = [];

    // Tier 1a: JSON-LD
    Array.prototype.forEach.call(doc.querySelectorAll('script[type="application/ld+json"]'), function (sc) {
      try { walkJson(JSON.parse(sc.textContent || ""), map, order, 0); } catch (_) {}
    });

    // Tier 1b: __NEXT_DATA__
    var nextEl = doc.querySelector('script#__NEXT_DATA__');
    if (nextEl && nextEl.textContent) {
      try { walkJson(JSON.parse(nextEl.textContent), map, order, 0); } catch (_) {}
    }

    // Tier 1c: Astro islands props
    Array.prototype.forEach.call(doc.querySelectorAll("astro-island[props]"), function (isl) {
      var props = decodeEntities(isl.getAttribute("props") || "");
      if (!props) return;
      try { walkJson(JSON.parse(props), map, order, 0); } catch (_) {}
    });

    // Tier 1d: Next.js flight payloads (self.__next_f.push)
    if (!order.length && html.indexOf("__next_f.push") !== -1) {
      var unescaped = html.replace(/\\"/g, '"').replace(/\\u002F/gi, "/");
      var slugRe = /"(?:slug|url|href)"\s*:\s*"((?:https?:\/\/[^"]+)?\/(?:manga|series|comic|comics|manhwa|manhua|webtoon|novel|work|title)\/[^"?#]+)"/gi;
      var m;
      while ((m = slugRe.exec(unescaped)) !== null && order.length < 60) {
        var u = m[1];
        var windowStr = unescaped.slice(Math.max(0, m.index - 220), Math.min(unescaped.length, m.index + 260));
        var tm = windowStr.match(/"(?:title|name)"\s*:\s*"([^"{}<>]{2,120})"/i);
        var cm = windowStr.match(/"(?:cover|coverUrl|cover_url|thumbnail|image|poster)"\s*:\s*"(https?:\/\/[^"]+)"/i);
        if (tm) addItem(map, order, u, tm[1], cm ? cm[1] : "", "");
      }
    }

    // Tier 2: Broad same-origin series/manga/comic/title/work anchors
    var anchors = Array.prototype.slice.call(doc.querySelectorAll("a[href]"));
    if (!order.length) {
      anchors.forEach(function (a) {
        var href = absUrl(a.getAttribute("href"), LAST_URL);
        if (!href || !sameOrigin(href) || !SERIES_PATH_RE.test(href) || EXCLUDE_PATH_RE.test(href)) return;
        var img = a.querySelector("img") || (a.parentElement && a.parentElement.querySelector("img"));
        var title = titleFromAnchor(a, img);
        var cover = pickImg(img, LAST_URL);
        if (title || cover) addItem(map, order, href, title, cover, "");
      });
    }

    // Tier 3: Image-card anchor fallback (same-origin cards wrapping an <img>)
    if (!order.length) {
      anchors.forEach(function (a) {
        var href = absUrl(a.getAttribute("href"), LAST_URL);
        if (!href || !sameOrigin(href) || EXCLUDE_PATH_RE.test(href)) return;
        var parsedUrl;
        try { parsedUrl = new URL(href); } catch (_) { return; }
        if (!parsedUrl.pathname || parsedUrl.pathname === "/" || parsedUrl.pathname.length < 4) return;
        if (IMG_EXT_RE.test(parsedUrl.pathname)) return;
        var img = a.querySelector("img");
        if (!img) return;
        var title = titleFromAnchor(a, img);
        var cover = pickImg(img, LAST_URL);
        if (title && cover) addItem(map, order, href, title, cover, "");
      });
    }

    return order.filter(function (x) { return Boolean(x.url && x.title); }).slice(0, 60);
  }

  function patchResult(res) {
    if (!res || !res.success || !res.data || typeof res.data !== "object") return res;
    if (Array.isArray(res.data.items) && res.data.items.length > 0) return res;
    if (!LAST_HTML) return res;
    var recovered = extractFromHtml(LAST_HTML, LAST_URL);
    if (recovered.length > 0) {
      res.data.items = recovered;
    }
    return res;
  }

  var bridge = typeof window !== "undefined" ? window.HikariBridge : null;
  if (bridge && typeof bridge.nativeHttpGet === "function" && !bridge.__hikariCaptureWrapped) {
    var origGet = bridge.nativeHttpGet;
    bridge.__hikariCaptureWrapped = true;
    bridge.nativeHttpGet = function (url, headers) {
      LAST_URL = String(url || SITE_BASE + "/");
      var out = origGet.apply(this, arguments);
      if (out && typeof out.then === "function") {
        return out.then(function (resp) {
          var body = extractBody(resp);
          if (body && body.length > 64) LAST_HTML = body;
          return resp;
        });
      }
      var syncBody = extractBody(out);
      if (syncBody && syncBody.length > 64) LAST_HTML = syncBody;
      return out;
    };
  }

  ["scrapeHome", "scrapeSearch"].forEach(function (fnName) {
    var orig = Scraper[fnName];
    if (typeof orig !== "function") return;
    Scraper[fnName] = function () {
      LAST_HTML = "";
      var args = arguments;
      try {
        var out = orig.apply(this, args);
        if (out && typeof out.then === "function") {
          return out.then(function (res) {
            res = patchResult(res);
            if (fnName === "scrapeHome" && (!res || !res.success || !(res.data && res.data.items && res.data.items.length))) {
              var retryUrl = "https://athreascans.com/";
              if (LAST_URL !== retryUrl && bridge && typeof bridge.nativeHttpGet === "function") {
                return Promise.resolve(bridge.nativeHttpGet(retryUrl, JSON.stringify({ "User-Agent": "Mozilla/5.0" }))).then(function (resp) {
                  var html = extractBody(resp);
                  var items = extractFromHtml(html, retryUrl);
                  if (items.length > 0) return { success: true, data: { contentType: "manga", items: items } };
                  return res;
                }).catch(function () { return res; });
              }
            }
            return res;
          });
        }
        out = patchResult(out);
        if (fnName === "scrapeHome" && (!out || !out.success || !(out.data && out.data.items && out.data.items.length))) {
          var retryUrlSync = "https://athreascans.com/";
          if (LAST_URL !== retryUrlSync && bridge && typeof bridge.nativeHttpGet === "function") {
            try {
              var rSync = bridge.nativeHttpGet(retryUrlSync, JSON.stringify({ "User-Agent": "Mozilla/5.0" }));
              if (rSync && typeof rSync.then === "function") {
                return rSync.then(function (resp) {
                  var items = extractFromHtml(extractBody(resp), retryUrlSync);
                  if (items.length > 0) return { success: true, data: { contentType: "manga", items: items } };
                  return out;
                }).catch(function () { return out; });
              }
              var itemsSync = extractFromHtml(extractBody(rSync), retryUrlSync);
              if (itemsSync.length > 0) return { success: true, data: { contentType: "manga", items: itemsSync } };
            } catch (_) {}
          }
        }
        return out;
      } catch (e) {
        return { success: false, error: String(e && e.message || e) };
      }
    };
  });

  Scraper.__hikariSmartFallbackV1 = true;
})();

/* HIKARI_ADVANCED_ENGINE_V1 */
;(function () {
  if (typeof Scraper === "undefined" || !Scraper || Scraper.__hikariAdvancedV1) return;

  var RATING_ONLY_RE = /^(?:10(?:\.0)?|[0-9](?:\.\d{1,2})?)$/;
  var GLUED_RATING_RE = /^(10(?:\.0)?|[0-9]\.\d{1,2})(?=\s*[A-Za-z\u0600-\u06FF])/;
  var JUNK_IMG_PATH_RE = /(?:^|\/)(?:avatar|avatars|logo|favicon|discord|spinner|loading|placeholder|pixel|blank|badge)(?:[/_.-]|$)/i;
  var JUNK_LINK_RE = /^(?:#|javascript:|mailto:|tel:)/i;
  var FULL_RES_KEYS = ["original_url", "full_url", "high_res_url", "raw_url", "hd_url", "original", "full"];
  var PRIMARY_IMG_KEYS = ["url", "img_url", "src", "image", "page"];

  function cleanText(v) {
    return String(v == null ? "" : v)
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitTitleAndRating(raw) {
    var s = cleanText(raw);
    if (!s) return { title: "", rating: "" };
    if (RATING_ONLY_RE.test(s)) return { title: "", rating: s };
    var m = s.match(GLUED_RATING_RE);
    if (m) return { title: s.slice(m[0].length).trim(), rating: m[1] };
    return { title: s, rating: "" };
  }

  function isValidHttpUrl(u) {
    return typeof u === "string" && /^https?:\/\//i.test(u.trim());
  }

  function isUsefulPageImage(u) {
    if (!isValidHttpUrl(u)) return false;
    var pathOnly = u.split("?")[0].split("#")[0];
    return !JUNK_IMG_PATH_RE.test(pathOnly);
  }

  function isBetterTitle(nextTitle, curTitle) {
    if (!nextTitle) return false;
    if (!curTitle) return true;
    var nextIsNum = RATING_ONLY_RE.test(nextTitle);
    var curIsNum = RATING_ONLY_RE.test(curTitle);
    if (curIsNum && !nextIsNum) return true;
    if (!curIsNum && nextIsNum) return false;
    return nextTitle.length > curTitle.length;
  }

  function normalizeItems(items) {
    if (!Array.isArray(items)) return items;
    var byUrl = Object.create(null);
    var order = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || typeof item !== "object") continue;
      var url = typeof item.url === "string" ? item.url.trim() : "";
      if (!url || JUNK_LINK_RE.test(url)) continue;
      var copy = {};
      for (var k in item) {
        if (Object.prototype.hasOwnProperty.call(item, k)) copy[k] = item[k];
      }
      var parsed = splitTitleAndRating(copy.title || copy.name || "");
      copy.title = parsed.title;
      if (!copy.rating && parsed.rating) copy.rating = parsed.rating;
      if (!copy.cover && typeof copy.image === "string") copy.cover = copy.image;
      if (!copy.latestChapter && (copy.chapter || copy.lastChapter)) {
        copy.latestChapter = cleanText(copy.chapter || copy.lastChapter);
      }
      if (typeof copy.cover === "string" && copy.cover.indexOf("data:image") === 0) copy.cover = "";

      var existing = byUrl[url];
      if (!existing) {
        byUrl[url] = copy;
        order.push(copy);
      } else {
        if (!existing.cover && copy.cover) existing.cover = copy.cover;
        if (!existing.rating && copy.rating) existing.rating = copy.rating;
        if (!existing.latestChapter && copy.latestChapter) existing.latestChapter = copy.latestChapter;
        if (isBetterTitle(copy.title, existing.title)) existing.title = copy.title;
      }
    }
    return order.filter(function (x) { return Boolean(x.url && (x.title || x.rating)); });
  }

  function normalizeChapters(chapters) {
    if (!Array.isArray(chapters)) return chapters;
    var byUrl = Object.create(null);
    var order = [];
    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      if (!ch || typeof ch !== "object") continue;
      var url = typeof ch.url === "string" ? ch.url.trim() : "";
      if (!url || JUNK_LINK_RE.test(url)) continue;
      var copy = {};
      for (var k in ch) {
        if (Object.prototype.hasOwnProperty.call(ch, k)) copy[k] = ch[k];
      }
      copy.title = cleanText(copy.title || copy.name || "");
      var existing = byUrl[url];
      if (!existing) {
        byUrl[url] = copy;
        order.push(copy);
      } else if ((!existing.title && copy.title) || (copy.title && copy.title.length > existing.title.length)) {
        existing.title = copy.title;
      }
    }
    return order;
  }

  function pickBestPageUrl(entry) {
    if (typeof entry === "string") return entry.trim();
    if (!entry || typeof entry !== "object") return "";
    var i, val;
    for (i = 0; i < FULL_RES_KEYS.length; i++) {
      val = entry[FULL_RES_KEYS[i]];
      if (isValidHttpUrl(val)) return val.trim();
    }
    for (i = 0; i < PRIMARY_IMG_KEYS.length; i++) {
      val = entry[PRIMARY_IMG_KEYS[i]];
      if (isValidHttpUrl(val)) return val.trim();
    }
    return "";
  }

  function normalizePages(pages) {
    if (!Array.isArray(pages)) return pages;
    var seen = Object.create(null);
    var out = [];
    for (var i = 0; i < pages.length; i++) {
      var raw = pages[i];
      var bestUrl = pickBestPageUrl(raw);
      if (!bestUrl || !isUsefulPageImage(bestUrl) || seen[bestUrl]) continue;
      seen[bestUrl] = true;
      if (raw && typeof raw === "object") {
        var copy = {};
        for (var k in raw) {
          if (Object.prototype.hasOwnProperty.call(raw, k)) copy[k] = raw[k];
        }
        copy.url = bestUrl;
        out.push(copy);
      } else {
        out.push({ url: bestUrl });
      }
    }
    return out;
  }

  function enhanceResult(methodName, res) {
    if (!res || typeof res !== "object" || !res.success || !res.data || typeof res.data !== "object") return res;
    var d = res.data;
    if (methodName === "scrapeHome" || methodName === "scrapeSearch") {
      if (Array.isArray(d.items)) d.items = normalizeItems(d.items);
      if (Array.isArray(d.results)) d.results = normalizeItems(d.results);
      if (Array.isArray(d.latestChapters)) d.latestChapters = normalizeChapters(d.latestChapters);
    } else if (methodName === "scrapeDetails") {
      if (typeof d.title === "string") {
        var parsed = splitTitleAndRating(d.title);
        if (parsed.title) d.title = parsed.title;
        if (!d.rating && parsed.rating) d.rating = parsed.rating;
      }
      if (typeof d.description === "string") d.description = cleanText(d.description);
      if (Array.isArray(d.chapters)) d.chapters = normalizeChapters(d.chapters);
    } else if (methodName === "scrapeChapters") {
      if (Array.isArray(d.chapters)) d.chapters = normalizeChapters(d.chapters);
    } else if (methodName === "scrapePages") {
      if (Array.isArray(d.pages)) d.pages = normalizePages(d.pages);
      if (Array.isArray(d.images)) d.images = normalizePages(d.images);
    }
    return res;
  }

  function wrapMethod(name) {
    var orig = Scraper[name];
    if (typeof orig !== "function") return;
    Scraper[name] = function () {
      var out;
      try {
        out = orig.apply(this, arguments);
      } catch (err) {
        return { success: false, error: String((err && err.message) || err) };
      }
      if (out && typeof out.then === "function") {
        return out.then(
          function (res) { return enhanceResult(name, res); },
          function (err) { return { success: false, error: String((err && err.message) || err) }; }
        );
      }
      return enhanceResult(name, out);
    };
  }

  ["scrapeHome", "scrapeSearch", "scrapeDetails", "scrapeChapters", "scrapePages"].forEach(wrapMethod);
  Scraper.__hikariAdvancedV1 = true;
})();
