(() => {
  // 扣子智能体的分享链接。拿到链接后只改这一行，整个网站的“打开智能体”按钮都会生效。
  const AGENT_URL = '';

  const $ = id => document.getElementById(id);
  const links = document.querySelectorAll('[data-agent-link]');
  links.forEach(a => {
    if (AGENT_URL) {
      a.href = AGENT_URL; a.target = '_blank'; a.rel = 'noopener';
    } else {
      a.href = '#calculator';
      const label = a.querySelector('[data-agent-label]');
      if (label) label.textContent = a.dataset.fallback || '先用网页版快速测算';
    }
  });

  const form = $('aia-form');
  if (form) {
    const num = id => Math.max(0, parseFloat($(id).value) || 0);
    const wan = v => v.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) + ' 万元';
    const calc = () => {
      const area = num('area'), unit = num('unit');
      const invest = area * unit / 10000 + num('extra');
      const cap = num('capacity') || Infinity;
      const peakDays = Math.min(num('peakDays'), 365);
      const flow = Math.min(num('peak'), cap) * peakDays + Math.min(num('off'), cap) * Math.max(num('days') - peakDays, 0);
      const revenue = flow * num('spend') / 10000;
      const cost = num('cost');
      const profit = revenue - cost;
      const payback = profit > 0 ? (invest / profit).toFixed(1) + ' 年' : '回不了本';
      const lowProfit = revenue * 0.8 - cost;
      const lowPayback = lowProfit > 0 ? (invest / lowProfit).toFixed(1) + ' 年' : '回不了本';
      $('r-invest').textContent = wan(invest);
      $('r-flow').textContent = Math.round(flow).toLocaleString('zh-CN') + ' 人次';
      $('r-revenue').textContent = wan(revenue);
      $('r-profit').textContent = wan(profit);
      $('r-payback').textContent = payback;
      $('r-low').textContent = lowPayback;
    };
    form.addEventListener('input', calc);
    calc();
  }

  const copy = $('aia-copy');
  if (copy) copy.addEventListener('click', () => {
    const text = '18612521168';
    const done = () => { copy.textContent = '已复制，去微信添加'; };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
  });
})();
