// Shared helpers for the Plozz auth-relay Pages Functions.
// Ported from the standalone Cloudflare Worker (thatcube/Plozz worker/).

export const BASE_URL = "https://plozz.app";
export const CODE_TTL = 600; // 10 minutes
export const MAX_REDEEM_FAILS = 10; // bad-code guesses per IP before lockout
export const FAIL_WINDOW = 600; // lockout window (s), matches code lifetime

// Provider marks are inline; Plozz uses the site's wordmark.
export const PLOZZ_LOGO = "/plozz-wordmark.svg";
export const ANILIST_LOGO = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNTEyIiBoZWlnaHQ9IjUxMiIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU+QW5pTGlzdCBsb2dvPC90aXRsZT48ZGVzYz5BbmltZSBhbmQgbWFuZ2EgdHJhY2tpbmcgd2Vic2l0ZTwvZGVzYz48cGF0aCBkPSJNMCAwaDUxMnY1MTJIMCIgZmlsbD0iIzFlMjYzMCIvPjxwYXRoIGQ9Ik0zMjEuOTIgMzIzLjI3VjEzNi42YzAtMTAuNjk4LTUuODg3LTE2LjYwMi0xNi41NTgtMTYuNjAyaC0zNi40MzNjLTEwLjY3MiAwLTE2LjU2MSA1LjkwNC0xNi41NjEgMTYuNjAydjg4LjY1MWMwIDIuNDk3IDIzLjk5NiAxNC4wODkgMjQuNjIzIDE2LjU0MSAxOC4yODIgNzEuNjEgMy45NzIgMTI4LjkyLTEzLjM1OSAxMzEuNiAyOC4zMzcgMS40MDUgMzEuNDU1IDE1LjA2NCAxMC4zNDggNS43MzEgMy4yMjktMzguMjA5IDE1LjgyOC0zOC4xMzQgNTIuMDQ5LTEuNDA2LjMxLjMxNyA3LjQyNyAxNS4yODIgNy44NyAxNS4yODJoODUuNTQ1YzEwLjY3MiAwIDE2LjU1OC01LjkgMTYuNTU4LTE2LjZ2LTM2LjUyNGMwLTEwLjY5OC01Ljg4Ni0xNi42MDItMTYuNTU4LTE2LjYwMnoiIGZpbGw9IiMwMmE5ZmYiLz48cGF0aCBkPSJNMTcwLjY4IDEyMCA3NC45OTkgMzkzaDc0LjMzOGwxNi4xOTItNDcuMjIyaDgwLjk2TDI2Mi4zMTUgMzkzaDczLjk2OGwtOTUuMzE0LTI3M3ptMTEuNzc2IDE2NS4yOCAyMy4xODMtNzUuNjI5IDI1LjM5MyA3NS42Mjl6IiBmaWxsPSIjZmVmZWZlIi8+PC9zdmc+";
export const MAL_LOGO = "data:image/png;base64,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";

// Generate a cryptographically random string
export function randomString(length) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

// Generate a 4-digit redeem code (digits only — easy to dictate on Apple TV).
// Per-IP redeem throttling (below) caps guesses to ~0.2% of the 10k space
// before lockout, so the 10-min one-time code can't be enumerated.
export function generateRedeemCode() {
  const arr = new Uint8Array(4);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => String(b % 10)).join("");
}

// Generate PKCE code_verifier (43-128 chars, URL-safe)
export function generateCodeVerifier() {
  return randomString(64);
}

