var Scraper = (function () {
  var BASE = "https://sunovels.com";
  var HEADERS = { "Accept": "text/html" };

  function fail(error) { return { success: false, error: String(error || "Unknown error") }; }
  function text(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function absolute(href) {
    try { return new URL(href, BASE).href; } catch (_) { return ""; }
  }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(url, JSON.stringify(HEADERS)).then(function (response) {
      var body = typeof response === "string" ? response : (response && (response.body || response.data || response.responseText));
      if (body == null) throw new Error("Empty response");
      return new DOMParser().parseFromString(String(body), "text/html");
    });
  }
  function novelCards(doc) {
    var seen = {};
    return Array.prototype.slice.call(doc.querySelectorAll('a[href^="/novel/"]')).map(function (a) {
      var href = a.getAttribute("href") || "";
      if (/[?]/.test(href) || /^\/novel\/[^/]+\/\d+/.test(href)) return null;
      var title = text(a.querySelector("h4")) || text(a);
      if (!title || seen[href]) return null;
      seen[href] = true;
      var image = a.querySelector("img");
      var state = a.querySelector(".top");
      return { title: title, url: absolute(href), image: image ? absolute(image.getAttribute("src")) : "", status: text(state) };
    }).filter(Boolean);
  }
  var HOME_SECTIONS = [
    { id: "popular", label: "أشهر الروايات", options: { section: "popular" } },
    { id: "category_thriller", label: "روايات إثارة", options: { section: "category_thriller" } },
    { id: "category_japanese", label: "روايات يابانية", options: { section: "category_japanese" } },
    { id: "category_korean", label: "روايات كورية", options: { section: "category_korean" } },
    { id: "status_completed", label: "مكتمل", options: { section: "status_completed" } },
    { id: "status_new", label: "جديد", options: { section: "status_new" } },
    { id: "status_ongoing", label: "مستمر", options: { section: "status_ongoing" } }
  ];
  var HOME_URLS = {
    popular: BASE + "/",
    category_thriller: BASE + "/library?category=" + encodeURIComponent("إثارة"),
    category_japanese: BASE + "/library?category=" + encodeURIComponent("ياباني"),
    category_korean: BASE + "/library?category=" + encodeURIComponent("كوري"),
    status_completed: BASE + "/library?status=completed",
    status_new: BASE + "/library?status=new",
    status_ongoing: BASE + "/library?status=ongoing"
  };
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    options = options && typeof options === "object" ? options : {};
    var section = options.section || "popular";
    var url = HOME_URLS[section];
    if (!url) return Promise.resolve(fail("Unsupported home section: " + section));
    if (options.page != null && String(options.page) !== "1") return Promise.resolve(fail("Pagination was not verified for Sunovels home sections"));
    return get(url).then(function (doc) {
      return { success: true, data: { contentType: "novel", section: section, items: novelCards(doc) } };
    }).catch(function (e) { return fail(e); });
  }
  function scrapeSearch(query) {
    var term = typeof query === "string" ? query : (query && (query.query || query.keyword || query.search) || "");
    if (!term) return Promise.resolve(fail("Search query is required"));
    return get(BASE + "/search?query=" + encodeURIComponent(term)).then(function (doc) {
      var items = novelCards(doc);
      if (!items.length) return fail("No server-rendered search results found; the public search form requires client-side behavior not verified here");
      return { success: true, data: { contentType: "novel", query: term, items: items } };
    }).catch(function (e) { return fail(e); });
  }
  function scrapeDetails(url) {
    var target = absolute(typeof url === "string" ? url : (url && (url.url || url.link)) || "");
    if (!target || target.indexOf(BASE + "/novel/") !== 0) return Promise.resolve(fail("A Sunovels novel URL is required"));
    return get(target).then(function (doc) {
      var title = text(doc.querySelector("h1"));
      var description = text(doc.querySelector(".description")) || (doc.querySelector('meta[name="description"]') || {}).content || "";
      if (!title) return fail("Novel title was not found");
      var links = Array.prototype.slice.call(doc.querySelectorAll('a[href*="activeTab=chapters"], a[href^="/novel/"]'));
      var chapterLinks = links.filter(function (a) { return /^\/novel\/[^/]+\/\d+$/.test(a.getAttribute("href") || ""); });
      var image = doc.querySelector('img[src*="/uploads/"]');
      return { success: true, data: { contentType: "novel", title: title, description: description, url: target, cover: image ? absolute(image.getAttribute("src")) : "", chaptersUrl: chapterLinks.length ? absolute(chapterLinks[0].getAttribute("href")) : "" } };
    }).catch(function (e) { return fail(e); });
  }
  function scrapeChapters(url) {
    var target = absolute(typeof url === "string" ? url : (url && (url.url || url.link)) || "");
    if (!target || target.indexOf(BASE + "/novel/") !== 0) return Promise.resolve(fail("A Sunovels novel URL is required"));
    var listUrl = (function (u) { try { var parsed = new URL(u); parsed.searchParams.set("activeTab", "chapters"); return parsed.href; } catch (_) { return u + (u.indexOf("?") === -1 ? "?" : "&") + "activeTab=chapters"; } })(target);
    return get(listUrl).then(function (doc) {
      var seen = {};
      var items = Array.prototype.slice.call(doc.querySelectorAll('a[href^="/novel/"]')).map(function (a) {
        var href = a.getAttribute("href") || "";
        if (!/^\/novel\/[^/]+\/\d+$/.test(href) || seen[href]) return null;
        seen[href] = true;
        return { title: text(a), url: absolute(href), number: href.split("/").pop() };
      }).filter(Boolean);
      if (!items.length) return fail("No chapter links found in the public chapter listing");
      return { success: true, data: { contentType: "novel", items: items } };
    }).catch(function (e) { return fail(e); });
  }
  function scrapePages(url) {
    var target = absolute(typeof url === "string" ? url : (url && (url.url || url.link)) || "");
    if (!target || target.indexOf(BASE + "/novel/") !== 0) return Promise.resolve(fail("A Sunovels chapter URL is required"));
    return get(target).then(function (doc) {
      var content = doc.querySelector(".chapter-content");
      if (!content) return fail("Public chapter text container .chapter-content was not found");
      var title = text(doc.querySelector("h1")) || text(doc.querySelector("h2"));
      return { success: true, data: { contentType: "novel", title: title, url: target, content: text(content) } };
    }).catch(function (e) { return fail(e); });
  }
  return { getHomeSections: getHomeSections, scrapeHome: scrapeHome, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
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
