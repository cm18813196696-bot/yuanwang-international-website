/*
 * 泉叔 · 温泉总工：官网右下角聊天框（扣子 / TRAE轻量版 Chat SDK）
 *
 * 只需要改下面 TOKEN 这一行：把引号里填上在扣子“API 管理 → 个人访问令牌”里新建的令牌（pat_ 开头）。
 * TOKEN 为空时，聊天框不会出现，网站其他部分不受影响。
 *
 * 注意：令牌写在这里，任何人查看网页源代码都能看到。
 * 新建令牌时只勾选“对话（chat）”相关权限、只选 Personal 空间、设置有效期；
 * 过期或怀疑泄露时，在扣子里删掉旧令牌、新建一个，再改这一行。
 */
(() => {
  const TOKEN = '';

  const BOT_ID = '7721278108246474787';
  const SDK_URL = 'https://lf-lite-trae.toscdn.com/obj/unpkg/flow-platform/chat-app-sdk/1.2.0-beta.19/libs/cn/index.js';

  if (!TOKEN || window.__quanshuChatLoaded) return;
  window.__quanshuChatLoaded = true;

  const start = () => {
    if (!window.CozeWebSDK) return;
    const title = '泉叔 · 温泉总工 | Ask our hot spring engineer';
    const mobile = window.innerWidth < 600;
    new window.CozeWebSDK.WebChatClient({
      config: { bot_id: BOT_ID },
      componentProps: { title },
      ui: {
        base: { layout: mobile ? 'mobile' : 'pc', zIndex: 1000 },
        chatBot: { title, width: mobile ? window.innerWidth : 420 }
      },
      auth: {
        type: 'token',
        token: TOKEN,
        onRefreshToken: () => TOKEN
      }
    });
  };

  // 聊天图标占右下角，把原来的“免费体检”浮动按钮往上挪，避免叠在一起。
  const style = document.createElement('style');
  style.textContent = '.ai-fab{bottom:100px!important}';
  document.head.appendChild(style);

  const s = document.createElement('script');
  s.src = SDK_URL;
  s.async = true;
  s.onload = start;
  document.body.appendChild(s);
})();
