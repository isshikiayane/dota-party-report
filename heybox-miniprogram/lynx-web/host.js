import './host.css';
import motionStyles from './host-motion.css?inline';
await import(/* @vite-ignore */ '/runtime/static/js/client.js');
await customElements.whenDefined('lynx-view');
const app = document.querySelector('#app');
const media = matchMedia('(prefers-color-scheme: dark)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let savedLanguage = 'zh';
try { savedLanguage = localStorage.getItem('party-archive-language') === 'en' ? 'en' : 'zh'; } catch {}
let steamId = null, authError = '';
try {
  const response = await fetch('/api/auth/steam/session', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error();
  const session = await response.json();
  if (session.steamId !== null && !/^\d{17}$/.test(session.steamId)) throw new Error();
  steamId = session.steamId;
} catch { authError = 'Steam 登录服务暂不可用，请稍后重试。'; }
const loginResult = new URL(location.href).searchParams.get('steamLogin');
if (loginResult) {
  authError = loginResult === 'cancelled' ? '已取消 Steam 登录。' : 'Steam 登录未完成，请重试。';
  const clean = new URL(location.href); clean.searchParams.delete('steamLogin'); history.replaceState(null, '', clean);
}
const environment = () => ({ origin: location.origin, steamId, authError, language: savedLanguage, reduceMotion: motion.matches, dark: media.matches, narrow: innerWidth <= 1000, mobile: innerWidth <= 700 });
app.initData = environment();
app.setAttribute('url', '/lynx/main.web.bundle');
media.addEventListener('change', () => app.updateData(environment()));
motion.addEventListener('change', () => app.updateData(environment()));
addEventListener('resize', () => app.updateData(environment()));

// Lynx 原生可访问性属性在当前 Web 运行时保留为普通属性；在宿主映射为标准 ARIA。
const tree = app.shadowRoot;
const motionSheet = new CSSStyleSheet();
motionSheet.replaceSync(motionStyles);
tree.adoptedStyleSheets = [...tree.adoptedStyleSheets, motionSheet];

// Motion Prompt #073-096 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#073
let scroller, header, shell, frame;
function updateScroll() {
  frame = 0;
  if (!scroller) return;
  const { scrollTop, scrollHeight, clientHeight } = scroller;
  const range = scrollHeight - clientHeight;
  const showProgress = range > 0 && Boolean(shell?.querySelector('.archive-page'));
  scroller.toggleAttribute('data-scroll-progress', showProgress);
  app.style.setProperty('--scroll-fraction', showProgress ? Math.min(1, Math.max(0, scrollTop / range)) : 0);
  app.style.setProperty('--header-shadow', `${Math.min(1, Math.max(0, scrollTop / 24)) * 16}%`);
  app.style.setProperty('--header-height', `${header?.offsetHeight || 0}px`);
}
function scheduleScroll() {
  frame ||= requestAnimationFrame(updateScroll);
}
const scrollSizes = new ResizeObserver(scheduleScroll);
const observedHeroes = new Map();
const heroVisibility = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !target.isConnected || target.dataset.heroState) continue;
    heroVisibility.unobserve(target);
    const src = observedHeroes.get(target);
    if (!src) continue;
    target.dataset.heroState = 'loading';
    const image = new Image();
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    image.addEventListener('load', () => {
      if (image.parentNode === target) target.dataset.heroState = 'loaded';
    }, { once: true });
    image.addEventListener('error', () => {
      if (image.parentNode !== target) return;
      target.dataset.heroState = 'failed';
      image.remove();
    }, { once: true });
    target.append(image);
    image.src = src;
  }
});

