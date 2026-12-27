var Scraper = (function(){
  var BASE = "https://onma.me";
  function ok(data){ return {success:true,data:data}; }
  function fail(e){ return {success:false,error:String(e && e.message ? e.message : e)}; }
  function get(url){
    try {
      var raw = window.HikariBridge.nativeHttpGet(url, "{}");
      if (raw && typeof raw === "object") return raw;
      return String(raw);
    } catch(e) { throw e; }
  }
  function text(el){ return (el && el.textContent ? el.textContent : "").replace(/\s+/g," ").trim(); }
  function absolute(href){ try { return new URL(href, BASE).href; } catch(e) { return href; } }
  function html(url){
    var raw = get(url);
    if (typeof raw !== "string") raw = JSON.stringify(raw);
    return new DOMParser().parseFromString(raw,"text/html");
  }
  function mangaLinks(doc){
    var out=[], seen={};
    Array.prototype.forEach.call(doc.querySelectorAll('a[href*="/manga/"]'),function(a){
      var href=absolute(a.getAttribute("href")), label=text(a);
      if (!label || href.indexOf(BASE+"/manga/")!==0) return;
      if (/^https:\/\/onma\.me\/manga\/[^/]+\/?$/.test(href) && !seen[href]) {
        seen[href]=true; out.push({title:label,url:href,contentType:"image"});
      }
    });
    return out;
  }
  var HOME_SECTIONS = [
    {id:"all",label:"قائمة المانجا",options:{section:"all"}},
    {id:"action",label:"أكشن",options:{section:"category",cat:1}},
    {id:"adventure",label:"مغامرة",options:{section:"category",cat:2}},
    {id:"comedy",label:"كوميدي",options:{section:"category",cat:3}},
    {id:"demons",label:"شياطين",options:{section:"category",cat:4}},
    {id:"drama",label:"دراما",options:{section:"category",cat:5}},
    {id:"ecchi",label:"إيتشي",options:{section:"category",cat:6}},
    {id:"fantasy",label:"خيال",options:{section:"category",cat:7}},
    {id:"sexual-deviation",label:"انحراف جنسي",options:{section:"category",cat:8}},
    {id:"harem",label:"حريم",options:{section:"category",cat:9}},
    {id:"historical",label:"تاريخي",options:{section:"category",cat:10}},
    {id:"horror",label:"رعب",options:{section:"category",cat:11}},
    {id:"josei",label:"جوسي",options:{section:"category",cat:12}},
    {id:"martial-arts",label:"فنون قتالية",options:{section:"category",cat:13}},
    {id:"mature",label:"ناضج",options:{section:"category",cat:14}},
    {id:"mecha",label:"ميكا",options:{section:"category",cat:15}},
    {id:"mystery",label:"غموض",options:{section:"category",cat:16}},
    {id:"one-shot",label:"وان شوت",options:{section:"category",cat:17}},
    {id:"psychological",label:"نفسي",options:{section:"category",cat:18}},
    {id:"romance",label:"رومنسي",options:{section:"category",cat:19}},
    {id:"school-life",label:"حياة مدرسية",options:{section:"category",cat:20}},
    {id:"sci-fi",label:"خيال علمي",options:{section:"category",cat:21}},
    {id:"seinen",label:"سينين",options:{section:"category",cat:22}},
    {id:"shoujo",label:"شوجو",options:{section:"category",cat:23}},
    {id:"shoujo-ai",label:"شوجو أي",options:{section:"category",cat:24}},
    {id:"shounen",label:"شونين",options:{section:"category",cat:25}},
    {id:"shounen-ai",label:"شونين أي",options:{section:"category",cat:26}},
    {id:"slice-of-life",label:"شريحة من الحياة",options:{section:"category",cat:27}},
    {id:"sports",label:"رياضة",options:{section:"category",cat:28}},
    {id:"supernatural",label:"خارق للطبيعة",options:{section:"category",cat:29}},
    {id:"tragedy",label:"مأساة",options:{section:"category",cat:30}},
    {id:"vampires",label:"مصاصي الدماء",options:{section:"category",cat:31}},
    {id:"magic",label:"سحر",options:{section:"category",cat:32}},
    {id:"webtoon",label:"ويب تون",options:{section:"category",cat:35}},
    {id:"doujinshi",label:"دوجينشي",options:{section:"category",cat:36}},
    {id:"alphabet-other",label:"#",options:{section:"alpha",alpha:"Other"}},
    {id:"alphabet-a",label:"A",options:{section:"alpha",alpha:"A"}},
    {id:"alphabet-b",label:"B",options:{section:"alpha",alpha:"B"}},
    {id:"alphabet-c",label:"C",options:{section:"alpha",alpha:"C"}},
    {id:"alphabet-d",label:"D",options:{section:"alpha",alpha:"D"}},
    {id:"alphabet-e",label:"E",options:{section:"alpha",alpha:"E"}},
    {id:"alphabet-f",label:"F",options:{section:"alpha",alpha:"F"}},
    {id:"alphabet-g",label:"G",options:{section:"alpha",alpha:"G"}},
    {id:"alphabet-h",label:"H",options:{section:"alpha",alpha:"H"}},
    {id:"alphabet-i",label:"I",options:{section:"alpha",alpha:"I"}},
    {id:"alphabet-j",label:"J",options:{section:"alpha",alpha:"J"}},
    {id:"alphabet-k",label:"K",options:{section:"alpha",alpha:"K"}},
    {id:"alphabet-l",label:"L",options:{section:"alpha",alpha:"L"}},
    {id:"alphabet-m",label:"M",options:{section:"alpha",alpha:"M"}},
    {id:"alphabet-n",label:"N",options:{section:"alpha",alpha:"N"}},
    {id:"alphabet-o",label:"O",options:{section:"alpha",alpha:"O"}},
    {id:"alphabet-p",label:"P",options:{section:"alpha",alpha:"P"}},
    {id:"alphabet-q",label:"Q",options:{section:"alpha",alpha:"Q"}},
    {id:"alphabet-r",label:"R",options:{section:"alpha",alpha:"R"}},
    {id:"alphabet-s",label:"S",options:{section:"alpha",alpha:"S"}},
    {id:"alphabet-t",label:"T",options:{section:"alpha",alpha:"T"}},
    {id:"alphabet-u",label:"U",options:{section:"alpha",alpha:"U"}},
    {id:"alphabet-v",label:"V",options:{section:"alpha",alpha:"V"}},
    {id:"alphabet-w",label:"W",options:{section:"alpha",alpha:"W"}},
    {id:"alphabet-x",label:"X",options:{section:"alpha",alpha:"X"}},
    {id:"alphabet-y",label:"Y",options:{section:"alpha",alpha:"Y"}},
    {id:"alphabet-z",label:"Z",options:{section:"alpha",alpha:"Z"}},
  ];
  function getHomeSections(){ return HOME_SECTIONS.map(function(x){ return {id:x.id,label:x.label,options:Object.assign({},x.options)}; }); }
  function scrapeHome(options){
    try {
      options=options||{};
      var section=options.section||"home", url;
      if (section==="home") url=BASE+"/";
      else if (section==="all") url=BASE+"/manga-list";
      else if (section==="category") {
        var cat=Number(options.cat);
        if (!cat || [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,35,36].indexOf(cat)<0) throw new Error("Unknown verified category");
        url=BASE+"/manga-list?cat="+cat;
      } else if (section==="alpha") {
        var alpha=String(options.alpha||"");
        if (alpha!=="Other" && !/^[A-Z]$/.test(alpha)) throw new Error("Unknown verified alphabet filter");
        url=BASE+"/manga-list?alpha="+encodeURIComponent(alpha);
      } else throw new Error("Unknown section");
      if (section!=="home" && options.page!==undefined) {
        var page=Number(options.page);
        if (!Number.isInteger(page)||page<1) throw new Error("Invalid page");
        url+=(url.indexOf("?")>=0?"&":"?")+"page="+page;
      }
      var d=html(url); return ok({contentType:"image",items:mangaLinks(d)});
    } catch(e){return fail(e);}
  }
  function scrapeSearch(query){
    try {
      var q=encodeURIComponent(query||"");
      var raw=get(BASE+"/search?q="+q), data=typeof raw==="string"?JSON.parse(raw):raw;
      var arr=data && data.suggestions ? data.suggestions : [];
      return ok({contentType:"image",items:arr.map(function(x){return {title:x.value,url:BASE+"/manga/"+x.data};})});
    } catch(e){return fail(e);}
  }
  function scrapeDetails(url){
    try {
      var d=html(url), title=(d.querySelector("h1")&&text(d.querySelector("h1")))||text(d.querySelector("title"));
      var chapters=[];
      Array.prototype.forEach.call(d.querySelectorAll('a[href*="/manga/"]'),function(a){var h=absolute(a.getAttribute("href")); if (/\/manga\/[^/]+\/[^/]+\/?$/.test(h)) chapters.push({title:text(a),url:h});});
      var desc=d.querySelector('meta[name="description"]');
      return ok({contentType:"image",title:title,url:url,description:desc?desc.getAttribute("content"):"",chapters:chapters});
    } catch(e){return fail(e);}
  }
  function scrapeChapters(url){
    try {
      var d=html(url), items=[];
      Array.prototype.forEach.call(d.querySelectorAll('a[href*="/manga/"]'),function(a){var h=absolute(a.getAttribute("href")); if (/\/manga\/[^/]+\/[^/]+\/?$/.test(h)) items.push({title:text(a),url:h});});
      return ok({contentType:"image",items:items});
    } catch(e){return fail(e);}
  }
  function scrapePages(url){
    try {
      var d=html(url), items=[];
      Array.prototype.forEach.call(d.querySelectorAll('img[data-src], img[src]'),function(img){
        var src=img.getAttribute("data-src")||img.getAttribute("src")||"";
        if (/\/uploads\/manga\/.*\/chapters\//.test(src)) items.push({url:absolute(src.trim()),title:img.getAttribute("alt")||""});
      });
      return ok({contentType:"image",pages:items});
    } catch(e){return fail(e);}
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
