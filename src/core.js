var JCore = (function () {
  'use strict';
  /* ---------- text helpers ---------- */
  var WAKE = /\b(?:(?:hey|ok|okay|hi|yo|oi)\s+)?(?:jarvis|jarvas|jarves|jervis|javis|jarbis|charvis|garvis|jarvi)\b[\s,.!?:;-]*/i;

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[‘’`]/g, "'")
      .replace(/(\p{L})-(?=\p{L})/gu, '$1 ')
      .replace(/[^\p{L}\p{N}\s'+\-*/^%.:,()?!=x×÷]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function findWake(text) {
    var t = String(text || '');
    var m = t.match(WAKE);
    if (!m) return { found: false, rest: t.trim() };
    var rest = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length))
      .replace(/^[\s,.!?:;-]+|[\s,.!?:;-]+$/g, '')
      .replace(/\s+/g, ' ');
    return { found: true, rest: rest };
  }

  /* ---------- number words ---------- */
  var SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  var TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  var SCALE = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };

  function isNumWord(w) { return w in SMALL || w in TENS || w in SCALE; }

  function wordsToNum(s) {
    var toks = String(s).split(' ');
    var out = [];
    var total = 0, cur = 0, seen = false, dec = '';
    function flush() {
      if (seen) out.push(String(total + cur) + (dec ? '.' + dec : ''));
      total = 0; cur = 0; seen = false; dec = '';
    }
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i];
      if (w in SMALL) {
        if (dec !== '' || (seen && toks[i - 1] === 'point')) { dec += String(SMALL[w]); continue; }
        if (seen && cur % 10 === 0 && cur >= 20 && SMALL[w] < 10) { cur += SMALL[w]; continue; }
        if (seen && cur !== 0 && !(cur % 100 === 0 && cur >= 100)) { flush(); }
        cur += SMALL[w]; seen = true;
      } else if (w in TENS) {
        if (seen && cur !== 0 && cur % 100 !== 0) { flush(); }
        cur += TENS[w]; seen = true;
      } else if (w in SCALE) {
        if (!seen) { cur = 1; seen = true; }
        if (w === 'hundred') { cur = (cur || 1) * 100; }
        else { total += (cur || 1) * SCALE[w]; cur = 0; }
      } else if (w === 'point' && seen && i + 1 < toks.length && toks[i + 1] in SMALL) {
        // decimal part follows
      } else if (w === 'and' && seen && i + 1 < toks.length && isNumWord(toks[i + 1]) && toks[i - 1] in SCALE) {
        // "one hundred and five"
      } else if (/^\d+(\.\d+)?$/.test(w) && seen && i > 0 && toks[i - 1] in SCALE) {
        cur += parseFloat(w);
      } else {
        flush();
        out.push(w);
      }
    }
    flush();
    return out.join(' ');
  }

  /* ---------- safe maths ---------- */
  function toMathExpr(s) {
    var x = ' ' + wordsToNum(norm(s)) + ' ';
    var reps = [
      [/(\d),(\d{3})\b/g, '$1$2'],
      [/^\s*(?:hey |ok |okay )?(?:what'?s|what is|whats|calculate|compute|evaluate|solve|work out|how much is|tell me|can you calculate|please calculate)\s+/g, ' '],
      [/\bthe (?:answer|result|value) (?:of|to)\b/g, ' '],
      [/\b(?:equals?|equal to|is equal to)\s*\??\s*$/g, ' '],
      [/\bsquare root of\b|\bsquare root\b|\broot of\b/g, ' sqrt '],
      [/\bcube root of\b/g, ' cbrt '],
      [/\b(?:to the power of|raised to the power of|raised to the|raised to|to the power|power of|power)\b/g, ' ^ '],
      [/\bsquared\b/g, ' ^ 2 '],
      [/\bcubed\b/g, ' ^ 3 '],
      [/\b(?:multiplied by|multiply by|times|into)\b/g, ' * '],
      [/(\d)\s*[x×]\s*(?=\d|\()/g, '$1 * '],
      [/\b(?:divided by|divide by|over)\b/g, ' / '],
      [/÷/g, ' / '],
      [/\bplus\b|\badd\b/g, ' + '],
      [/\bminus\b|\bsubtract\b|\btake away\b/g, ' - '],
      [/\bnegative\b/g, ' - '],
      [/(?:\s%|\bpercent|\bper cent)\s+of\b/g, ' / 100 * '],
      [/%\s+of\b/g, ' / 100 * '],
      [/\bpercent\b|\bper cent\b/g, ' / 100 '],
      [/(\d)\s*%/g, '$1 / 100 '],
      [/\bmod(?:ulo)?\b/g, ' mod '],
      [/\b(sin|sine|cos|cosine|tan|tangent|log|ln|abs|absolute value)\s+of\b/g, ' $1 '],
      [/\bsine\b/g, ' sin '], [/\bcosine\b/g, ' cos '], [/\btangent\b/g, ' tan '], [/\babsolute value\b/g, ' abs '],
      [/\bnatural log\b/g, ' ln '],
      [/\bfactorial of (\d+)\b/g, ' fact $1 '],
      [/(\d+) factorial\b/g, ' fact $1 '],
      [/\bopen (?:bracket|parenthesis)\b/g, ' ( '],
      [/\bclose (?:bracket|parenthesis)\b/g, ' ) '],
      [/\bdegrees?\b/g, ' '],
      [/[?!=]/g, ' ']
    ];
    for (var i = 0; i < reps.length; i++) x = x.replace(reps[i][0], reps[i][1]);
    return x.replace(/\s+/g, ' ').trim();
  }

  function tokenize(x) {
    var toks = [], i = 0;
    while (i < x.length) {
      var c = x[i];
      if (c === ' ') { i++; continue; }
      var m = /^(\d+(?:\.\d+)?|\.\d+)/.exec(x.slice(i));
      if (m) { toks.push({ t: 'n', v: parseFloat(m[1]) }); i += m[1].length; continue; }
      m = /^(sqrt|cbrt|sin|cos|tan|log|ln|abs|fact|mod|pi|e)\b/.exec(x.slice(i));
      if (m) { toks.push({ t: m[1] === 'pi' || m[1] === 'e' ? 'n' : (m[1] === 'mod' ? 'op' : 'f'), v: m[1] === 'pi' ? Math.PI : m[1] === 'e' ? Math.E : m[1] }); i += m[1].length; continue; }
      if ('+-*/^()'.indexOf(c) >= 0) { toks.push({ t: c === '(' || c === ')' ? c : 'op', v: c }); i++; continue; }
      return null;
    }
    return toks;
  }

  function fact(n) { if (n < 0 || n > 170 || n % 1) return NaN; var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
  var D2R = Math.PI / 180;
  var FN = {
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, fact: fact,
    sin: function (d) { return +Math.sin(d * D2R).toFixed(12); },
    cos: function (d) { return +Math.cos(d * D2R).toFixed(12); },
    tan: function (d) { return +Math.tan(d * D2R).toFixed(12); }
  };

  function evaluate(toks) {
    var p = 0;
    function peek() { return toks[p]; }
    function expr() {
      var v = term();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var o = toks[p++].v, r = term(); v = o === '+' ? v + r : v - r;
      }
      return v;
    }
    function term() {
      var v = unary();
      while (peek() && ((peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === 'mod')) || peek().t === '(' || peek().t === 'f')) {
        var o = peek().t === 'op' ? toks[p++].v : '*';
        var r = unary();
        v = o === '*' ? v * r : o === '/' ? v / r : ((v % r) + r) % r;
      }
      return v;
    }
    function unary() {
      if (peek() && peek().t === 'op' && (peek().v === '-' || peek().v === '+')) { var o = toks[p++].v; var v = unary(); return o === '-' ? -v : v; }
      return power();
    }
    function power() {
      var b = atom();
      if (peek() && peek().t === 'op' && peek().v === '^') { p++; var e = unary(); return Math.pow(b, e); }
      return b;
    }
    function atom() {
      var k = toks[p++];
      if (!k) throw new Error('end');
      if (k.t === 'n') return k.v;
      if (k.t === '(') { var v = expr(); if (!peek() || peek().t !== ')') throw new Error('paren'); p++; return v; }
      if (k.t === 'f') { return FN[k.v](unary()); }
      throw new Error('tok');
    }
    var v = expr();
    if (p !== toks.length) throw new Error('trail');
    return v;
  }

  function calc(s) {
    var x = toMathExpr(s);
    var toks = tokenize(x);
    if (!toks || !toks.length) return null;
    var hasNum = toks.some(function (k) { return k.t === 'n'; });
    var hasOp = toks.some(function (k) { return k.t === 'op' || k.t === 'f'; });
    if (!hasNum || !hasOp) return null;
    try { var v = evaluate(toks); return { expr: x, value: v }; } catch (e) { return null; }
  }

  function fmtNum(v) {
    if (!isFinite(v)) return isNaN(v) ? 'undefined' : (v > 0 ? 'infinity' : 'negative infinity');
    var r = Math.abs(v) >= 1e15 || (Math.abs(v) < 1e-6 && v !== 0) ? v.toPrecision(6) : String(+v.toPrecision(12));
    if (/e/.test(r)) return r.replace('e+', ' times ten to the ').replace('e-', ' times ten to the minus ');
    var parts = r.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (parts[1] && parts[1].length > 6) parts[1] = parts[1].slice(0, 6).replace(/0+$/, '');
    return parts[1] ? parts[0] + '.' + parts[1] : parts[0];
  }

  /* ---------- durations & clock times ---------- */
  function parseDuration(s) {
    var x = ' ' + wordsToNum(norm(s)) + ' ';
    x = x.replace(/\ban? hour and an? half\b/g, '90 minutes')
      .replace(/\ban? minute and an? half\b/g, '90 seconds')
      .replace(/\bhalf an? hour\b/g, '30 minutes')
      .replace(/\bhalf an? minute\b/g, '30 seconds')
      .replace(/\ba quarter of an hour\b|\bquarter of an hour\b|\bquarter hour\b/g, '15 minutes')
      .replace(/\ba couple (?:of )?(seconds|minutes|hours)\b/g, '2 $1')
      .replace(/\ba few (seconds|minutes|hours)\b/g, '3 $1')
      .replace(/\b(?:a|an|one) (second|minute|hour)\b/g, '1 $1')
      .replace(/(\d+) and a half (hours?|minutes?)/g, function (m, n, u) { return (parseFloat(n) + 0.5) + ' ' + u; });
    var re = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/g, m, total = 0, found = false;
    while ((m = re.exec(x))) {
      var n = parseFloat(m[1]), u = m[2][0];
      total += u === 'h' ? n * 3600 : u === 'm' ? n * 60 : n;
      found = true;
    }
    return found && total > 0 ? Math.round(total) : null;
  }

  function parseClock(s, now) {
    now = now || new Date();
    var x = norm(s).replace(/\./g, '');
    x = wordsToNum(x);
    var m = /\b(?:at|for|by|until)\s+(\d{1,2})(?:[:\s](\d{2}))?\s*(am|pm|a m|p m|in the morning|in the evening|in the afternoon|at night|tonight|o'?clock)?\b/.exec(x);
    if (!m) return null;
    var h = parseInt(m[1], 10), min = m[2] ? parseInt(m[2], 10) : 0, ap = (m[3] || '').replace(/\s/g, '');
    if (h > 23 || min > 59) return null;
    if (/^(pm|intheevening|intheafternoon|atnight|tonight)$/.test(ap) && h < 12) h += 12;
    if (/^(am|inthemorning)$/.test(ap) && h === 12) h = 0;
    var d = new Date(now.getTime());
    d.setHours(h, min, 0, 0);
    if (!ap || /^o'?clock$/.test(ap)) {
      // ambiguous 12-hour time: choose the next occurrence
      if (h <= 12 && d <= now) { var d2 = new Date(d.getTime() + 12 * 3600e3); if (d2 > now && h < 12) d = d2; }
    }
    if (d <= now) d = new Date(d.getTime() + 24 * 3600e3);
    return d;
  }

  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60, out = [];
    if (h) out.push(h + (h === 1 ? ' hour' : ' hours'));
    if (m) out.push(m + (m === 1 ? ' minute' : ' minutes'));
    if (s || !out.length) out.push(s + (s === 1 ? ' second' : ' seconds'));
    return out.length > 1 ? out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1] : out[0];
  }

  /* ---------- sites ---------- */
  var SITES = {
    'youtube': 'https://www.youtube.com', 'you tube': 'https://www.youtube.com', 'youtube music': 'https://music.youtube.com',
    'google': 'https://www.google.com', 'gmail': 'https://mail.google.com', 'email': 'https://mail.google.com', 'mail': 'https://mail.google.com',
    'maps': 'https://www.google.com/maps', 'google maps': 'https://www.google.com/maps', 'drive': 'https://drive.google.com', 'google drive': 'https://drive.google.com',
    'docs': 'https://docs.google.com', 'google docs': 'https://docs.google.com', 'sheets': 'https://sheets.google.com', 'calendar': 'https://calendar.google.com', 'google calendar': 'https://calendar.google.com',
    'photos': 'https://photos.google.com', 'translate': 'https://translate.google.com', 'google translate': 'https://translate.google.com', 'news': 'https://news.google.com', 'google news': 'https://news.google.com',
    'github': 'https://github.com', 'git hub': 'https://github.com', 'stack overflow': 'https://stackoverflow.com', 'stackoverflow': 'https://stackoverflow.com',
    'wikipedia': 'https://en.wikipedia.org', 'netflix': 'https://www.netflix.com', 'spotify': 'https://open.spotify.com', 'disney plus': 'https://www.disneyplus.com', 'prime video': 'https://www.primevideo.com',
    'whatsapp': 'https://web.whatsapp.com', 'whats app': 'https://web.whatsapp.com', 'telegram': 'https://web.telegram.org', 'messenger': 'https://www.messenger.com',
    'facebook': 'https://www.facebook.com', 'instagram': 'https://www.instagram.com', 'twitter': 'https://x.com', 'x': 'https://x.com', 'threads': 'https://www.threads.net',
    'reddit': 'https://www.reddit.com', 'tiktok': 'https://www.tiktok.com', 'tik tok': 'https://www.tiktok.com', 'twitch': 'https://www.twitch.tv', 'discord': 'https://discord.com/app',
    'linkedin': 'https://www.linkedin.com', 'linked in': 'https://www.linkedin.com', 'pinterest': 'https://www.pinterest.com', 'quora': 'https://www.quora.com',
    'amazon': 'https://www.amazon.com', 'ebay': 'https://www.ebay.com', 'shopee': 'https://shopee.com', 'lazada': 'https://www.lazada.com', 'aliexpress': 'https://www.aliexpress.com',
    'outlook': 'https://outlook.live.com', 'hotmail': 'https://outlook.live.com', 'yahoo': 'https://www.yahoo.com', 'bing': 'https://www.bing.com', 'duckduckgo': 'https://duckduckgo.com',
    'claude': 'https://claude.ai', 'canva': 'https://www.canva.com', 'figma': 'https://www.figma.com', 'notion': 'https://www.notion.so', 'zoom': 'https://zoom.us', 'teams': 'https://teams.microsoft.com',
    'office': 'https://www.office.com', 'onedrive': 'https://onedrive.live.com', 'dropbox': 'https://www.dropbox.com', 'weather': 'https://www.google.com/search?q=weather',
    'nasa': 'https://www.nasa.gov', 'bbc': 'https://www.bbc.com', 'bbc news': 'https://www.bbc.com/news', 'cnn': 'https://www.cnn.com', 'espn': 'https://www.espn.com', 'imdb': 'https://www.imdb.com'
  };

  var PRETTY = { youtube: 'YouTube', youtubemusic: 'YouTube Music', github: 'GitHub', linkedin: 'LinkedIn', tiktok: 'TikTok', whatsapp: 'WhatsApp', stackoverflow: 'Stack Overflow',
    gmail: 'Gmail', email: 'Gmail', mail: 'Gmail', x: 'X', twitter: 'X', ebay: 'eBay', aliexpress: 'AliExpress', duckduckgo: 'DuckDuckGo', onedrive: 'OneDrive', imdb: 'IMDb', nasa: 'NASA', bbc: 'BBC', bbcnews: 'BBC News', cnn: 'CNN', espn: 'ESPN', maps: 'Google Maps' };

  function siteFor(name) {
    var n0 = norm(name).replace(/^(?:the|my)\s+/, '');
    if (SITES[n0]) return { url: SITES[n0], label: PRETTY[n0.replace(/\s+/g, '')] || titleCase(n0) };
    var n = n0.replace(/\s+(?:website|site|app|application|page|homepage|web)$/, '').replace(/\s+dot\s+/g, '.').trim();
    if (!n) return null;
    var compact = n.replace(/\s+/g, '');
    var key = SITES[n] ? n : SITES[compact] ? compact : null;
    if (key) return { url: SITES[key], label: PRETTY[key.replace(/\s+/g, '')] || titleCase(n) };
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(compact)) return { url: 'https://' + compact, label: compact };
    return null;
  }

  function titleCase(s) { return String(s).replace(/\b\p{L}/gu, function (c) { return c.toUpperCase(); }); }

  /* ---------- world clock ---------- */
  var ZONES = {
    'london': 'Europe/London', 'uk': 'Europe/London', 'england': 'Europe/London', 'paris': 'Europe/Paris', 'france': 'Europe/Paris', 'berlin': 'Europe/Berlin', 'germany': 'Europe/Berlin',
    'madrid': 'Europe/Madrid', 'spain': 'Europe/Madrid', 'rome': 'Europe/Rome', 'italy': 'Europe/Rome', 'amsterdam': 'Europe/Amsterdam', 'moscow': 'Europe/Moscow', 'istanbul': 'Europe/Istanbul', 'turkey': 'Europe/Istanbul',
    'new york': 'America/New_York', 'washington': 'America/New_York', 'toronto': 'America/Toronto', 'chicago': 'America/Chicago', 'los angeles': 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', 'california': 'America/Los_Angeles',
    'mexico city': 'America/Mexico_City', 'sao paulo': 'America/Sao_Paulo', 'brazil': 'America/Sao_Paulo', 'buenos aires': 'America/Argentina/Buenos_Aires',
    'tokyo': 'Asia/Tokyo', 'japan': 'Asia/Tokyo', 'seoul': 'Asia/Seoul', 'korea': 'Asia/Seoul', 'beijing': 'Asia/Shanghai', 'shanghai': 'Asia/Shanghai', 'china': 'Asia/Shanghai', 'hong kong': 'Asia/Hong_Kong',
    'singapore': 'Asia/Singapore', 'kuala lumpur': 'Asia/Kuala_Lumpur', 'malaysia': 'Asia/Kuala_Lumpur', 'jakarta': 'Asia/Jakarta', 'indonesia': 'Asia/Jakarta', 'bangkok': 'Asia/Bangkok', 'thailand': 'Asia/Bangkok',
    'manila': 'Asia/Manila', 'philippines': 'Asia/Manila', 'mumbai': 'Asia/Kolkata', 'delhi': 'Asia/Kolkata', 'new delhi': 'Asia/Kolkata', 'india': 'Asia/Kolkata', 'karachi': 'Asia/Karachi', 'pakistan': 'Asia/Karachi', 'dhaka': 'Asia/Dhaka',
    'dubai': 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai', 'riyadh': 'Asia/Riyadh', 'mecca': 'Asia/Riyadh', 'makkah': 'Asia/Riyadh', 'saudi arabia': 'Asia/Riyadh', 'cairo': 'Africa/Cairo', 'egypt': 'Africa/Cairo',
    'lagos': 'Africa/Lagos', 'nairobi': 'Africa/Nairobi', 'johannesburg': 'Africa/Johannesburg', 'sydney': 'Australia/Sydney', 'melbourne': 'Australia/Melbourne', 'perth': 'Australia/Perth', 'auckland': 'Pacific/Auckland', 'new zealand': 'Pacific/Auckland', 'hawaii': 'Pacific/Honolulu'
  };

  /* ---------- command parser ---------- */
  function strip(t) {
    return t.replace(/^(?:please|can you|could you|would you|will you|kindly|i want you to|i'?d like you to|i need you to)\s+/, '')
      .replace(/\s+(?:please|for me|right now|now)$/, '')
      .replace(/^(?:please|can you|could you|would you)\s+/, '')
      .trim();
  }

  function parse(raw) {
    var t = norm(raw).replace(/[.!,]+$/g, '').replace(/\?+$/, '').trim();
    if (!t) return { intent: 'none' };
    t = strip(t);
    var m;

    // leading greeting + more content -> parse the rest
    m = /^(?:hi|hello|hey|hiya|ok|okay|so|um+|uh+|right|alright|good (?:morning|afternoon|evening))\b[\s,]+(.+)$/.exec(t);
    if (m && m[1].split(' ').length >= 2) { var inner = parse(m[1]); if (inner.intent !== 'ask') return inner; }

    if (/^(?:stop|quiet|be quiet|shut up|silence|enough|hush|stop talking|cancel|cancel that|never ?mind|forget it|that'?s enough)$/.test(t)) return { intent: 'stop' };
    if (/\b(?:go to sleep|sleep mode|good ?bye|bye bye|^bye$|stop listening|that'?s all|that will be all|power down|shut down|deactivate|go offline|standby mode|stand by)\b/.test(t)) return { intent: 'sleep' };
    if (/^(?:wake up|are you there|you there|are you awake|are you up|i'?m home|i am home|i'?m back|i am back|daddy'?s home|status)$/.test(t)) return { intent: 'wake' };
    if (/\b(?:what can you do|help me|^help$|list (?:of )?commands|show (?:me )?(?:the )?commands|what are your (?:abilities|functions|features|commands)|your capabilities)\b/.test(t)) return { intent: 'help' };
    if (/\b(?:who are you|what are you|what'?s your name|what is your name|your name|introduce yourself|who made you|who created you|who built you|what does jarvis stand for)\b/.test(t)) return { intent: 'identity' };
    if (/\b(?:how are you|how'?s it going|how do you do|how are things|you okay|how have you been|how you doing)\b/.test(t)) return { intent: 'howareyou' };
    if (/^(?:thanks?|thank you|thank you (?:very|so) much|thanks a lot|cheers|nice work|good job|well done|great job|great work|nice one|awesome|perfect|brilliant|good boy)\b/.test(t)) return { intent: 'thanks' };

    m = /\b(?:call me|my name is|set my name to|change my name to|you can call me)\s+(.+)$/.exec(t);
    if (m) return { intent: 'setname', name: titleCase(m[1].replace(/\s+(?:from now on|instead)$/, '')) };

    // timers & reminders
    if (/\b(?:cancel|stop|delete|remove|clear|kill|end)\b.*\b(?:timers?|reminders?|alarms?|countdowns?)\b/.test(t)) return { intent: 'timer_cancel', all: /\ball\b|\bevery/.test(t) || /s\b/.test(t.match(/\b(?:timers?|reminders?|alarms?|countdowns?)\b/)[0]) };
    if (/\b(?:how much time|how long (?:is )?left|time left|time remaining|what timers|list (?:my |all )?(?:timers|reminders|alarms)|show (?:me )?(?:my |all )?(?:timers|reminders|alarms)|my (?:timers|reminders|alarms)|any (?:timers|reminders))\b/.test(t)) return { intent: 'timer_list' };

    m = /\bremind me (?:in|after) (.+?) (?:to|that|about|of) (.+)$/.exec(t) || null;
    if (m) { var d0 = parseDuration(m[1]); if (d0) return { intent: 'remind', text: m[2], sec: d0 }; }
    m = /\bremind me (?:to |that |about |of )?(.+?)\s+((?:in|after) .+|(?:at|by) .+|tomorrow.*)$/.exec(t);
    if (m) {
      var d1 = /^(?:in|after)/.test(m[2]) ? parseDuration(m[2]) : null;
      var c1 = !d1 ? parseClock(m[2]) : null;
      if (d1) return { intent: 'remind', text: m[1], sec: d1 };
      if (c1) return { intent: 'remind', text: m[1], at: c1.getTime() };
    }
    m = /\b(?:in|after) (.+?),? remind me (?:to |that |about )?(.+)$/.exec(t);
    if (m) { var d2 = parseDuration(m[1]); if (d2) return { intent: 'remind', text: m[2], sec: d2 }; }
    if (/^remind me\b/.test(t)) return { intent: 'remind', text: t.replace(/^remind me (?:to |that |about )?/, ''), sec: null };

    if (/\b(?:timer|countdown|count down|alarm|wake me(?: up)?)\b/.test(t)) {
      var ds = parseDuration(t);
      if (ds) {
        var lab = (/\b(?:for|called|named|labell?ed)\s+(?:the\s+)?([a-z][a-z ]{2,30}?)\s*$/.exec(t) || [])[1];
        if (lab && parseDuration(lab)) lab = null;
        return { intent: 'timer', sec: ds, label: lab || '' };
      }
      var at = parseClock(t);
      if (at) return { intent: 'timer', at: at.getTime(), label: /alarm|wake/.test(t) ? 'Alarm' : '' };
      if (/\b(?:set|start|create|make)\b/.test(t)) return { intent: 'timer', sec: null };
    }
    m = /^(\d+(?:\.\d+)?\s*(?:seconds?|minutes?|hours?|mins?|secs?))(?: timer| countdown)?$/.exec(wordsToNum(t));
    if (m && /timer|countdown/.test(t)) return { intent: 'timer', sec: parseDuration(m[1]), label: '' };

    // notes
    if (/\b(?:delete|clear|erase|remove|wipe)\b.*\bnotes?\b/.test(t)) return { intent: 'notes_clear', all: /\ball\b|notes\b/.test(t) };
    if (/\b(?:read|show|what are|list|open|tell me|check|display)\b.*\bnotes?\b|^(?:my )?notes$/.test(t) && !/\b(?:take|make|add|write|new)\b/.test(t)) return { intent: 'notes_read' };
    m = /\b(?:take a note|make a note|note that|note down|write down|jot down|add a note|add note|new note|save a note|remember that|remember to|note)\b\s*(?:that |saying |to say |of |:)?\s*(.*)$/.exec(t);
    if (m) { var nt = m[1].replace(/^(?:that|saying)\s+/, ''); if (/^remember to/.test(m[0])) nt = 'To ' + nt; return { intent: 'note_add', text: nt }; }

    // time / date
    m = /\b(?:time|clock)\s+(?:is it\s+)?(?:in|at)\s+([a-z .']+)$/.exec(t);
    if (m && /\btime\b/.test(t)) { var z = ZONES[m[1].trim()]; return { intent: 'worldtime', place: titleCase(m[1].trim()), zone: z || null }; }
    if (/\b(?:what'?s the time|what is the time|what time is it|what time it is|current time|tell me the time|time now|the time$|^time$|got the time|time is it)\b/.test(t)) return { intent: 'time' };
    if (/\b(?:what'?s the date|what is the date|today'?s date|what date is it|what'?s today'?s date|what is today'?s date|the date$|^date$|date today|what'?s the date today)\b/.test(t)) return { intent: 'date' };
    if (/\b(?:what day is (?:it|today)|which day is (?:it|today)|what'?s today|what is today|day of the week|what day it is)\b/.test(t)) return { intent: 'day' };
    if (/\bwhat (?:year|month) is it\b/.test(t)) return { intent: 'date' };

    // weather
    if (/\b(?:weather|temperature|forecast|raining|rain|sunny|snow|humid|humidity|hot outside|cold outside|umbrella|degrees outside)\b/.test(t) && !/^(?:search|google|look up)/.test(t)) {
      var when = /\btomorrow\b/.test(t) ? 'tomorrow' : 'now';
      var cm = /\b(?:in|at|for|around)\s+([a-z][a-z .'-]*?)(?:\s+(?:today|tomorrow|tonight|now|right now|this week|this morning|this afternoon|this evening))?$/.exec(t);
      var city = cm ? cm[1].replace(/^the\s+/, '').trim() : '';
      if (/^(?:the )?(?:morning|afternoon|evening|outside|here|my area|my location|today|tomorrow)$/.test(city)) city = '';
      return { intent: 'weather', city: city, when: when };
    }

    // system
    if (/\b(?:battery|power level|charge level|system status|status report|systems? check|diagnostics?|run diagnostics|system report|internet connection|am i online|connection status|device status)\b/.test(t)) return { intent: 'status' };

    // calculation (before generic questions)
    var cres = calc(t);
    if (cres && !/\b(?:timer|remind|weather|note)\b/.test(t)) return { intent: 'calc', expr: cres.expr, value: cres.value };

    // youtube / media
    m = /^(?:play|put on|listen to|watch)\s+(.+?)(?:\s+on\s+(youtube|spotify|youtube music))?$/.exec(t);
    if (m) return { intent: m[2] === 'spotify' ? 'spotify' : 'youtube', q: m[1] };
    m = /^(?:search |find |look up )?(?:on )?youtube (?:for |search )?(.+)$/.exec(t) || /^(?:search|find|look up|look for)\s+(?:for\s+)?(.+?)\s+on youtube$/.exec(t) || /^youtube search (.+)$/.exec(t);
    if (m) return { intent: 'youtube', q: m[1] };

    // maps
    m = /\b(?:directions to|navigate to|take me to|how do i get to|route to)\s+(.+)$/.exec(t);
    if (m && !siteFor(m[1])) return { intent: 'directions', q: m[1] };
    m = /^(?:where is|where'?s|show me|find|locate)\s+(.+?)\s+on (?:the |a )?map$/.exec(t) || /^(?:show|open|find)\s+(.+?)\s+(?:in|on) (?:google )?maps$/.exec(t) || /^where is\s+(.+)$/.exec(t) || /^(?:nearest|closest|find (?:a |the )?(?:nearest|closest))\s+(.+)$/.exec(t) || /^(.+?)\s+near me$/.exec(t);
    if (m) return { intent: 'map', q: m[1] };

    // open sites
    m = /^(?:open|launch|go to|start|show me|take me to|navigate to|load|bring up|pull up|visit)\s+(?:up\s+)?(.+)$/.exec(t);
    if (m) { var s = siteFor(m[1]); if (s) return { intent: 'open', url: s.url, label: s.label }; if (/^(?:open|launch|go to|visit|load|bring up|pull up)/.test(t)) return { intent: 'open_unknown', q: m[1].replace(/\s+(?:website|site|app)$/, '') }; }

    // explicit wikipedia
    m = /^(?:search |look up )?(?:on )?wikipedia (?:for |about |on )?(.+)$/.exec(t) || /^(?:search|look up)\s+(.+?)\s+on wikipedia$/.exec(t) || /^(?:wiki)\s+(.+)$/.exec(t);
    if (m) return { intent: 'wiki', q: m[1] };

    // web search
    m = /^(?:search|google|search google|google search|look up|search the web|search online|search the internet|web search|bing)(?:\s+(?:for|about))?\s+(.+?)(?:\s+on (?:google|the web|the internet))?$/.exec(t);
    if (m) return { intent: 'search', q: m[1] };

    // fun
    if (/\b(?:joke|make me laugh|something funny|cheer me up)\b/.test(t)) return { intent: 'joke' };
    if (/\b(?:fun fact|random fact|tell me a fact|interesting fact|did you know)\b/.test(t)) return { intent: 'fact' };
    if (/\b(?:quote|inspire me|motivate me|motivation|inspiration)\b/.test(t)) return { intent: 'quote' };
    if (/\b(?:flip|toss) (?:a |the )?coin\b|\bcoin (?:flip|toss)\b|\bheads or tails\b/.test(t)) return { intent: 'coin' };
    m = /\broll (?:a |an |the |some )?(?:(\d+)[- ]?sided )?(?:die|dice|d(\d+))\b/.exec(wordsToNum(t));
    if (m) return { intent: 'dice', sides: parseInt(m[1] || m[2] || '6', 10) };
    m = /\b(?:random number|pick a number|choose a number|give me a number)(?:\s+(?:between|from)\s+(-?\d+)\s+(?:and|to)\s+(-?\d+))?/.exec(wordsToNum(t));
    if (m) return { intent: 'random', min: m[1] ? parseInt(m[1], 10) : 1, max: m[2] ? parseInt(m[2], 10) : 100 };

    // voice & screen controls
    if (/\b(?:change|switch|next|different|another) (?:your )?voice\b/.test(t)) return { intent: 'voice_next' };
    if (/\b(?:speak|talk|go) (?:a (?:bit|little) )?(?:faster|quicker)\b|\bspeed up\b/.test(t)) return { intent: 'rate', dir: 1 };
    if (/\b(?:speak|talk|go) (?:a (?:bit|little) )?slower\b|\bslow down\b/.test(t)) return { intent: 'rate', dir: -1 };
    if (/^(?:mute|mute yourself|voice off|text only|stop speaking out loud|silent mode)$/.test(t)) return { intent: 'mute', on: true };
    if (/^(?:unmute|voice on|speak out loud|talk to me)$/.test(t)) return { intent: 'mute', on: false };
    if (/\b(?:exit|leave|close|stop) full ?screen\b/.test(t)) return { intent: 'fullscreen', on: false };
    if (/\bfull ?screen\b|\bmaximi[sz]e\b/.test(t)) return { intent: 'fullscreen', on: true };
    if (/\bclear (?:the )?(?:screen|log|chat|history|conversation|display)\b/.test(t)) return { intent: 'clear' };
    if (/\b(?:repeat that|say that again|repeat (?:yourself|please)|what did you say|come again|^pardon|^repeat$)\b/.test(t)) return { intent: 'repeat' };
    if (/\b(?:open|show|change) (?:the )?settings\b|\bpreferences\b/.test(t)) return { intent: 'settings' };

    // greetings on their own
    if (/^(?:hi|hello|hey|hiya|yo|greetings|sup|what'?s up|howdy|good (?:morning|afternoon|evening|day)|morning|evening|salam|assalamualaikum|assalamu alaikum)\b/.test(t)) return { intent: 'greet' };
    if (/^good ?night\b/.test(t)) return { intent: 'goodnight' };
    if (/^(?:yes|yeah|yep|sure|ok|okay|go ahead|do it|please do|affirmative|correct)$/.test(t)) return { intent: 'yes' };
    if (/^(?:no|nope|nah|no thanks|negative|don'?t)$/.test(t)) return { intent: 'no' };

    // knowledge questions
    m = /^(?:who|what) (?:is|was|are|were) (?:a |an |the )?(.+)$/.exec(t) || /^(?:tell me about|tell me something about|define|definition of|explain|what does (.+?) mean|meaning of)\s*(.*)$/.exec(t);
    if (m) return { intent: 'ask', q: raw, subject: (m[2] || m[1] || '').replace(/\s+mean$/, '') };
    return { intent: 'ask', q: raw, subject: '' };
  }

  return {
    norm: norm, findWake: findWake, wordsToNum: wordsToNum, toMathExpr: toMathExpr, calc: calc, fmtNum: fmtNum,
    parseDuration: parseDuration, parseClock: parseClock, fmtDuration: fmtDuration, siteFor: siteFor, titleCase: titleCase,
    ZONES: ZONES, parse: parse
  };
})();
if (typeof module !== 'undefined') module.exports = JCore;
