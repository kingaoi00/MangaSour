var Scraper = (function () {
  var BASE = "https://3asq.online";
  var HEADERS = JSON.stringify({ "User-Agent": "Mozilla/5.0" });
  var HOME_SECTIONS = [
    { id: "relation", label: "العلاقة", options: { section: "relation" } },
    { id: "latest", label: "الأحدث", options: { section: "latest" } },
    { id: "alphabet", label: "أبجدي", options: { section: "alphabet" } },
    { id: "rating", label: "التقييم", options: { section: "rating" } },
    { id: "trending", label: "الشائع", options: { section: "trending" } },
    { id: "views", label: "الأكثر مشاهدة", options: { section: "views" } },
    { id: "genre_action", label: "تصنيف: أكشن", options: { section: "genre_action" } }
  ];

  function fail(message) { return { success: false, error: message }; }
  function getText(el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function absolutize(value, base) {
    if (!value) return "";
    try { return new URL(value, base || BASE).href; } catch (_) { return value; }
  }
  function request(url) {
    var response = window.HikariBridge.nativeHttpGet(url, HEADERS);
    if (typeof response === "string") return response;
    if (response && typeof response.body === "string") return response.body;
    if (response && typeof response.data === "string") return response.data;
    throw new Error("تعذر قراءة استجابة الموقع");
  }
  function documentFor(url) {
    var html = request(url);
    return new DOMParser().parseFromString(html, "text/html");
  }
  function listItems(doc) {
    return Array.prototype.map.call(doc.querySelectorAll(".c-tabs-item__content"), function (item) {
      var link = item.querySelector(".post-title a");
      if (!link) return null;
      var img = item.querySelector("img");
      var chapters = Array.prototype.map.call(item.querySelectorAll('a[href*="/manga/"]'), function (a) {
        var href = absolutize(a.getAttribute("href"));
        return /\/manga\/[^/]+\/[^/]+\/$/.test(href) ? { title: getText(a), url: href } : null;
      }).filter(Boolean);
      return { title: getText(link), url: absolutize(link.getAttribute("href")), cover: img ? absolutize(img.getAttribute("data-src") || img.getAttribute("src")) : "", chapters: chapters };
    }).filter(Boolean);
  }
  function homeUrl(section) {
    if (section === "genre_action") return BASE + "/manga-genre/action/";
    if (["relation", "latest", "alphabet", "rating", "trending", "views"].indexOf(section) < 0) throw new Error("قسم قائمة غير معروف");
    var url = BASE + "/?s=&post_type=wp-manga";
    return section === "relation" ? url : url + "&m_orderby=" + encodeURIComponent(section === "latest" ? "latest" : section);
  }
  function scrapeHome(options) {
    try {
      options = options || {};
      if (options.page != null && Number(options.page) !== 1) return fail("لم يتم التحقق من معلمة ترقيم الصفحات؛ المتاح هو الصفحة الأولى فقط");
      var doc = documentFor(options.section ? homeUrl(options.section) : BASE + "/");
      return { success: true, data: { contentType: "image", items: listItems(doc) } };
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapeSearch(query) {
    try {
      var url = BASE + "/?s=" + encodeURIComponent(query || "") + "&post_type=wp-manga&m_orderby=trending";
      var doc = documentFor(url);
      return { success: true, data: { contentType: "image", items: listItems(doc) } };
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapeDetails(url) {
    try {
      var doc = documentFor(absolutize(url));
      var title = getText(doc.querySelector("h1").querySelector("span")) || getText(doc.querySelector("h1"));
      var summary = doc.querySelector(".summary_content");
      if (!summary) return fail("لم يُعثر على قسم تفاصيل المانغا في الصفحة");
      var description = doc.querySelector(".description-summary") || doc.querySelector(".summary__content");
      var genres = Array.prototype.map.call(summary.querySelectorAll(".genres-content a, .mg_genres .summary-content a"), getText).filter(Boolean);
      var chapterLinks = Array.prototype.map.call(summary.querySelectorAll('a[href*="/manga/"]'), function (a) {
        var href = absolutize(a.getAttribute("href"));
        return /\/manga\/[^/]+\/[^/]+\/$/.test(href) ? { title: getText(a), url: href } : null;
      }).filter(Boolean);
      return { success: true, data: { contentType: "image", title: title, url: absolutize(url), description: getText(description), genres: genres, chapterCountText: getText(summary), chapters: chapterLinks } };
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapeChapters(url) {
    try {
      var result = scrapeDetails(url);
      if (!result.success) return result;
      var chapters = result.data.chapters || [];
      if (!chapters.length) return fail("صفحة التفاصيل التي أمكن فحصها لا تحتوي روابط فصول ثابتة؛ قائمة الفصول تُحمّل ديناميكيًا ولا يمكن استخراجها من HTML المسترجع مباشرةً.");
      return { success: true, data: { contentType: "image", chapters: chapters } };
    } catch (e) { return fail(String(e.message || e)); }
  }
  function scrapePages(url) {
    try {
      var doc = documentFor(absolutize(url));
      var nodes = doc.querySelectorAll(".reading-content img.wp-manga-chapter-img");
      var pages = Array.prototype.map.call(nodes, function (img, index) {
        return { index: index + 1, title: img.getAttribute("alt") || "", url: absolutize(img.getAttribute("data-src") || img.getAttribute("src")) };
      }).filter(function (page) { return !!page.url; });
      if (!pages.length) return fail("لم تُعثر صفحات مصورة ضمن قارئ الفصل");
      return { success: true, data: { contentType: "image", pages: pages } };
    } catch (e) { return fail(String(e.message || e)); }
  }
  return { scrapeHome: scrapeHome, getHomeSections: function () { return HOME_SECTIONS; }, scrapeSearch: scrapeSearch, scrapeDetails: scrapeDetails, scrapeChapters: scrapeChapters, scrapePages: scrapePages };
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
