var Scraper = (function () {
  var BASE = "https://weebcentral.com";
  var HEADERS = JSON.stringify({ "Accept": "text/html,application/json" });
  var HOME_SECTIONS = [
    { id: "latest_updates", label: "Latest Updates", options: { section: "latest_updates" } },
    { id: "hot_updates", label: "Hot Updates", options: { section: "hot_updates" } }
  ];

  function absolute(url) {
    try { return new URL(url, BASE).href; } catch (_) { return ""; }
  }
  function get(url) {
    return window.HikariBridge.nativeHttpGet(absolute(url), HEADERS);
  }
  function text(el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function docFrom(response) {
    var raw = typeof response === "string" ? response : (response && (response.body || response.data || response.responseText || response.text)) || "";
    if (typeof raw !== "string") raw = JSON.stringify(raw);
    try { return new DOMParser().parseFromString(raw, "text/html"); }
    catch (e) { throw new Error("تعذر تحليل HTML: " + e.message); }
  }
  function links(doc, pathPrefix) {
    var result = [], seen = {};
    Array.prototype.forEach.call(doc.querySelectorAll("a[href]"), function (a) {
      var href = absolute(a.getAttribute("href"));
      if (!href || href.indexOf(BASE + pathPrefix) !== 0 || seen[href]) return;
      seen[href] = true;
      var item = { title: text(a), url: href };
      var img = a.querySelector("img");
      if (img) item.cover = absolute(img.getAttribute("src") || img.getAttribute("data-src") || "");
      result.push(item);
    });
    return result;
  }
  function run(task) {
    return Promise.resolve().then(task).then(function (data) {
      return { success: true, data: data };
    }).catch(function (e) {
      return { success: false, error: String(e && e.message || e) };
    });
  }
  function getHomeSections() {
    return HOME_SECTIONS.map(function (item) {
      return { id: item.id, label: item.label, options: { section: item.options.section } };
    });
  }
  function scrapeHome(options) {
    options = options || {};
    return run(function () {
      if (!options.section) {
        var d = docFrom(get(BASE));
        return { contentType: "manga", series: links(d, "/series/"), latestChapters: links(d, "/chapters/") };
      }
      var page = Number(options.page) || 1;
      if (page !== 1) throw new Error("لم يتم التحقق من ترقيم الصفحات لهذا القسم");
      if (options.section === "latest_updates") {
        var latestUrl = BASE + "/search/data?sort=Latest+Updates&order=Descending&official=Any&anime=Any&adult=Any&offset=0";
        var latestDoc = docFrom(get(latestUrl));
        return { contentType: "manga", section: options.section, page: page, series: links(latestDoc, "/series/") };
      }
      if (options.section === "hot_updates") {
        var hotDoc = docFrom(get(BASE + "/hot-updates"));
        return { contentType: "manga", section: options.section, page: page, series: links(hotDoc, "/series/"), latestChapters: links(hotDoc, "/chapters/") };
      }
      throw new Error("قسم الصفحة الرئيسية غير معروف");
    });
  }
  function scrapeSearch(query, page) {
    return run(function () {
      var offset = Math.max(0, ((Number(page) || 1) - 1) * 32);
      var url = BASE + "/search/data?sort=Latest+Updates&order=Descending&official=Any&anime=Any&adult=Any&offset=" + offset;
      if (query) url = BASE + "/search?title=" + encodeURIComponent(String(query));
      var d = docFrom(get(url));
      return { contentType: "manga", results: links(d, "/series/"), page: Number(page) || 1 };
    });
  }
  function scrapeDetails(url) {
    return run(function () {
      if (!url) throw new Error("يلزم رابط السلسلة");
      var d = docFrom(get(url)), title = text(d.querySelector("h1"));
      var fields = {};
      Array.prototype.forEach.call(d.querySelectorAll("li"), function (li) {
        var s = text(li), p = s.indexOf(":");
        if (p > 0) fields[s.slice(0, p).trim()] = s.slice(p + 1).trim();
      });
      var description = "";
      Array.prototype.forEach.call(d.querySelectorAll("h2,h3,h4"), function (h) {
        if (/description/i.test(text(h))) description = text(h.parentElement);
      });
      return { contentType: "manga", title: title, url: absolute(url), metadata: fields, description: description, chapters: links(d, "/chapters/") };
    });
  }
  function scrapeChapters(url) {
    return run(function () {
      if (!url) throw new Error("يلزم رابط السلسلة");
      var d = docFrom(get(url));
      return { contentType: "manga", chapters: links(d, "/chapters/") };
    });
  }
  function scrapePages(chapterUrl) {
    return run(function () {
      if (!chapterUrl) throw new Error("يلزم رابط الفصل");
      var d = docFrom(get(chapterUrl)), pages = [], seen = {};
      Array.prototype.forEach.call(d.querySelectorAll("img"), function (img) {
        var src = absolute(img.getAttribute("src") || img.getAttribute("data-src") || img.getAttribute("data-lazy-src") || "");
        if (!src || seen[src]) return;
        seen[src] = true;
        pages.push({ url: src, title: img.getAttribute("alt") || "" });
      });
      return { contentType: "manga", pages: pages };
    });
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
