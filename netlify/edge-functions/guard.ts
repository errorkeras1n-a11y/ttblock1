// Netlify Edge Function (Deno)
export default async function guard(request: Request, context: any) {
  const TARGET_URL   = "https://www.youtube.com/";
  const FALLBACK_URL = "https://www.google.com/";
  const url = new URL(request.url);

  const ua  = request.headers.get("user-agent") || "";
  const ref = request.headers.get("referer") || "";
  const xrw = request.headers.get("x-requested-with") || "";
  const country = (context.geo?.country?.code || "").toUpperCase();

  const isTikTokUA  = /(tiktok|ttwebview|musical\.ly|aweme|capcut)/i.test(ua) || /com\.zhiliaoapp\.musically/i.test(xrw);
  const isTikTokRef = /\btiktok\.com\b/i.test(ref);
  if (isTikTokUA || isTikTokRef) {
    return redirect(FALLBACK_URL);
  }

  const isBot =
    /\b(bot|crawler|spider|preview|facebookexternalhit|mediapartners|httpclient|urllib|curl|wget|python-requests|apachebench|headless|phantom|puppeteer)\b/i.test(ua)
    || ua.length < 25;

  const isIOSPhone   = /\biPhone\b|\biPod\b/i.test(ua);
  const isAndroidMob = /\bAndroid\b/i.test(ua) && /\bMobile\b/i.test(ua);
  const isTablet     = /\biPad\b|\bAndroid\b(?!.*\bMobile\b)/i.test(ua);
  const isDesktopSig = /\bMacintosh\b|\bWindows NT\b|\bX11\b|\bCrOS\b/i.test(ua);
  const isMobilePhone = (isIOSPhone || isAndroidMob) && !isTablet && !isDesktopSig;

  const isUS = country === "US";
  const pass = isUS && isMobilePhone && !isBot;

  if (url.searchParams.get("debug") === "1") {
    const info = {
      pass, isUS, isMobilePhone, isIOSPhone, isAndroidMob, isTablet, isDesktopSig,
      isBot, country, ua, ref
    };
    return html(JSON.stringify(info, null, 2));
  }

  const cookies = parseCookies(request.headers.get("cookie") || "");
  if (pass) {
    if (cookies.__ok === "1") {
      return redirect(TARGET_URL);
    } else {
      const handshake = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<script>
  document.cookie="__ok=1; Max-Age=600; SameSite=Lax; path=/";
  location.replace(location.pathname + location.search);
</script>`;
      return new Response(handshake, {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
      });
    }
  }

  return redirect(FALLBACK_URL);
}

function redirect(to: string): Response {
  return new Response(null, { status: 302, headers: { Location: to, "cache-control": "no-store" } });
}
function html(body: string): Response {
  const escape = (s: string) => s.replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]!));
  return new Response(`<!doctype html><meta charset="utf-8"><pre>${escape(body)}</pre>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
  });
}
function parseCookies(header: string) {
  const out: Record<string, string> = {};
  header.split(";").forEach(v => {
    const i = v.indexOf("=");
    if (i > -1) out[v.slice(0, i).trim()] = decodeURIComponent(v.slice(i + 1).trim());
  });
  return out;
}