// Success page HTML
export function successPage(code, service) {
  const logos = {
    mal: {
      url: MAL_LOGO,
      name: "MyAnimeList",
    },
    anilist: {
      url: ANILIST_LOGO,
      name: "AniList",
    },
  };
  const svc = logos[service] || { url: "", name: "Service" };
  const codeDigits = String(code).split("").map((d) => `<span>${d}</span>`).join("");
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <link rel="icon" type="image/svg+xml" href="${PLOZZ_LOGO}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Plozz — Connected!</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #1a1a2e; color: #fff;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; padding: 24px;
    }
    .card {
      background: #16213e; border-radius: 24px; padding: 40px 36px;
      text-align: center; max-width: 460px; width: 100%;
      box-shadow: 0 20px 60px rgba(0,0,0,.4);
      container-type: inline-size;
    }
    .logos {
      display: flex; align-items: center; justify-content: center;
      gap: 14px; margin-bottom: 52px;
    }
    .logos img {
      width: 60px; height: 60px; border-radius: 12px;
      object-fit: contain;
    }
    .connector {
      display: flex; align-items: center; gap: 4px;
    }
    .connector .dot {
      width: 5px; height: 5px; border-radius: 50%; background: #fff;
    }
    .connector .line {
      width: 28px; height: 2px; background: #fff;
    }
    .subtitle { color: #c8c8d4; font-size: 19px; font-weight: 600; margin-bottom: 30px; }
    .code {
      display: flex; justify-content: center; align-items: center; gap: 0.1em;
      width: fit-content; max-width: 100%; margin: 0 auto; line-height: 1;
      font-family: 'SF Mono', 'Menlo', 'Cascadia Code', 'Fira Code', monospace;
      font-size: clamp(44px, 30cqi, 104px); font-weight: 700; color: #fff;
      background: #0a2a4a; border-radius: 14px; padding: 20px 40px;
      box-sizing: border-box;
    }
    .code span { flex: 0 0 auto; text-align: center; }
    .hint { color: #85889a; font-size: 13px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="logos">
      <img src="${svc.url}" alt="${svc.name}">
      <div class="connector"><div class="dot"></div><div class="line"></div><div class="dot"></div></div>
      <img src="${PLOZZ_LOGO}" alt="Plozz">
    </div>
    <p class="subtitle">Enter code on your Apple TV</p>
    <div class="code">${codeDigits}</div>
    <p class="hint">Expires in 10 minutes</p>
  </div>
</body>
</html>`;
}

// Error page HTML
export function errorPage(message) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <link rel="icon" type="image/svg+xml" href="${PLOZZ_LOGO}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Plozz — Error</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #1a1a2e; color: #fff;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; padding: 24px;
    }
    .card {
      background: #16213e; border-radius: 20px; padding: 48px;
      text-align: center; max-width: 420px; width: 100%;
    }
    .icon { font-size: 64px; margin-bottom: 16px; }
    h1 { font-size: 24px; margin-bottom: 12px; }
    p { color: #a0a0b0; font-size: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">✗</div>
    <h1>Something went wrong</h1>
    <p>${message}</p>
  </div>
</body>
</html>`;
}

// AniList implicit grant landing page — reads token from URL fragment,
// stores it via /api/store, and shows the redeem code.
export function anilistImplicitPage() {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <link rel="icon" type="image/svg+xml" href="${PLOZZ_LOGO}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Plozz — Connecting to AniList...</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #1a1a2e; color: #fff;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; padding: 24px;
    }
    .card {
      background: #16213e; border-radius: 20px; padding: 48px;
      text-align: center; max-width: 460px; width: 100%;
      container-type: inline-size;
    }
    .logos {
      display: flex; align-items: center; justify-content: center;
      gap: 14px; margin-bottom: 52px;
    }
    .logos img {
      width: 60px; height: 60px; border-radius: 12px;
      object-fit: contain;
    }
    .connector {
      display: flex; align-items: center; gap: 4px;
    }
    .connector .dot {
      width: 6px; height: 6px; border-radius: 50%; background: #fff;
    }
    .connector .line {
      width: 32px; height: 2px; background: #fff;
    }
    .subtitle { color: #c8c8d4; font-size: 19px; font-weight: 600; margin-bottom: 30px; }
    .code {
      display: flex; justify-content: center; align-items: center; gap: 0.1em;
      width: fit-content; max-width: 100%; margin: 30px auto; line-height: 1;
      font-family: 'SF Mono', 'Menlo', 'Cascadia Code', 'Fira Code', monospace;
      font-size: clamp(44px, 30cqi, 104px); font-weight: 700; color: #fff;
      background: #0a2a4a; border-radius: 14px; padding: 20px 40px;
      box-sizing: border-box;
    }
    .code span { flex: 0 0 auto; text-align: center; }
    .icon { font-size: 64px; margin-bottom: 16px; }
    h1 { font-size: 22px; margin-bottom: 8px; }
    p { color: #a0a0b0; font-size: 16px; }
    .hint { color: #85889a; font-size: 13px; margin-top: 20px; }
    .spinner { display: inline-block; width: 48px; height: 48px; border: 4px solid #0f3460; border-top-color: #4fc3f7; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 16px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .error { color: #ff6b6b; }
  </style>
</head>
<body>
  <div class="card" id="card">
    <div class="spinner"></div>
    <h1>Connecting to AniList...</h1>
    <p>Please wait a moment.</p>
  </div>
  <script>
    (async () => {
      const card = document.getElementById('card');
      try {
        const hash = window.location.hash.substring(1);
        const params = new URLSearchParams(hash);
        const accessToken = params.get('access_token');
        if (!accessToken) throw new Error('No access token received from AniList.');
        const tvSession = (document.cookie.match(/(?:^|; )tv_session=([^;]+)/) || [])[1] || null;
        const storeResp = await fetch('${BASE_URL}/api/store', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ service: 'anilist', accessToken, tvSession }),
        });
        if (!storeResp.ok) throw new Error('Failed to store token');
        const { code } = await storeResp.json();
        const codeDigits = String(code).split('').map(function(d){ return '<span>' + d + '</span>'; }).join('');
        card.innerHTML = '<div class="logos"><img src="${ANILIST_LOGO}" alt="AniList"><div class="connector"><div class="dot"></div><div class="line"></div><div class="dot"></div></div><img src="${PLOZZ_LOGO}" alt="Plozz"></div><p class="subtitle">Enter code on your Apple TV</p><div class="code">' + codeDigits + '</div><p class="hint">Expires in 10 minutes</p>';
      } catch (e) {
        card.innerHTML = '<div class="icon">✗</div><h1>Something went wrong</h1><p class="error">' + e.message + '</p>';
      }
    })();
  </script>
</body>
</html>`;
}
