const RESERVED = new Set(["api", "assets", "favicon.ico", "robots.txt"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function validAlias(alias) {
  return /^[a-zA-Z0-9_-]{3,40}$/.test(alias) && !RESERVED.has(alias.toLowerCase());
}

function validDestination(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function randomAlias(length = 6) {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join("");
}

async function createLink(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: "Please provide valid JSON." }, 400); }

  const destination = typeof body.url === "string" ? body.url.trim() : "";
  if (!validDestination(destination)) {
    return json({ error: "Enter a valid URL beginning with https:// or http://." }, 400);
  }

  const custom = typeof body.alias === "string" ? body.alias.trim() : "";
  if (custom && !validAlias(custom)) {
    return json({ error: "Aliases must be 3–40 characters and use only letters, numbers, hyphens or underscores." }, 400);
  }

  let alias = custom;
  if (alias) {
    if (await env.TELEPORT_LINKS.get(alias)) return json({ error: "That custom alias is already taken. Try another one." }, 409);
  } else {
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = randomAlias();
      if (!(await env.TELEPORT_LINKS.get(candidate))) { alias = candidate; break; }
    }
    if (!alias) return json({ error: "Couldn't generate a link right now. Please try again." }, 503);
  }

  await env.TELEPORT_LINKS.put(alias, destination);
  const origin = new URL(request.url).origin;
  return json({ alias, shortUrl: origin + "/" + encodeURIComponent(alias), destination }, 201);
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/") {
    return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
  }

  if (url.pathname === "/api/links" && request.method === "POST") return createLink(request, env);
  if (url.pathname === "/api/health") return json({ status: "ok", service: "Teleport" });

  if (request.method === "GET" && url.pathname.length > 1) {
    const alias = decodeURIComponent(url.pathname.slice(1));
    if (!alias.includes("/") && validAlias(alias)) {
      const destination = await env.TELEPORT_LINKS.get(alias);
      if (destination) return Response.redirect(destination, 302);
    }
    return new Response("This Teleport link could not be found.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  return json({ error: "Not found" }, 404);
}

export default { fetch: handleRequest };

const HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#10131c">
<meta name="description" content="Teleport turns long URLs into short, memorable links.">
<title>Teleport — Shorten your links</title>
<style>
:root{color-scheme:dark;--bg:#0c1018;--panel:#141b28;--line:#283346;--muted:#9ba9bd;--text:#f4f7fb;--accent:#8b9cff;--accent2:#b4c0ff}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 50% -15%,#27365c 0,transparent 48%),var(--bg);color:var(--text);font:16px/1.5 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;display:flex;flex-direction:column}
header{width:min(1080px,calc(100% - 40px));margin:0 auto;padding:26px 0;display:flex;align-items:center;justify-content:space-between}.brand{display:flex;gap:11px;align-items:center;font-size:20px;font-weight:750;letter-spacing:-.5px}.logo{width:36px;height:36px;border-radius:12px;background:linear-gradient(145deg,#a9b7ff,#6d7ee9);display:grid;place-items:center;color:#101528;font-weight:900;font-size:21px}.pill{font-size:12px;color:#c5d0e3;border:1px solid var(--line);border-radius:30px;padding:6px 11px}
main{width:min(720px,calc(100% - 36px));margin:clamp(55px,11vh,115px) auto 70px;flex:1}.eyebrow{text-align:center;color:var(--accent2);font-size:12px;font-weight:750;letter-spacing:2px;text-transform:uppercase}.hero{text-align:center;margin-bottom:34px}.hero h1{font-size:clamp(38px,7vw,62px);line-height:1.04;letter-spacing:-2.8px;margin:15px 0}.hero p{color:var(--muted);font-size:17px;margin:0}
.panel{background:linear-gradient(145deg,rgba(25,34,50,.97),rgba(17,24,36,.97));border:1px solid var(--line);border-radius:22px;padding:clamp(20px,4vw,32px);box-shadow:0 24px 80px #0005}
label{display:block;font-size:13px;font-weight:650;margin:0 0 9px;color:#dce4f1}.field{width:100%;background:#0d1420;border:1px solid #334157;border-radius:11px;padding:15px 16px;color:var(--text);font:inherit;outline:none;transition:border .2s,box-shadow .2s}.field:focus{border-color:var(--accent);box-shadow:0 0 0 3px #8b9cff20}.field::placeholder{color:#718096}.group{margin-bottom:20px}.alias-wrap{display:flex;align-items:center;background:#0d1420;border:1px solid #334157;border-radius:11px;overflow:hidden}.alias-prefix{padding:0 0 0 14px;color:#9caac0;font-size:14px;white-space:nowrap}.alias-wrap .field{border:0;box-shadow:none;padding-left:8px;min-width:0}.hint{font-size:12px;color:#8291a8;margin-top:7px}
button{border:0;width:100%;border-radius:11px;padding:15px 18px;background:linear-gradient(110deg,#a9b7ff,#788af2);color:#11172a;font:700 15px inherit;cursor:pointer;transition:transform .15s,filter .15s}button:hover{filter:brightness(1.07);transform:translateY(-1px)}button:disabled{opacity:.65;cursor:wait;transform:none}
.error{display:none;margin-top:15px;color:#ffb6b6;background:#4a2029;border:1px solid #783642;padding:11px 13px;border-radius:10px;font-size:13px}.result{display:none;margin-top:20px;border:1px solid #40517b;background:#111b31;border-radius:13px;padding:16px}.result small{display:block;color:#aab8d0;margin-bottom:7px}.result-row{display:flex;gap:10px;align-items:center}.result a{color:#c4ceff;overflow-wrap:anywhere;text-decoration:none;font-weight:700;flex:1}.copy{width:auto;padding:9px 14px;font-size:13px;white-space:nowrap}
footer{width:min(1080px,calc(100% - 40px));margin:0 auto;padding:22px 0 28px;border-top:1px solid #202a39;color:#7f8da3;font-size:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
@media(max-width:480px){header{width:calc(100% - 32px)}.pill{display:none}.alias-prefix{font-size:12px;padding-left:10px}.result-row{align-items:stretch;flex-direction:column}.copy{width:100%}}
</style>
</head>
<body>
<header><div class="brand"><div class="logo">↗</div>teleport</div><div class="pill">Simple links. Faster journeys.</div></header>
<main>
<section class="hero"><div class="eyebrow">Your link, without the long story</div><h1>Make every link<br>go further.</h1><p>Turn long URLs into short, easy-to-share links.</p></section>
<section class="panel">
<form id="form">
<div class="group"><label for="url">Paste your destination URL</label><input class="field" id="url" name="url" type="url" placeholder="https://example.com/a/very/long/link" required autocomplete="url"></div>
<div class="group"><label for="alias">Custom alias <span style="color:#8291a8;font-weight:400">(optional)</span></label><div class="alias-wrap"><span class="alias-prefix" id="prefix">teleport.us.ci/</span><input class="field" id="alias" name="alias" placeholder="my-link" maxlength="40" autocomplete="off"></div><div class="hint">Leave blank and we'll generate a unique six-character link.</div></div>
<button id="submit" type="submit">Shorten URL <span aria-hidden="true">↗</span></button>
<div class="error" id="error" role="alert"></div>
<div class="result" id="result" aria-live="polite"><small>Your short link is ready</small><div class="result-row"><a id="shortUrl" href="#"></a><button class="copy" id="copy" type="button">Copy link</button></div></div>
</form>
</section>
</main>
<footer><span>© <span id="year"></span> Teleport</span><span>Short links. Direct destinations.</span></footer>
<script>
const form=document.getElementById('form'),urlInput=document.getElementById('url'),aliasInput=document.getElementById('alias'),button=document.getElementById('submit'),errorBox=document.getElementById('error'),result=document.getElementById('result'),shortUrl=document.getElementById('shortUrl'),copy=document.getElementById('copy');
document.getElementById('year').textContent=new Date().getFullYear();
document.getElementById('prefix').textContent=location.host+'/';
form.addEventListener('submit',async e=>{e.preventDefault();errorBox.style.display='none';result.style.display='none';button.disabled=true;button.textContent='Creating your link…';try{const response=await fetch('/api/links',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:urlInput.value,alias:aliasInput.value})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Something went wrong.');shortUrl.href=data.shortUrl;shortUrl.textContent=data.shortUrl;result.style.display='block';copy.textContent='Copy link';}catch(err){errorBox.textContent=err.message;errorBox.style.display='block';}finally{button.disabled=false;button.innerHTML='Shorten URL <span aria-hidden="true">↗</span>';}});
copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(shortUrl.href);copy.textContent='Copied!';}catch{copy.textContent='Select link to copy';}});
</script>
</body>
</html>`;
