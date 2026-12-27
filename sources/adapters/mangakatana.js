var Scraper = (function(){
  var BASE = "https://mangakatana.com";
  var HEADERS = JSON.stringify({"User-Agent":"Mozilla/5.0","Accept":"text/html"});
  function ok(data){ return {success:true,data:data}; }
  function fail(error){ return {success:false,error:String(error)}; }
  function text(el){ return el ? (el.textContent || "").replace(/\s+/g," ").trim() : ""; }
  function abs(url){ try { return new URL(url,BASE).href; } catch(e) { return url || ""; } }
  function getHtml(url){
    var raw = window.HikariBridge.nativeHttpGet(url, HEADERS);
    if (typeof raw === "string") return raw;
    if (raw && typeof raw.body === "string") return raw.body;
    if (raw && typeof raw.data === "string") return raw.data;
    throw new Error("تعذر قراءة استجابة HTML العامة");
  }
  function doc(url){ return new DOMParser().parseFromString(getHtml(url),"text/html"); }
  function card(item){
    var a=item.querySelector(".text h3.title a, .title a");
    var cover=item.querySelector(".wrap_img img");
    var summary=item.querySelector(".summary");
    var status=item.querySelector(".status");
    return {title:text(a),url:a?abs(a.getAttribute("href")):"",cover:cover?abs(cover.getAttribute("src")||cover.getAttribute("lazy-src")):"",status:text(status),summary:text(summary),chapters:Array.prototype.map.call(item.querySelectorAll(".chapter a"),function(x){return {title:text(x),url:abs(x.getAttribute("href"))};})};
  }
  function cards(url){ var d=doc(url); return Array.prototype.map.call(d.querySelectorAll(".item"),card).filter(function(x){return x.title&&x.url;}); }
  var HOME_SECTIONS = [
    {id:"home",label:"الرئيسية",options:{section:"home"}},
    {id:"latest",label:"الأحدث",options:{section:"latest"}},
    {id:"genre-4-koma",label:"4 koma",options:{section:"genre-4-koma"}},
    {id:"genre-action",label:"Action",options:{section:"genre-action"}},
    {id:"genre-adult",label:"Adult",options:{section:"genre-adult"}},
    {id:"genre-adventure",label:"Adventure",options:{section:"genre-adventure"}},
    {id:"genre-artbook",label:"Artbook",options:{section:"genre-artbook"}},
    {id:"genre-award-winning",label:"Award winning",options:{section:"genre-award-winning"}},
    {id:"genre-comedy",label:"Comedy",options:{section:"genre-comedy"}},
    {id:"genre-cooking",label:"Cooking",options:{section:"genre-cooking"}},
    {id:"genre-doujinshi",label:"Doujinshi",options:{section:"genre-doujinshi"}},
    {id:"genre-drama",label:"Drama",options:{section:"genre-drama"}},
    {id:"genre-ecchi",label:"Ecchi",options:{section:"genre-ecchi"}},
    {id:"genre-erotica",label:"Erotica",options:{section:"genre-erotica"}},
    {id:"genre-fantasy",label:"Fantasy",options:{section:"genre-fantasy"}},
    {id:"genre-gender-bender",label:"Gender Bender",options:{section:"genre-gender-bender"}},
    {id:"genre-gore",label:"Gore",options:{section:"genre-gore"}},
    {id:"genre-harem",label:"Harem",options:{section:"genre-harem"}},
    {id:"genre-historical",label:"Historical",options:{section:"genre-historical"}},
    {id:"genre-horror",label:"Horror",options:{section:"genre-horror"}},
    {id:"genre-isekai",label:"Isekai",options:{section:"genre-isekai"}},
    {id:"genre-josei",label:"Josei",options:{section:"genre-josei"}},
    {id:"genre-manhua",label:"Manhua",options:{section:"genre-manhua"}},
    {id:"genre-manhwa",label:"Manhwa",options:{section:"genre-manhwa"}},
    {id:"genre-martial-arts",label:"Martial Arts",options:{section:"genre-martial-arts"}},
    {id:"genre-mecha",label:"Mecha",options:{section:"genre-mecha"}},
    {id:"genre-medical",label:"Medical",options:{section:"genre-medical"}},
    {id:"genre-music",label:"Music",options:{section:"genre-music"}},
    {id:"genre-mystery",label:"Mystery",options:{section:"genre-mystery"}},
    {id:"genre-one-shot",label:"One shot",options:{section:"genre-one-shot"}},
    {id:"genre-overpowered-mc",label:"Overpowered MC",options:{section:"genre-overpowered-mc"}},
    {id:"genre-psychological",label:"Psychological",options:{section:"genre-psychological"}},
    {id:"genre-reincarnation",label:"Reincarnation",options:{section:"genre-reincarnation"}},
    {id:"genre-romance",label:"Romance",options:{section:"genre-romance"}},
    {id:"genre-school-life",label:"School Life",options:{section:"genre-school-life"}},
    {id:"genre-sci-fi",label:"Sci-fi",options:{section:"genre-sci-fi"}},
    {id:"genre-seinen",label:"Seinen",options:{section:"genre-seinen"}},
    {id:"genre-sexual-violence",label:"Sexual violence",options:{section:"genre-sexual-violence"}},
    {id:"genre-shoujo",label:"Shoujo",options:{section:"genre-shoujo"}},
    {id:"genre-shoujo-ai",label:"Shoujo Ai",options:{section:"genre-shoujo-ai"}},
    {id:"genre-shounen",label:"Shounen",options:{section:"genre-shounen"}},
    {id:"genre-shounen-ai",label:"Shounen Ai",options:{section:"genre-shounen-ai"}},
    {id:"genre-slice-of-life",label:"Slice of Life",options:{section:"genre-slice-of-life"}},
    {id:"genre-sports",label:"Sports",options:{section:"genre-sports"}},
    {id:"genre-super-power",label:"Super power",options:{section:"genre-super-power"}},
    {id:"genre-supernatural",label:"Supernatural",options:{section:"genre-supernatural"}},
    {id:"genre-survival",label:"Survival",options:{section:"genre-survival"}},
    {id:"genre-time-travel",label:"Time Travel",options:{section:"genre-time-travel"}},
    {id:"genre-tragedy",label:"Tragedy",options:{section:"genre-tragedy"}},
    {id:"genre-webtoon",label:"Webtoon",options:{section:"genre-webtoon"}},
    {id:"genre-yaoi",label:"Yaoi",options:{section:"genre-yaoi"}},
    {id:"genre-yuri",label:"Yuri",options:{section:"genre-yuri"}}
  ];
  function getHomeSections(){ return HOME_SECTIONS; }
  function homeUrl(options){
    options=options||{};
    var page=options.page==null?1:Number(options.page);
    if(page!==1) throw new Error("صيغة صفحات الترقيم لم يتم التحقق منها؛ المتاح حاليًا الصفحة الأولى فقط");
    var section=options.section||"home";
    if(section==="home") return BASE+"/";
    if(section==="latest") return BASE+"/latest";
    if(section.indexOf("genre-")===0) return BASE+"/genre/"+section.slice(6);
    throw new Error("قسم القائمة غير معروف");
  }
  function scrapeHome(options){ try{return ok(cards(homeUrl(options)));}catch(e){return fail(e.message);} }
  function scrapeSearch(query){ try{if(!query)return fail("أدخل عبارة البحث"); return ok(cards(BASE+"/?search="+encodeURIComponent(query)));}catch(e){return fail(e.message);} }
  function scrapeDetails(url){
    try{
      var d=doc(abs(url)); var title=text(d.querySelector("h1"));
      var description=d.querySelector(".desc");
      var items=Array.prototype.map.call(d.querySelectorAll("table tr"),function(tr){var a=tr.querySelector("a[href]");return a?{title:text(a),url:abs(a.getAttribute("href")),date:text(tr.querySelector("td:last-child"))}:null;}).filter(Boolean);
      var cover=d.querySelector(".cover img, .media .wrap_img img");
      if(!title) title=text(d.querySelector(".title"));
      if(!title)return fail("لم يعثر على عنوان السلسلة في صفحة التفاصيل");
      var author=Array.prototype.map.call(d.querySelectorAll("a[href*='/author/']"),text).filter(Boolean);
      var genres=Array.prototype.map.call(d.querySelectorAll("a[href*='/genre/']"),text).filter(Boolean);
      return ok({contentType:"image",title:title,url:abs(url),cover:cover?abs(cover.getAttribute("src")||cover.getAttribute("lazy-src")):"",description:text(description),authors:author,genres:genres,status:text(d.querySelector(".status")),chapters:items});
    }catch(e){return fail(e.message);}
  }
  function scrapeChapters(url){
    try{var d=doc(abs(url));var rows=Array.prototype.map.call(d.querySelectorAll("table tr"),function(tr){var a=tr.querySelector("a[href]");return a?{title:text(a),url:abs(a.getAttribute("href")),date:text(tr.querySelector("td:last-child"))}:null;}).filter(Boolean);if(!rows.length)return fail("لم يعثر على قائمة الفصول المطابقة في صفحة التفاصيل");return ok({contentType:"image",chapters:rows});}catch(e){return fail(e.message);}
  }
  function scrapePages(url){
    try{var d=doc(abs(url));var imgs=Array.prototype.map.call(d.querySelectorAll("#imgs .wrap_img img"),function(img){var src=img.getAttribute("src")||img.getAttribute("data-src")||img.getAttribute("lazy-src");return src&&src!=="#"?{url:abs(src),index:img.parentElement&&img.parentElement.id||""}:null;}).filter(Boolean);if(!imgs.length)return fail("صفحة الفصل العامة تعرض عناصر #imgs و#pageN لكن عناوين الصور غير موجودة في HTML المستلم؛ لم يتم تخمين روابطها أو محاولة تجاوز آلية التحميل.");return ok({contentType:"image",pages:imgs});}catch(e){return fail(e.message);}
  }
  return {scrapeHome:scrapeHome,getHomeSections:getHomeSections,scrapeSearch:scrapeSearch,scrapeDetails:scrapeDetails,scrapeChapters:scrapeChapters,scrapePages:scrapePages};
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
