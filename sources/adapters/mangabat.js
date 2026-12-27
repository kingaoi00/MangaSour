var Scraper = (function () {
  var BASE = 'https://www.mangabats.com';
  var HEADERS = JSON.stringify({ 'User-Agent': 'Mozilla/5.0', 'Accept': 'text/html,application/json' });

  function ok(data) { return { success: true, data: data }; }
  function fail(error) { return { success: false, error: String(error || 'Request failed') }; }
  function attr(el, name) { return el ? (el.getAttribute(name) || '') : ''; }
  function text(el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function absolute(url, base) { try { return new URL(url, base || BASE).href; } catch (_) { return url || ''; } }
  function get(url) {
    try { return Promise.resolve(window.HikariBridge.nativeHttpGet(url, HEADERS)); }
    catch (e) { return Promise.reject(e); }
  }
  function documentFor(url) {
    return get(url).then(function (raw) {
      var body = typeof raw === 'string' ? raw : (raw && (raw.body || raw.data || raw.text)) || '';
      if (!body && raw && typeof raw === 'object') body = JSON.stringify(raw);
      return { raw: raw, doc: new DOMParser().parseFromString(String(body), 'text/html') };
    });
  }
  function mangaAnchors(doc) {
    var seen = {}, out = [];
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/manga/"]'), function (a) {
      var href = absolute(attr(a, 'href'));
      if (!href || /\/chapter-/.test(href) || seen[href]) return;
      var title = text(a) || attr(a, 'title');
      if (!title) return;
      seen[href] = true;
      var img = a.querySelector('img');
      out.push({ title: title, url: href, cover: img ? absolute(attr(img, 'data-src') || attr(img, 'src')) : '' });
    });
    return out;
  }
  var HOME_SECTIONS = [
    { id: 'home', label: 'Home', options: { section: 'home' } },
    { id: 'newest', label: 'Newest', options: { section: 'newest', page: 1 } },
    { id: 'latest', label: 'Latest', options: { section: 'latest', page: 1 } },
    { id: 'top_read', label: 'Top read', options: { section: 'top_read', page: 1 } },
    { id: 'all', label: 'All', options: { section: 'all', page: 1 } },
    { id: 'completed', label: 'Completed', options: { section: 'completed', page: 1 } },
    { id: 'ongoing', label: 'Ongoing', options: { section: 'ongoing', page: 1 } },
    { id: 'action', label: 'Action', options: { section: 'action', page: 1 } },
    { id: 'adaptation', label: 'Adaptation', options: { section: 'adaptation', page: 1 } },
    { id: 'adult', label: 'Adult', options: { section: 'adult', page: 1 } },
    { id: 'adventure', label: 'Adventure', options: { section: 'adventure', page: 1 } },
    { id: 'boys-love', label: 'Boys Love', options: { section: 'boys-love', page: 1 } },
    { id: 'childhood-friends', label: 'Childhood friends', options: { section: 'childhood-friends', page: 1 } },
    { id: 'comedy', label: 'Comedy', options: { section: 'comedy', page: 1 } },
    { id: 'demons', label: 'Demons', options: { section: 'demons', page: 1 } },
    { id: 'doujinshi', label: 'Doujinshi', options: { section: 'doujinshi', page: 1 } },
    { id: 'drama', label: 'Drama', options: { section: 'drama', page: 1 } },
    { id: 'ecchi', label: 'Ecchi', options: { section: 'ecchi', page: 1 } },
    { id: 'erotica', label: 'Erotica', options: { section: 'erotica', page: 1 } },
    { id: 'fantasy', label: 'Fantasy', options: { section: 'fantasy', page: 1 } },
    { id: 'full-color', label: 'Full Color', options: { section: 'full-color', page: 1 } },
    { id: 'gender-bender', label: 'Gender bender', options: { section: 'gender-bender', page: 1 } },
    { id: 'harem', label: 'Harem', options: { section: 'harem', page: 1 } },
    { id: 'heartwarming', label: 'Heartwarming', options: { section: 'heartwarming', page: 1 } },
    { id: 'hentai', label: 'Hentai', options: { section: 'hentai', page: 1 } },
    { id: 'historical', label: 'Historical', options: { section: 'historical', page: 1 } },
    { id: 'isekai', label: 'Isekai', options: { section: 'isekai', page: 1 } },
    { id: 'josei', label: 'Josei', options: { section: 'josei', page: 1 } },
    { id: 'long-strip', label: 'Long Strip', options: { section: 'long-strip', page: 1 } },
    { id: 'magic', label: 'Magic', options: { section: 'magic', page: 1 } },
    { id: 'manga', label: 'Manga', options: { section: 'manga', page: 1 } },
    { id: 'manhua', label: 'Manhua', options: { section: 'manhua', page: 1 } },
    { id: 'manhwa', label: 'Manhwa', options: { section: 'manhwa', page: 1 } },
    { id: 'martial-arts', label: 'Martial arts', options: { section: 'martial-arts', page: 1 } },
    { id: 'mature', label: 'Mature', options: { section: 'mature', page: 1 } },
    { id: 'mecha', label: 'Mecha', options: { section: 'mecha', page: 1 } },
    { id: 'monsters', label: 'Monsters', options: { section: 'monsters', page: 1 } },
    { id: 'mystery', label: 'Mystery', options: { section: 'mystery', page: 1 } },
    { id: 'netorare', label: 'Netorare', options: { section: 'netorare', page: 1 } },
    { id: 'office-workers', label: 'Office Workers', options: { section: 'office-workers', page: 1 } },
    { id: 'one-shot', label: 'One shot', options: { section: 'one-shot', page: 1 } },
    { id: 'pornographic', label: 'Pornographic', options: { section: 'pornographic', page: 1 } },
    { id: 'psychological', label: 'Psychological', options: { section: 'psychological', page: 1 } },
    { id: 'reincarnation', label: 'Reincarnation', options: { section: 'reincarnation', page: 1 } },
    { id: 'revenge', label: 'Revenge', options: { section: 'revenge', page: 1 } },
    { id: 'romance', label: 'Romance', options: { section: 'romance', page: 1 } },
    { id: 'school-life', label: 'School life', options: { section: 'school-life', page: 1 } },
    { id: 'shoujo', label: 'Shoujo', options: { section: 'shoujo', page: 1 } },
    { id: 'shounen', label: 'Shounen', options: { section: 'shounen', page: 1 } },
    { id: 'slice-of-life', label: 'Slice of life', options: { section: 'slice-of-life', page: 1 } },
    { id: 'sm-bdsm', label: 'Sm bdsm', options: { section: 'sm-bdsm', page: 1 } },
    { id: 'smut', label: 'Smut', options: { section: 'smut', page: 1 } },
    { id: 'supernatural', label: 'Supernatural', options: { section: 'supernatural', page: 1 } },
    { id: 'super-power', label: 'Super Power', options: { section: 'super-power', page: 1 } },
    { id: 'survival', label: 'Survival', options: { section: 'survival', page: 1 } },
    { id: 'time-travel', label: 'Time Travel', options: { section: 'time-travel', page: 1 } },
    { id: 'tragedy', label: 'Tragedy', options: { section: 'tragedy', page: 1 } },
    { id: 'transmigration', label: 'Transmigration', options: { section: 'transmigration', page: 1 } },
    { id: 'vampires', label: 'Vampires', options: { section: 'vampires', page: 1 } },
    { id: 'villainess', label: 'Villainess', options: { section: 'villainess', page: 1 } },
    { id: 'webtoons', label: 'Webtoons', options: { section: 'webtoons', page: 1 } },
    { id: 'yaoi', label: 'Yaoi', options: { section: 'yaoi', page: 1 } },
    { id: 'yuri', label: 'Yuri', options: { section: 'yuri', page: 1 } }
  ];
  function getHomeSections() { return HOME_SECTIONS; }
  function homeUrl(options) {
    var o = options || {}, section = String(o.section || 'home'), page = Math.max(1, Number(o.page) || 1);
    if (section === 'home') return BASE;
    if (section === 'newest' || section === 'latest' || section === 'top_read') {
      var slug = section === 'newest' ? 'new-manga' : (section === 'latest' ? 'latest-manga' : 'hot-manga');
      return BASE + '/manga-list/' + slug + '?page=' + page;
    }
    if (section === 'all' || section === 'completed' || section === 'ongoing') {
      var state = section === 'completed' ? 'completed' : (section === 'ongoing' ? 'ongoing' : 'all');
      return BASE + '/genre/all?type=latest&state=' + state + '&page=' + page;
    }
    var known = HOME_SECTIONS.some(function (s) { return s.id === section && s.id !== 'home'; });
    if (!known) throw new Error('Unknown home section: ' + section);
    return BASE + '/genre/' + encodeURIComponent(section) + '?page=' + page;
  }
  function scrapeHome(options) {
    var url;
    try { url = homeUrl(options); } catch (e) { return Promise.resolve(fail(e)); }
    return documentFor(url).then(function (x) { return ok({ contentType: 'image', items: mangaAnchors(x.doc) }); }).catch(function (e) { return fail(e); });
  }
  function scrapeSearch(query, page) {
    var q = String(query || '').trim();
    if (!q) return scrapeHome();
    var url = BASE + '/search/story/' + encodeURIComponent(q);
    if (page && Number(page) > 1) url += '?page=' + encodeURIComponent(Number(page));
    return documentFor(url).then(function (x) {
      var items = mangaAnchors(x.doc);
      if (!items.length) return fail('Search returned no readable manga results');
      return ok({ contentType: 'image', items: items });
    }).catch(function (e) { return fail(e); });
  }
  function scrapeDetails(url) {
    return documentFor(absolute(url)).then(function (x) {
      var d = x.doc, title = text(d.querySelector('h1')) || (d.querySelector('meta[property="og:title"]') && attr(d.querySelector('meta[property="og:title"]'), 'content')) || '';
      var desc = d.querySelector('meta[property="og:description"]');
      var cover = d.querySelector('meta[property="og:image"]');
      var info = { title: title, url: absolute(url), cover: cover ? attr(cover, 'content') : '', description: desc ? attr(desc, 'content') : '', contentType: 'image', chapters: [] };
      Array.prototype.forEach.call(d.querySelectorAll('a[href*="/manga/"][href*="/chapter-"]'), function (a) {
        info.chapters.push({ title: text(a), url: absolute(attr(a, 'href')) });
      });
      var metaRows = d.querySelectorAll('meta[name="description"]');
      if (metaRows.length && !info.description) info.description = attr(metaRows[0], 'content');
      return ok(info);
    }).catch(function (e) { return fail(e); });
  }
  function scrapeChapters(url) {
    return documentFor(absolute(url)).then(function (x) {
      var box = x.doc.getElementById('chapter-list-container');
      if (!box) return fail('Chapter list container was not found');
      var slug = attr(box, 'data-comic-slug');
      var api = attr(box, 'data-api-url').replace('__SLUG__', encodeURIComponent(slug));
      if (!api || api.indexOf('/api/manga/') < 0) return fail('Public chapter API URL missing');
      return get(api).then(function (raw) {
        var body = typeof raw === 'string' ? raw : (raw && (raw.body || raw.data || raw.text)) || raw;
        var payload = typeof body === 'string' ? JSON.parse(body) : body;
        var list = payload && payload.data && payload.data.chapters;
        if (!Array.isArray(list)) throw new Error('Unexpected public chapter API response');
        return ok({ contentType: 'image', chapters: list.map(function (c) {
          return { title: c.chapter_name || '', url: BASE + '/manga/' + encodeURIComponent(slug) + '/' + encodeURIComponent(c.chapter_slug || ''), chapter: c.chapter_num, updatedAt: c.updated_at || '', views: c.view };
        }) });
      });
    }).catch(function (e) { return fail(e); });
  }
  function scrapePages(url) {
    return documentFor(absolute(url)).then(function (x) {
      var imgs = x.doc.querySelectorAll('.container-chapter-reader img');
      var pages = [];
      Array.prototype.forEach.call(imgs, function (img) {
        var src = attr(img, 'data-src') || attr(img, 'src');
        if (src) pages.push({ url: absolute(src), title: attr(img, 'alt') || attr(img, 'title') || '' });
      });
      if (!pages.length) return fail('No chapter page images found in public HTML');
      return ok({ contentType: 'image', pages: pages });
    }).catch(function (e) { return fail(e); });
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
