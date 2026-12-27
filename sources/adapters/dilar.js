var Scraper = (function () {
  var BASE = "https://dilar.tube/api";

  function getJson(url) {
    return Promise.resolve(window.HikariBridge.nativeHttpGet(url, JSON.stringify({ "Accept": "application/json" }))).then(function (r) {
      var body = typeof r === "string" ? r : (r && (r.body || r.responseText || r.data));
      if (body && typeof body !== "string") return body;
      if (!body) throw new Error("استجابة API فارغة");
      return JSON.parse(body);
    });
  }

  function result(p) {
    return Promise.resolve(p).then(function (data) {
      return { success: true, data: data };
    }).catch(function (e) {
      return { success: false, error: String(e && e.message || e) };
    });
  }

  function extractId(reference, kind) {
    var value = String(reference || "").trim();
    var pattern = kind === "series" ? /\/series\/([^/?#]+)/i : /\/(?:api\/)?chapters\/([^/?#]+)/i;
    var match = pattern.exec(value);
    if (match) return match[1];
    if (value && value.indexOf("/") < 0 && value.indexOf("?") < 0 && value.indexOf("#") < 0) return value;
    throw new Error("تعذر استخراج معرّف " + (kind === "series" ? "السلسلة" : "الفصل") + " من الرابط");
  }

  function normSeries(x) {
    var id = String(x.id || x.series_id || x.seriesId || "");
    var slug = x.slug || x.title || "";
    return {
      id: id,
      url: "https://dilar.tube/series/" + encodeURIComponent(id) + (slug ? "/" + encodeURIComponent(slug) : ""),
      title: x.title || x.name || "",
      cover: x.cover || x.poster || x.thumbnail || "",
      description: x.summary || x.description || "",
      contentType: x.type || x.content_type || "mixed",
      raw: x
    };
  }

  function mapChapter(chapter) {
    var id = String(chapter.id || chapter.chapter_id || chapter.chapterId || "");
    var numberValue = chapter.number == null ? (chapter.chapter_number == null ? chapter.chapter : chapter.chapter_number) : chapter.number;
    var number = numberValue == null ? "" : String(numberValue);
    var title = chapter.title || chapter.name || (number ? "Chapter " + number : "");
    return {
      id: id,
      url: BASE + "/chapters/" + encodeURIComponent(id),
      title: title,
      number: number,
      chapter: number,
      volume: chapter.volume == null ? "" : String(chapter.volume),
      pages: chapter.pages || [],
      scanlator: chapter.scanlator || chapter.group || "",
      contentType: "mixed"
    };
  }

  function collection(data, keys) {
    for (var i = 0; i < keys.length; i++) {
      var value = data && data[keys[i]];
      if (Array.isArray(value)) return value;
    }
    return [];
  }

  function getHomeSections() { return []; }

  function scrapeHome(options) {
    options = options || {};
    var page = Number(options.page || 1);
    if (options.section != null && options.section !== "") {
      return Promise.resolve({ success: false, error: "لا يوجد قسم API متحقق لهذا المصدر" });
    }
    return result(getJson(BASE + "/series/popular?limit=30&page=" + encodeURIComponent(page)).then(function (d) {
      return { contentType: "mixed", items: collection(d, ["series", "data"]).map(normSeries), total: d.total || 0, page: d.currentPage || page };
    }));
  }

  function scrapeSearch(query, page) {
    var p = Number(page || 1), q = String(query || "").trim();
    return result(getJson(BASE + "/series?limit=100&page=" + encodeURIComponent(p)).then(function (d) {
      var items = collection(d, ["series", "data"]).map(normSeries);
      var needle = q.toLocaleLowerCase();
      if (needle) items = items.filter(function (x) { return (x.title + " " + x.description).toLocaleLowerCase().indexOf(needle) >= 0; });
      return { contentType: "mixed", items: items, page: d.currentPage || p, note: "بحث محلي ضمن نتائج API المعادة فقط" };
    }));
  }

  function scrapeDetails(reference) {
    var id;
    try { id = extractId(reference, "series"); }
    catch (e) { return Promise.resolve({ success: false, error: e.message }); }
    return result(getJson(BASE + "/series/" + encodeURIComponent(id)).then(function (d) {
      var x = d && d.series || d && d.data && (d.data.series || d.data) || d || {};
      var series = normSeries(x);
      var details = {
        id: series.id || id,
        url: series.url,
        title: series.title,
        cover: series.cover,
        summary: series.description,
        description: series.description,
        status: x.status || x.state || "",
        author: x.author || x.artist || "",
        authors: x.authors || [],
        genres: x.genres || x.tags || [],
        contentType: series.contentType
      };
      var chapters = collection(x, ["chapters"]);
      if (chapters.length) details.chapters = chapters.map(mapChapter);
      return details;
    }));
  }

  function scrapeChapters(reference) {
    var id;
    try { id = extractId(reference, "series"); }
    catch (e) { return Promise.resolve({ success: false, error: e.message }); }
    return result(getJson(BASE + "/series/" + encodeURIComponent(id) + "/chapters").then(function (d) {
      var chapters = collection(d, ["chapters", "data"]);
      return { contentType: "mixed", chapters: chapters.map(mapChapter) };
    }));
  }

  function scrapePages(reference) {
    var id;
    try { id = extractId(reference, "chapter"); }
    catch (e) { return Promise.resolve({ success: false, error: e.message }); }
    return result(getJson(BASE + "/chapters/" + encodeURIComponent(id)).then(function (d) {
      return { contentType: "mixed", pages: d.pages || [], chapter: d };
    }));
  }

  return {
    scrapeHome: scrapeHome,
    getHomeSections: getHomeSections,
    scrapeSearch: scrapeSearch,
    scrapeDetails: scrapeDetails,
    scrapeChapters: scrapeChapters,
    scrapePages: scrapePages
  };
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
