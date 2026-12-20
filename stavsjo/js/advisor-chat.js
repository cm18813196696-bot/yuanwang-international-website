/*
 * STAVSJÖ Product Advisor — chat widget for www.joypoool.com (TRAE Lite / Coze Chat SDK)
 *
 * No token lives in this page. Before the widget opens it asks the shared token service
 * (token-server on Render, same one as yuanwangspa.com) for a 15-minute token and
 * refreshes it automatically. If the service is unavailable the widget simply does not show.
 */
(() => {
  const TOKEN_URL = 'https://quanshu-token.onrender.com/token';
  const BOT_ID = '7721295324623028258';
  const SDK_URL = 'https://lf-lite-trae.toscdn.com/obj/unpkg/flow-platform/chat-app-sdk/1.2.0-beta.19/libs/cn/index.js';

  if (!TOKEN_URL || window.__advisorChatLoaded) return;
  window.__advisorChatLoaded = true;

  let visitor = '';
  try {
    visitor = localStorage.getItem('stavsjo_visitor') || '';
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(visitor)) {
      visitor = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g, '');
      localStorage.setItem('stavsjo_visitor', visitor);
    }
  } catch (e) { /* private mode: the server generates a random session */ }

  const getToken = async () => {
    const res = await fetch(TOKEN_URL + '?visitor=' + encodeURIComponent(visitor), { credentials: 'omit' });
    if (!res.ok) throw new Error('token ' + res.status);
    const data = await res.json();
    if (!data.access_token) throw new Error('no token');
    return data.access_token;
  };

  const loadSdk = () => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.body.appendChild(s);
  });

  const start = async () => {
    let token;
    try {
      [token] = await Promise.all([getToken(), loadSdk()]);
    } catch (e) {
      return;
    }
    if (!window.CozeWebSDK) return;

    // The chat icon takes the bottom-right corner: lift the quote button and back-to-top button above it.
    const style = document.createElement('style');
    style.textContent = '.float{bottom:96px!important}.totop{bottom:160px!important}';
    document.head.appendChild(style);

    const title = 'STAVSJÖ Product Advisor';
    const mobile = window.innerWidth < 600;
    new window.CozeWebSDK.WebChatClient({
      config: { bot_id: BOT_ID },
      componentProps: { title },
      ui: {
        base: { layout: mobile ? 'mobile' : 'pc', lang: 'en', zIndex: 1000 },
        chatBot: { title, width: mobile ? window.innerWidth : 420 }
      },
      auth: {
        type: 'token',
        token,
        onRefreshToken: () => getToken()
      }
    });
  };

  start();
})();
