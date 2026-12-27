var Scraper = (function () {
  var BASE = "https://fanfox.net";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });

  function absolute(url) {
    if (!url) return "";
    try { return new URL(url, BASE).href; } catch (e) { return url; }
  }
  function text(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function attr(node, name) { return node ? (node.getAttribute(name) || "") : ""; }
  function request(url) {
    return Promise.resolve(window.HikariBridge.nativeHttpGet(absolute(url), HEADERS)).then(function (r) {
      if (typeof r === "string") return r;
      if (r && typeof r.body === "string") return r.body;
      if (r && typeof r.data === "string") return r.data;
      throw new Error("لم تُرجع nativeHttpGet نص HTML قابلًا للمعالجة");
    });
  }
  function html(url) {
    return request(url).then(function (source) {
      var doc = new DOMParser().parseFromString(source, "text/html");
      if (!doc || !doc.querySelector("body")) throw new Error("تعذر تحليل HTML للموقع");
      return doc;
    });
  }
  function result(promise) {
    return promise.then(function (data) { return { success: true, data: data }; })
      .catch(function (e) { return { success: false, error: String(e && e.message ? e.message : e) }; });
  }
  function mangaLinks(doc) {
    var seen = {};
    return Array.prototype.slice.call(doc.querySelectorAll('a[href*="/manga/"]')).map(function (a) {
      var url = absolute(attr(a, "href"));
      var title = attr(a, "title") || text(a);
      if (!title || !/^https:\/\/fanfox\.net\/manga\/[^/]+\/$/.test(url) || seen[url]) return null;
      seen[url] = true;
      var item = a.closest("li") || a.parentElement;
      var img = item ? item.querySelector("img.manga-list-1-cover") : null;
      return { id: url.split("/manga/")[1].replace(/\/$/, ""), slug: url.split("/manga/")[1].replace(/\/$/, ""), title: title, url: url, image: absolute(attr(img, "src")), contentType: "image" };
    }).filter(Boolean);
  }
  var HOME_SECTIONS = [
    { id: "directory", label: "Browse: All", options: { section: "directory" } },
    { id: "updated", label: "Browse: New Updated", options: { section: "updated" } },
    { id: "completed", label: "Browse: Completed", options: { section: "completed" } },
    { id: "ongoing", label: "Browse: Ongoing", options: { section: "ongoing" } },
    { id: "alphabetical", label: "Browse: Alphabetical", options: { section: "alphabetical" } },
    { id: "popularity", label: "Browse: Popularity", options: { section: "popularity" } },
    { id: "rating", label: "Browse: Rating", options: { section: "rating" } },
    { id: "chapters", label: "Browse: Chapters", options: { section: "chapters" } },
    { id: "news", label: "Browse: News", options: { section: "news" } },
    { id: "latest_updates", label: "Latest Updates", options: { section: "latest_updates" } },
    { id: "ranking", label: "Ranking", options: { section: "ranking" } }
  ];
  var HOME_PATHS = {
    directory: "/directory/", updated: "/directory/updated/", completed: "/directory/completed/",
    ongoing: "/directory/ongoing/", alphabetical: "/directory/?az", popularity: "/directory/",
    rating: "/directory/?rating", chapters: "/directory/?latest", news: "/directory/?news",
    latest_updates: "/releases/", ranking: "/ranking/"
  };
  function getHomeSections() { return HOME_SECTIONS; }
  function scrapeHome(options) {
    options = options || {};
    var section = options.section || "directory";
    var url = HOME_PATHS[section];
    if (!url) return result(Promise.reject(new Error("قسم scrapeHome غير معروف: " + section)));
    var page = Math.max(1, parseInt(options.page || 1, 10));
    if (page > 1 && (section === "directory" || section === "updated" || section === "completed" || section === "ongoing"))
      url += (url.indexOf("?") >= 0 ? "&" : "?") + "page=" + page;
    return result(html(url).then(function (doc) {
      return { items: mangaLinks(doc), page: page, section: section, contentType: "image" };
    }));
  }
  function scrapeSearch(query, cookies, userAgent, page) {
    page = Math.max(1, parseInt(page || 1, 10));
    var url = "/search?title=" + encodeURIComponent(query || "");
    if (page > 1) url += "&page=" + page;
    return result(html(url).then(function (doc) { return { items: mangaLinks(doc), page: page, query: query || "", contentType: "image" }; }));
  }
  function scrapeDetails(slugOrUrl) {
    var url = /^https?:/i.test(slugOrUrl || "") ? slugOrUrl : BASE + "/manga/" + String(slugOrUrl || "").replace(/^\/+|\/+$/g, "") + "/";
    return result(html(url).then(function (doc) {
      var box = doc.querySelector(".detail-info");
      if (!box) throw new Error("لم يُعثر على كتلة .detail-info المرصودة");
      var cover = box.querySelector(".detail-info-cover img");
      var titleNode = box.querySelector(".detail-info-right h1, .detail-info-right h2, .detail-info-right .detail-info-right-title");
      var title = text(titleNode) || (doc.title || "").replace(/\s*-\s*Manga Fox.*$/i, "").trim();
      var authorLinks = box.querySelectorAll('a[href*="/search/author/"]');
      var authors = Array.prototype.slice.call(authorLinks).map(text).filter(Boolean);
      var genres = Array.prototype.slice.call(box.querySelectorAll('a[href*="/directory/"]')).map(text).filter(Boolean);
      var chapterNodes = doc.querySelectorAll('.detail-main-list-main a[href*="/c"]');
      var chapter = chapterNodes.length ? chapterNodes[0] : null;
      return { id: url.split("/manga/")[1].replace(/\/$/, ""), slug: url.split("/manga/")[1].replace(/\/$/, ""), title: title, url: absolute(url), image: absolute(attr(cover, "src")), author: authors.join(", "), genres: genres, status: text(box.querySelector(".detail-info-right .detail-info-right-tag")) || "", description: text(box.querySelector(".detail-info-right .detail-info-right-content")) || "", lastChapter: chapter ? text(chapter) : "", chapterCount: chapterNodes.length, contentType: "image" };
    }));
  }
  function scrapeChapters(slugOrUrl) {
    var url = /^https?:/i.test(slugOrUrl || "") ? slugOrUrl : BASE + "/manga/" + String(slugOrUrl || "").replace(/^\/+|\/+$/g, "") + "/";
    return result(html(url).then(function (doc) {
      var nodes = doc.querySelectorAll('.detail-main-list-main a[href*="/c"]');
      var items = Array.prototype.slice.call(nodes).map(function (a) {
        var href = absolute(attr(a, "href"));
        return { id: href, slug: href, number: (text(a).match(/[0-9]+(?:\.[0-9]+)?/) || [""])[0], title: text(a), url: href, addedAt: "" };
      }).filter(function (x, i, all) { return x.url && all.map(function (v) { return v.url; }).indexOf(x.url) === i; });
      return { items: items, contentType: "image" };
    }));
  }
  function scrapePages(chapterUrl) {
    return result(html(chapterUrl).then(function (doc) {
      var img = doc.querySelector(".reader-main .reader-main-img");
      if (!img) throw new Error("لم يُعثر على صورة قارئ .reader-main .reader-main-img");
      var src = attr(img, "src");
      if (!src || /loading\.gif/i.test(src)) throw new Error("HTML يعرض loading.gif فقط؛ الصورة الفعلية تُحمّل ديناميكيًا ولا يمكن استخراجها من HTML العام وحده");
      return { items: [{ page_num: 1, img_url: absolute(src) }], contentType: "image" };
    }));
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