function syncMotion() {
  const current = [tree.querySelector('.page'), tree.querySelector('.header'), tree.querySelector('.shell')];
  if (current[0] !== scroller || current[1] !== header || current[2] !== shell) {
    scroller?.removeEventListener('scroll', scheduleScroll);
    scrollSizes.disconnect();
    [scroller, header, shell] = current;
    scroller?.addEventListener('scroll', scheduleScroll, { passive: true });
    for (const node of current) if (node) scrollSizes.observe(node);
  }
  scheduleScroll();
  for (const [target, src] of observedHeroes) {
    if (tree.contains(target) && target.dataset.heroSrc === src) continue;
    heroVisibility.unobserve(target);
    observedHeroes.delete(target);
    target.querySelector('img')?.remove();
    delete target.dataset.heroState;
  }
  for (const target of tree.querySelectorAll('[data-hero-src]')) {
    if (!target.dataset.heroSrc || observedHeroes.has(target)) continue;
    observedHeroes.set(target, target.dataset.heroSrc);
    heroVisibility.observe(target);
  }
}
new MutationObserver(syncMotion).observe(tree, {
  subtree: true, childList: true, attributes: true, attributeFilter: ['data-hero-src']
});
syncMotion();

tree.addEventListener('click', event => {
  const button = event.target.closest('[data-ripple]:not(.disabled)');
  if (!button || motion.matches) return;
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = event.detail ? event.clientX - left : width / 2;
  const y = event.detail ? event.clientY - top : height / 2;
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const ripple = document.createElement('span');
  ripple.className = 'button-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  button.append(ripple);
  ripple.animate(
    [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`].map(clipPath => ({ clipPath })),
    { duration: 600, easing: 'cubic-bezier(.333333, 1, .666667, 1)', fill: 'both' }
  );
  const fade = ripple.animate([{ opacity: .4, offset: 0 }, { opacity: .4, offset: .375 }, { opacity: 0, offset: 1 }], 800);
  fade.onfinish = () => ripple.remove();
}, { capture: true });

function syncAccessibility() {
  const language = tree.querySelector('[data-language]')?.getAttribute('data-language');
  if (language === 'en' || language === 'zh') {
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
    document.title = language === 'en' ? 'Ancient Records · Party Archive' : '遗迹数计 · 开黑档案';
    if (savedLanguage !== language) { savedLanguage = language; try { localStorage.setItem('party-archive-language', language); } catch {} }
  }
  for (const node of tree.querySelectorAll('[accessibility-role]')) {
    const role = node.getAttribute('accessibility-role');
    node.setAttribute('role', role);
    node.setAttribute('aria-label', node.getAttribute('accessibility-label') || node.textContent);
    if (role === 'button' || role === 'checkbox') node.tabIndex = node.classList.contains('disabled') ? -1 : 0;
    node.setAttribute('aria-disabled', String(node.classList.contains('disabled')));
    if (role === 'checkbox') node.setAttribute('aria-checked', String(node.classList.contains('chosen')));
    if (node.classList.contains('friend')) node.setAttribute('aria-pressed', String(node.classList.contains('chosen')));
  }
  for (const node of tree.querySelectorAll('[accessibility-live-region]')) { node.setAttribute('role', 'status'); node.setAttribute('aria-live', 'polite'); }
  for (const node of tree.querySelectorAll('[accessibility-elements-hidden]')) node.setAttribute('aria-hidden', 'true');
  for (const node of tree.querySelectorAll('.title,.login-title,.section-title')) {
    node.setAttribute('role', 'heading');
    node.setAttribute('aria-level', node.classList.contains('section-title') ? '2' : '1');
  }
}
new MutationObserver(syncAccessibility).observe(tree, { subtree: true, childList: true, attributes: true, attributeFilter: ['accessibility-role', 'accessibility-label', 'class', 'data-language'] });
tree.addEventListener('click', async event => {
  const node = event.target.closest('[data-navigation]');
  if (!node || node.classList.contains('disabled')) return;
  if (node.getAttribute('data-navigation') === 'login') location.assign('/api/auth/steam');
  if (node.getAttribute('data-navigation') === 'logout') {
    node.classList.add('disabled');
    try {
      const response = await fetch('/api/auth/steam/logout', { method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error();
      location.reload();
    } catch { node.classList.remove('disabled'); authError = '退出登录失败，请重试。'; app.updateData(environment()); }
  }
});
tree.addEventListener('keydown' , event => {
  const node = event.target.closest('[role=button],[role=checkbox]');
  if (node && !node.classList.contains('disabled') && ['Enter', ' '].includes(event.key)) {
    event.preventDefault(); node.click();
  }
});
app.injectStyleRules = ['[role=button]:focus-visible,[role=checkbox]:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }'];
syncAccessibility();
