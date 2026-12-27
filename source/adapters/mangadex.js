var Scraper = (function () {
  var API = 'https://api.mangadex.org';
  var SITE = 'https://mangadex.org';
  var UPLOADS = 'https://uploads.mangadex.org';
  var JSON_HEADERS = JSON.stringify({ Accept: 'application/json' });

  function requestJson(url) {
    try {
      var response = window.HikariBridge.nativeHttpGet(url, JSON_HEADERS);
      if (typeof response === 'string') return JSON.parse(response);
      if (response && typeof response.body === 'string') return JSON.parse(response.body);
      if (response && typeof response.data === 'string') return JSON.parse(response.data);
      if (response && typeof response === 'object') return response;
      throw new Error('Empty or unsupported HTTP response');
    } catch (error) {
      throw new Error('MangaDex API request failed: ' + error.message);
    }
  }

  function result(fn) {
    try { return { success: true, data: fn() }; }
    catch (error) { return { success: false, error: error.message || String(error) }; }
  }

  function query(params) {
    var parts = [];
    Object.keys(params).forEach(function (key) {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
        parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(params[key])));
      }
    });
    return parts.join('&');
  }

  function localizedText(value) {
    if (typeof value === 'string') return value;
    if (!value || typeof value !== 'object') return '';
    return value.en || value['ja-ro'] || value.ja || Object.keys(value).map(function (key) { return value[key]; })[0] || '';
  }

  function localizedTitle(attributes) {
    return localizedText(attributes && attributes.title || {});
  }

  function extractId(reference, kind) {
    var value = String(reference || '').trim();
    var match = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(value);
    if (match) return match[0].toLowerCase();
    value = value.replace(/[?#].*$/, '').replace(/\/+$/, '');
    if (!value) throw new Error('MangaDex ' + kind + ' ID is empty');
    return value.split('/').pop();
  }

  function coverUrl(item) {
    var relations = item && item.relationships || [];
    for (var i = 0; i < relations.length; i++) {
      var relation = relations[i];
      if (relation && relation.type === 'cover_art' && relation.attributes && relation.attributes.fileName) {
        return UPLOADS + '/covers/' + encodeURIComponent(item.id) + '/' + encodeURIComponent(relation.attributes.fileName);
      }
    }
    return '';
  }

  function tagNames(tags) {
    return (tags || []).map(function (tag) {
      return localizedText(tag && tag.attributes && tag.attributes.name || tag && tag.name || '');
    }).filter(function (name) { return !!name; });
  }

  function mapManga(item) {
    var a = item.attributes || {};
    var id = String(item.id || '');
    return {
      id: id,
      url: SITE + '/title/' + encodeURIComponent(id),
      title: localizedTitle(a),
      description: localizedText(a.description || {}),
      cover: coverUrl(item),
      contentType: 'image',
      attributes: a,
      relationships: item.relationships || []
    };
  }

  function mapChapter(item) {
    var a = item.attributes || {};
    var id = String(item.id || '');
    var number = a.chapter == null ? '' : String(a.chapter);
    var title = a.title || (number ? 'Chapter ' + number : '');
    return {
      id: id,
      url: SITE + '/chapter/' + encodeURIComponent(id),
      title: title,
      number: number,
      chapter: number,
      volume: a.volume == null ? '' : String(a.volume),
      pages: a.pages || 0,
      language: a.translatedLanguage || '',
      publishedAt: a.publishAt || '',
      contentType: 'image'
    };
  }

  function detailsData(item) {
    var a = item.attributes || {};
    return {
      id: String(item.id || ''),
      url: SITE + '/title/' + encodeURIComponent(String(item.id || '')),
      title: localizedTitle(a),
      summary: localizedText(a.description || {}),
      description: localizedText(a.description || {}),
      cover: coverUrl(item),
      status: a.status || '',
      genres: tagNames(a.tags),
      contentType: 'image'
    };
  }

  return {
    getHomeSections: function () {
      return [];
    },
    scrapeHome: function () {
      return result(function () {
        var data = requestJson(API + '/manga?' + query({ limit: 20, order: 'latestUploadedChapter', 'includes[]': 'cover_art' }));
        return { contentType: 'image', items: (data.data || []).map(mapManga), total: data.total || 0 };
      });
    },
    scrapeSearch: function (keyword, page) {
      return result(function () {
        var offset = Math.max(0, (Number(page || 1) - 1) * 20);
        var data = requestJson(API + '/manga?' + query({ title: keyword, limit: 20, offset: offset, 'includes[]': 'cover_art' }));
        return { contentType: 'image', items: (data.data || []).map(mapManga), total: data.total || 0 };
      });
    },
    scrapeDetails: function (mangaReference) {
      return result(function () {
        var mangaId = extractId(mangaReference, 'manga');
        var data = requestJson(API + '/manga/' + encodeURIComponent(mangaId) + '?' + query({ 'includes[]': 'cover_art' }));
        if (!data.data) throw new Error('Manga details were not returned');
        return detailsData(data.data);
      });
    },
    scrapeChapters: function (mangaReference, page) {
      return result(function () {
        var mangaId = extractId(mangaReference, 'manga');
        var offset = Math.max(0, (Number(page || 1) - 1) * 100);
        var data = requestJson(API + '/manga/' + encodeURIComponent(mangaId) + '/feed?' + query({ limit: 100, offset: offset, order: 'chapter', 'includes[]': 'scanlation_group' }));
        return { contentType: 'image', items: (data.data || []).map(mapChapter), total: data.total || 0 };
      });
    },
    scrapePages: function (chapterReference) {
      return result(function () {
        var chapterId = extractId(chapterReference, 'chapter');
        var data = requestJson(API + '/at-home/server/' + encodeURIComponent(chapterId));
        if (!data || !data.chapter || !data.baseUrl) throw new Error('MangaDex@Home chapter data was not returned');
        var c = data.chapter;
        var files = c.data && c.data.length ? c.data : c.dataSaver || [];
        var quality = c.data && c.data.length ? 'data' : 'data-saver';
        var urls = files.map(function (file) {
          return data.baseUrl + '/' + quality + '/' + encodeURIComponent(c.hash) + '/' + encodeURIComponent(file);
        });
        return { contentType: 'image', pages: urls };
      });
    }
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
