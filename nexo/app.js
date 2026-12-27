/* R/DEV /NEXO · app (cuenta, dashboard, feed, explorar, agentes, contrataciones, admin) */
(() => {
  'use strict';

  const CFG = window.NEXO_CONFIG || {};
  if (!window.supabase || !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY) {
    document.getElementById('app').innerHTML = '<div class="gate"><div class="gate-card card"><h1>Falta configurar /NEXO.</h1><p>Revisa <code>config.js</code>.</p></div></div>';
    return;
  }

  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nexo.auth.v1' }
  });

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cssEsc = (s) => (window.CSS && CSS.escape) ? CSS.escape(String(s)) : String(s).replace(/["\\]/g, '\\$&');

  const STATUS = {
    pendiente: { label: 'Pendiente', help: 'Solicitud recibida. R/DEV la revisa para coordinar el pago y arrancar.' },
    en_proceso: { label: 'En proceso', help: 'En marcha. Estamos trabajando en tu servicio.' },
    entregado: { label: 'Entregado', help: 'Listo. Tu servicio fue entregado.' },
    activo: { label: 'Activo', help: 'Activo. Tu suscripción está funcionando.' },
    cancelado: { label: 'Cancelado', help: 'Cancelado. Si tienes dudas, escríbele a R/DEV.' }
  };
  const STATUS_ORDER = ['pendiente', 'en_proceso', 'entregado', 'activo', 'cancelado'];

  const ICON = {
    inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/></svg>',
    feed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    explorar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
    agentes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1z"/></svg>',
    perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.8 4.2-5.8 7.5-5.8s6.1 2 7.5 5.8"/></svg>'
  };

  function priceLabel(n) {
    const num = Number(n) || 0;
    return '$' + (Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, ''));
  }
  function fmtDate(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleDateString('es-VE', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  }
  function timeAgo(iso) {
    if (!iso) return '';
    const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return 'hace ' + s + ' s';
    const m = Math.floor(s / 60);
    if (m < 60) return 'hace ' + m + ' min';
    const h = Math.floor(m / 60);
    if (h < 24) return 'hace ' + h + ' h';
    const d = Math.floor(h / 24);
    if (d < 30) return 'hace ' + d + ' d';
    return fmtDate(iso);
  }

  /* ---------- state ---------- */
  const state = {
    session: null,
    me: null,
    suspended: false,
    services: [],
    route: 'inicio',
    params: {},
    users: [],
    follows: [],
    following: new Set(),
    feed: { kind: 'all', posts: [] },
    hires: [],
    admin: { tab: 'resumen', hires: [], posts: [] },
    profileUser: null,
    profileEdit: false,
    exploreQuery: '',
    draft: '',
    lastHire: null,
    pendingService: new URLSearchParams(location.search).get('servicio') || null
  };
  let authMode = 'login';

  /* ---------- toast ---------- */
  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
  }

  /* ---------- data helpers ---------- */
  const serviceByCode = (code) => state.services.find(s => s.code === code) || null;
  const countFollowers = (id) => state.follows.filter(f => f.following_id === id).length;
  const countFollowing = (id) => state.follows.filter(f => f.follower_id === id).length;
  const isAdmin = () => state.me && state.me.role === 'admin';

  function findPostById(id) {
    return state.feed.posts.find(p => p.id === id) || state.admin.posts.find(p => p.id === id) || null;
  }

  /* ---------- loaders ---------- */
  async function loadServices(force = false) {
    if (state.services.length && !force) return;
    const { data, error } = await sb.from('services').select('*').order('sort', { ascending: true });
    if (!error && Array.isArray(data)) state.services = data;
  }

  async function loadUsersAndFollows() {
    const [pr, fr] = await Promise.all([
      sb.from('profiles').select('id, username, display_name, bio, role, suspended, created_at').order('created_at', { ascending: true }),
      sb.from('follows').select('follower_id, following_id, created_at')
    ]);
    if (!pr.error && pr.data) state.users = pr.data;
    if (!fr.error && fr.data) state.follows = fr.data;
    if (state.me) state.following = new Set(state.follows.filter(f => f.follower_id === state.me.id).map(f => f.following_id));
  }

  async function loadFeedPosts() {
    const { data, error } = await sb.from('posts')
      .select('id, content, created_at, author_id, author:profiles!posts_author_id_fkey(id, username, display_name, role, suspended), likes(user_id)')
      .order('created_at', { ascending: false })
      .limit(150);
    if (error) { toast('No se pudo cargar el feed.'); return; }
    state.feed.posts = (data || []).map(p => ({ ...p, likes: Array.isArray(p.likes) ? p.likes : [] }));
  }

  async function loadMyHires() {
    if (!state.me) return;
    const { data, error } = await sb.from('hires').select('*').eq('user_id', state.me.id).order('created_at', { ascending: false });
    if (!error && data) state.hires = data;
  }

  async function loadAdminData() {
    const [hi, po, pr, fr] = await Promise.all([
      sb.from('hires').select('*').order('created_at', { ascending: false }),
      sb.from('posts').select('id, content, created_at, author_id, author:profiles!posts_author_id_fkey(id, username, display_name, role), likes(user_id)').order('created_at', { ascending: false }).limit(300),
      sb.from('profiles').select('id, username, display_name, bio, role, suspended, created_at').order('created_at', { ascending: true }),
      sb.from('follows').select('follower_id, following_id, created_at')
    ]);
    if (hi.error || po.error || pr.error) { toast('No se pudo cargar el panel de admin.'); return; }
    state.admin.posts = (po.data || []).map(p => ({ ...p, likes: Array.isArray(p.likes) ? p.likes : [] }));
    if (pr.data) state.users = pr.data;
    if (fr.data) state.follows = fr.data;
    const byId = new Map(state.users.map(u => [u.id, u]));
    state.admin.hires = (hi.data || []).map(h => ({ ...h, user: byId.get(h.user_id) || null }));
  }

  async function ensureRouteData(route, params) {
    if (route === 'inicio') { await Promise.all([loadFeedPosts(), loadMyHires()]); }
    else if (route === 'feed') { await loadFeedPosts(); }
    else if (route === 'explorar') { await loadUsersAndFollows(); }
    else if (route === 'agentes') { await loadServices(); }
    else if (route === 'contrataciones') { await loadMyHires(); }
    else if (route === 'perfil') { await Promise.all([loadFeedPosts(), loadUsersAndFollows(), loadMyHires()]); }
    else if (route === 'admin') { await Promise.all([loadAdminData(), loadServices(true)]); }
    else if (route === 'user') {
      await loadUsersAndFollows();
      const uname = String(params.username || '').toLowerCase();
      state.profileUser = state.users.find(u => u.username.toLowerCase() === uname) || null;
      if (state.profileUser) await loadFeedPosts();
    }
  }

  function resetUserState() {
    state.users = []; state.follows = []; state.following = new Set();
    state.feed = { kind: 'all', posts: [] };
    state.hires = [];
    state.admin = { tab: 'resumen', hires: [], posts: [] };
    state.profileUser = null; state.profileEdit = false;
    state.exploreQuery = ''; state.draft = ''; state.lastHire = null;
  }

  /* ---------- session ---------- */
  function parseRoute() {
    const h = (location.hash || '#/inicio').replace(/^#\/?/, '');
    const parts = h.split('/');
    const first = (parts[0] || 'inicio').toLowerCase();
    let route = first;
    let username = undefined;
    if (first === 'u') { route = 'user'; username = decodeURIComponent(parts.slice(1).join('/') || ''); }
    if (!['inicio', 'feed', 'explorar', 'agentes', 'contrataciones', 'perfil', 'admin', 'user'].includes(route)) route = 'inicio';
    if (route === 'user' && !username) route = 'explorar';
    if (route === 'admin' && !(state.me && state.me.role === 'admin')) route = 'inicio';
    state.route = route;
    state.params = { username };
  }

  async function applySession(session) {
    state.session = session || null;
    if (!session) {
      state.me = null; state.suspended = false;
      resetUserState();
      renderAuth();
      return;
    }
    const { data: profile, error } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (error || !profile) {
      try { await sb.auth.signOut(); } catch (e) {}
      state.session = null; state.me = null;
      authMode = 'login';
      renderAuth();
      toast('No pudimos cargar tu perfil. Vuelve a entrar.');
      return;
    }
    state.me = profile;
    if (profile.suspended) { state.suspended = true; renderSuspended(); return; }
    state.suspended = false;
    state.profileEdit = false;
    await Promise.all([loadUsersAndFollows(), loadServices()]);
    parseRoute();
    await ensureRouteData(state.route, state.params);
    renderShell({ scroll: true });
    if (state.pendingService) {
      const code = state.pendingService;
      state.pendingService = null;
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
      await openHireModal(code);
    }
  }

  async function doLogout() {
    closeModal();
    try { await sb.auth.signOut(); } catch (e) {}
    state.session = null; state.me = null; state.suspended = false;
    resetUserState();
    authMode = 'login';
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    renderAuth();
    window.scrollTo(0, 0);
  }

  /* ---------- html bits ---------- */
  function brandHTML(link = '#/inicio') {
    return `<a class="brand" href="${link}" aria-label="R/DEV /NEXO, inicio"><span class="brand-tile" aria-hidden="true">R/</span><span class="brand-name">R/DEV</span><span class="brand-sub">/NEXO</span></a>`;
  }
  function avatarHTML(user, extra = '') {
    const initial = ((user && (user.display_name || user.username)) || '?').trim().charAt(0).toUpperCase() || '?';
    const cls = 'avatar' + (extra ? ' ' + extra : '') + (user && user.role === 'admin' ? ' is-admin' : '');
    return `<span class="${cls}" aria-hidden="true">${esc(initial)}</span>`;
  }
  function followBtnHTML(user, size = 'btn-sm') {
    if (!user || !state.me || user.id === state.me.id || user.suspended) return '';
    const following = state.following.has(user.id);
    return `<button class="btn ${size} ${following ? 'btn-ghost' : ''}" type="button" data-action="follow" data-follow="${esc(user.id)}" data-following="${following ? '1' : '0'}" aria-pressed="${following}">${following ? 'Siguiendo' : 'Seguir'}</button>`;
  }
  function emptyHTML(title, text, cta = '') {
    return `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>${cta}</div>`;
  }
  function pathHTML(route) { return `<span class="path">rdev/<b>${esc(route)}</b></span>`; }

  function composerHTML(placeholder = '¿Qué está pasando en tu negocio?') {
    const draft = state.draft || '';
    return `<form class="card composer js-composer" autocomplete="off">
      <div class="composer-top">
        ${avatarHTML(state.me)}
        <textarea id="composerText" class="composer-input" name="content" rows="2" maxlength="600" placeholder="${esc(placeholder)}" aria-label="Escribir publicación">${esc(draft)}</textarea>
      </div>
      <div class="composer-foot">
        <span class="composer-count" id="composerCount">${draft.length}/600</span>
        <button class="btn btn-sm" type="submit">Publicar <span class="arr">→</span></button>
      </div>
    </form>`;
  }

  function postHTML(p) {
    const a = p.author || { username: '?', display_name: 'Usuario' };
    const liked = p.likes.some(l => l.user_id === state.me.id);
    const count = p.likes.length;
    const canDel = p.author_id === state.me.id || isAdmin();
    const own = p.author_id === state.me.id;
    return `<article class="post card" data-post-id="${esc(p.id)}">
      <header class="post-head">
        <a class="avatar-link" href="#/u/${esc(a.username)}" aria-label="Ver perfil de ${esc(a.display_name || a.username)}">${avatarHTML(a)}</a>
        <div class="post-who">
          <div class="post-who-line"><a class="post-author" href="#/u/${esc(a.username)}">${esc(a.display_name || a.username)}</a>${a.role === 'admin' ? '<span class="chip chip--admin">Admin</span>' : ''}</div>
          <span class="post-meta">@${esc(a.username)} · ${timeAgo(p.created_at)}</span>
        </div>
        <div class="post-tools">
          ${own ? '' : followBtnHTML(a, 'btn-xs')}
          ${canDel ? `<button class="post-del" type="button" data-action="post-del" data-post="${esc(p.id)}">Eliminar</button>` : ''}
        </div>
      </header>
      <p class="post-content">${esc(p.content)}</p>
      <footer class="post-actions">
        <button class="act ${liked ? 'liked' : ''}" type="button" data-action="like" data-post="${esc(p.id)}" aria-pressed="${liked}" aria-label="Me gusta">
          <span class="act-heart" aria-hidden="true">${liked ? '♥' : '♡'}</span><span>Me gusta</span><span class="act-count">${count}</span>
        </button>
      </footer>
    </article>`;
  }

  function suggestionsHTML(limit = 3) {
    const list = state.users.filter(u => u.id !== state.me.id && !u.suspended && !state.following.has(u.id)).slice(0, limit);
    const rows = list.map(u => `<div class="suggest-row">
      <a class="avatar-link" href="#/u/${esc(u.username)}" aria-label="Ver perfil de ${esc(u.display_name || u.username)}">${avatarHTML(u, 'avatar--sm')}</a>
      <div class="suggest-id">
        <a class="suggest-name" href="#/u/${esc(u.username)}">${esc(u.display_name || u.username)}</a>
        <span class="suggest-handle">@${esc(u.username)}${u.role === 'admin' ? ' · Admin' : ''}</span>
      </div>
      ${followBtnHTML(u, 'btn-xs')}
    </div>`).join('');
    return `<section class="card sec">
      <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">A quién seguir</h2><a class="sec-link" href="#/explorar">Explorar →</a></div>
      ${rows || `<p class="hint">${state.users.length <= 1 ? 'Cuando se registren más personas, aparecerán aquí.' : 'Ya sigues a todas las personas de /NEXO.'}</p>`}
    </section>`;
  }

  function kaiCardHTML() {
    return `<section class="card sec">
      <span class="path">rdev/<b>agente-01</b></span>
      <div class="row" style="gap:12px;flex-wrap:nowrap;align-items:center">
        <img src="assets/kai-avatar.jpg" alt="" width="46" height="46" style="width:46px;height:46px;object-fit:cover;object-position:50% 20%;border-radius:50%;border:1px solid var(--volt);flex:none" loading="lazy">
        <div><h3 class="sec-title" style="font-size:1.05rem">KAI</h3><p class="hint" style="margin-top:2px">Tu agente en /NEXO</p></div>
      </div>
      <p style="font-size:.9rem;color:var(--soft);line-height:1.5">Web, marca y asistente virtual, con precios claros y contratación desde tu cuenta.</p>
      <a class="btn btn-sm btn-block" href="#/agentes">Ver servicios <span class="arr">→</span></a>
    </section>`;
  }

  function adminMiniBanner() {
    if (!isAdmin()) return '';
    const pend = state.hires.filter(h => h.status === 'pendiente').length;
    return `<div class="admin-banner card">
      <div><strong>Modo administrador activo</strong><span>Tienes tu cuenta normal + el panel de administrador.${pend ? ` ${pend} solicitud${pend === 1 ? '' : 'es'} pendiente${pend === 1 ? '' : 's'}.` : ''}</span></div>
      <a class="btn btn-sm" href="#/admin">Abrir panel de admin <span class="arr">→</span></a>
    </div>`;
  }

  function hireCardHTML(h) {
    const st = STATUS[h.status] || { label: h.status, help: '' };
    const svc = serviceByCode(h.service_code);
    return `<article class="hire-card card">
      <div class="hire-top">
        <div>
          <span class="mono">rdev/hire/${esc(h.id.slice(0, 8))} · ${esc(fmtDate(h.created_at))}</span>
          <h3 class="hire-name" style="margin-top:4px">${esc(svc ? svc.name : h.service_code)}</h3>
          <div class="hire-price"><b>${priceLabel(h.price_usd)}</b><span>USD · ${esc(h.period)}</span></div>
        </div>
        <span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>
      </div>
      ${h.business_name ? `<p class="hint">Negocio: ${esc(h.business_name)}</p>` : ''}
      ${h.notes ? `<div class="hire-notes">${esc(h.notes)}</div>` : ''}
      ${h.admin_note ? `<div class="hire-admin-note"><b>R/DEV:</b> ${esc(h.admin_note)}</div>` : ''}
      <div class="hire-foot">
        <p class="hire-state">${esc(st.help)}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-action="hire" data-service="${esc(h.service_code)}">Volver a contratar</button>
      </div>
    </article>`;
  }

  /* ---------- boot / suspended ---------- */
  function renderBoot() {
    const app = $('#app');
    if (app) app.innerHTML = '<div class="boot"><div class="boot-mark" aria-hidden="true">R/</div><p class="boot-txt">Cargando /NEXO…</p></div>';
  }

  function renderSuspended() {
    $('#app').innerHTML = `<div class="gate"><div class="gate-card card">
      ${pathHTML('cuenta-suspendida')}
      <h1>Tu cuenta está suspendida.</h1>
      <p>Si crees que es un error, escríbele a R/DEV por Instagram (@rdev.lab) para revisarlo.</p>
      <div class="row"><button class="btn" type="button" data-action="logout">Cerrar sesión</button><a class="btn btn-ghost" href="${esc(CFG.IG_URL)}" target="_blank" rel="noopener">Escribir a @rdev.lab</a></div>
    </div></div>`;
  }

  /* ---------- auth ---------- */
  function renderAuth() {
    const pending = state.pendingService ? serviceByCode(state.pendingService) : null;
    const svcHint = pending
      ? `<p class="form-ok" style="margin:0">Vas a contratar: <b>${esc(pending.name)}</b> (${priceLabel(pending.price_usd)} USD · ${esc(pending.period)}). ${authMode === 'signup' ? 'Crea tu cuenta' : 'Entra'} para continuar.</p>`
      : '';
    const loginForm = `<form class="form-grid" id="form-login" novalidate>
        <label class="field"><span>Usuario o correo</span><input class="input" name="identifier" id="loginId" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Tu usuario" required></label>
        <label class="field"><span>Clave</span><input class="input" name="password" type="password" autocomplete="current-password" placeholder="Tu clave" required></label>
        <div id="authMsgSlot"></div>
        <button class="btn btn-block" type="submit">Entrar <span class="arr">→</span></button>
        <p class="auth-foot">¿Aún no tienes cuenta? <button class="auth-link" type="button" data-action="auth-tab" data-mode="signup">Crea una gratis</button></p>
      </form>`;
    const signupForm = `<form class="form-grid" id="form-signup" novalidate>
        <label class="field"><span>Usuario</span><input class="input" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="Ej.: rafael (3 a 20: letras, números, _)" required></label>
        <label class="field"><span>Nombre visible</span><input class="input" name="display_name" maxlength="60" placeholder="Ej.: Rafael Morín" required></label>
        <label class="field"><span>Clave (mínimo 6)</span><input class="input" name="password" type="password" autocomplete="new-password" minlength="6" placeholder="Crea tu clave" required></label>
        <label class="field"><span>Repite la clave</span><input class="input" name="password2" type="password" autocomplete="new-password" minlength="6" placeholder="Repite tu clave" required></label>
        <div id="authMsgSlot"></div>
        <button class="btn btn-block" type="submit">Crear mi cuenta <span class="arr">→</span></button>
        <p class="auth-foot">¿Ya tienes cuenta? <button class="auth-link" type="button" data-action="auth-tab" data-mode="login">Entra aquí</button></p>
      </form>`;
    $('#app').innerHTML = `<div class="auth">
      <div class="auth-wrap">
        <div class="auth-copy">
          ${brandHTML('index.html')}
          <h1 class="auth-title">Tu negocio, con su propio <span class="stroke">agente.</span></h1>
          <p class="lead">Entra a R/DEV /NEXO: publica en el feed, sigue personas, explora la comunidad y contrata a KAI desde tu cuenta.</p>
          <ul class="auth-checks" aria-label="Servicios">
            <li>Web $30</li><li>Branding $15</li><li>Asistente $5/mes</li>
          </ul>
          <div class="auth-note">
            <img src="assets/kai-avatar.jpg" alt="" width="54" height="54">
            <p><b>KAI</b> es tu agente: te orienta, arma tu solicitud y te acompaña dentro del ecosistema.</p>
          </div>
        </div>
        <div class="auth-card">
          <span class="path">rdev/<b>acceso</b></span>
          <div class="auth-tabs" role="tablist" aria-label="Entrar o crear cuenta">
            <button class="auth-tab ${authMode === 'login' ? 'is-on' : ''}" type="button" role="tab" aria-selected="${authMode === 'login'}" data-action="auth-tab" data-mode="login">Entrar</button>
            <button class="auth-tab ${authMode === 'signup' ? 'is-on' : ''}" type="button" role="tab" aria-selected="${authMode === 'signup'}" data-action="auth-tab" data-mode="signup">Crear cuenta</button>
          </div>
          <h2>${authMode === 'login' ? 'Entra a /NEXO.' : 'Crea tu cuenta.'}</h2>
          ${svcHint}
          ${authMode === 'login' ? loginForm : signupForm}
          <p class="hint">Tu cuenta usa usuario y clave, sin necesidad de correo. Espacio para la comunidad de R/DEV: sin spam.</p>
          <p class="auth-foot" style="margin-top:-4px"><a class="auth-link" href="index.html" style="text-decoration:none">← Volver a la web de /NEXO</a></p>
        </div>
      </div>
    </div>`;
    window.scrollTo(0, 0);
  }

  function setAuthMsg(msg) {
    const el = $('#authMsgSlot');
    if (el) el.innerHTML = msg ? `<p class="form-err" role="alert">${esc(msg)}</p>` : '';
  }

  function friendlyAuthError(error, mode) {
    const m = String((error && error.message) || '').toLowerCase();
    if (m.includes('invalid login')) return 'Usuario o clave incorrectos.';
    if (m.includes('already') || m.includes('registered') || m.includes('exists')) return 'Ese usuario ya está registrado. Prueba con otro o inicia sesión.';
    if (m.includes('password') && (m.includes('least') || m.includes('short') || m.includes('length'))) return 'La clave debe tener al menos 6 caracteres.';
    if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera un momento y vuelve a probar.';
    if (m.includes('fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
    return (mode === 'signup' ? 'No se pudo crear la cuenta. ' : 'No se pudo entrar. ') + ((error && error.message) || 'Intenta de nuevo.');
  }

  async function submitLogin(form) {
    const fd = new FormData(form);
    const idf = String(fd.get('identifier') || '').trim();
    const pass = String(fd.get('password') || '');
    if (!idf || !pass) { setAuthMsg('Escribe tu usuario y tu clave.'); return; }
    const email = idf.includes('@') ? idf.toLowerCase() : `${idf.toLowerCase()}@${CFG.EMAIL_DOMAIN}`;
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Entrando…'; }
    const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Entrar <span class="arr">→</span>'; }
      setAuthMsg(friendlyAuthError(error, 'login'));
      return;
    }
    setAuthMsg('');
    await applySession(data.session);
  }

  async function submitSignup(form) {
    const fd = new FormData(form);
    const username = String(fd.get('username') || '').trim().toLowerCase();
    const display_name = String(fd.get('display_name') || '').trim();
    const pass = String(fd.get('password') || '');
    const pass2 = String(fd.get('password2') || '');
    if (!/^[a-z0-9_]{3,20}$/.test(username)) { setAuthMsg('El usuario debe tener entre 3 y 20 caracteres: letras minúsculas, números o guion bajo (_).'); return; }
    if (!display_name) { setAuthMsg('Escribe tu nombre visible.'); return; }
    if (pass.length < 6) { setAuthMsg('La clave debe tener al menos 6 caracteres.'); return; }
    if (pass !== pass2) { setAuthMsg('Las claves no coinciden.'); return; }
    const email = `${username}@${CFG.EMAIL_DOMAIN}`;
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Creando cuenta…'; }
    const { data, error } = await sb.auth.signUp({ email, password: pass, options: { data: { username, display_name } } });
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Crear mi cuenta <span class="arr">→</span>'; }
      setAuthMsg(friendlyAuthError(error, 'signup'));
      return;
    }
    if (data.session) {
      setAuthMsg('');
      toast('¡Cuenta creada! Bienvenido a /NEXO.');
      await applySession(data.session);
      return;
    }
    const si = await sb.auth.signInWithPassword({ email, password: pass });
    if (si.error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Crear mi cuenta <span class="arr">→</span>'; }
      setAuthMsg('Ese usuario ya existe o no se pudo iniciar sesión. Prueba entrando con tu clave.');
      return;
    }
    toast('¡Cuenta creada! Bienvenido a /NEXO.');
    await applySession(si.data.session);
  }

  /* ---------- shell ---------- */
  function renderShell(opts = {}) {
    const me = state.me;
    if (!me) return;
    const active = state.route === 'user' ? 'explorar' : state.route;
    const nav = [
      ['inicio', '01', 'Inicio', '#/inicio'],
      ['feed', '02', 'Feed', '#/feed'],
      ['explorar', '03', 'Explorar', '#/explorar'],
      ['agentes', '04', 'Agentes', '#/agentes'],
      ['contrataciones', '05', 'Contrataciones', '#/contrataciones'],
      ['perfil', '06', 'Mi perfil', '#/perfil']
    ];
    const sideLinks = nav.map(([key, no, label, href]) =>
      `<a class="side-link ${active === key ? 'is-on' : ''}" href="${href}"${active === key ? ' aria-current="page"' : ''}><span class="side-no">${no}</span>${label}</a>`
    ).join('') + (me.role === 'admin'
      ? `<a class="side-link ${active === 'admin' ? 'is-on' : ''}" href="#/admin"${active === 'admin' ? ' aria-current="page"' : ''}><span class="side-no">07</span>Admin<span class="side-admin">ADMIN</span></a>`
      : '');
    const tabs = [
      ['inicio', 'Inicio', ICON.inicio], ['feed', 'Feed', ICON.feed], ['explorar', 'Explorar', ICON.explorar],
      ['agentes', 'Agentes', ICON.agentes], ['perfil', 'Perfil', ICON.perfil]
    ].map(([key, label, icon]) =>
      `<a class="tab ${active === key ? 'is-on' : ''}" href="#/${key}"${active === key ? ' aria-current="page"' : ''}>${icon}<span>${label}</span></a>`
    ).join('');

    $('#app').innerHTML = `<header class="topbar">
        <div class="topbar-in">
          ${brandHTML('#/inicio')}
          <div class="topbar-right">
            ${me.role === 'admin' ? '<a class="topbar-admin" href="#/admin">Admin</a>' : ''}
            <a class="topbar-link" href="index.html">Sitio público ↗</a>
            <a class="topbar-user" href="#/perfil" aria-label="Ir a mi perfil">${avatarHTML(me, 'avatar--sm')}<span class="topbar-uname">@${esc(me.username)}</span></a>
          </div>
        </div>
      </header>
      <div class="shell">
        <aside class="side">
          <nav class="side-nav" aria-label="Navegación principal">${sideLinks}</nav>
          <div class="side-foot">
            <div class="side-me">${avatarHTML(me)}<div class="side-me-id"><span class="side-me-name">${esc(me.display_name || me.username)}</span><span class="side-me-handle">@${esc(me.username)}${me.role === 'admin' ? ' · Admin' : ''}</span></div></div>
            <button class="btn btn-ghost btn-sm btn-block" type="button" data-action="logout">Cerrar sesión</button>
          </div>
        </aside>
        <main class="view" id="view" tabindex="-1">${renderView()}</main>
      </div>
      <nav class="tabbar" aria-label="Navegación inferior">${tabs}</nav>`;
    if (opts.scroll) window.scrollTo(0, 0);
  }

  function renderView() {
    switch (state.route) {
      case 'inicio': return viewInicio();
      case 'feed': return viewFeed();
      case 'explorar': return viewExplorar();
      case 'agentes': return viewAgentes();
      case 'contrataciones': return viewContrataciones();
      case 'perfil': return viewPerfil(state.me, true);
      case 'user': return viewPerfil(state.profileUser, false);
      case 'admin': return viewAdmin();
      default: return viewInicio();
    }
  }

  /* ---------- view: inicio ---------- */
  function viewInicio() {
    const me = state.me;
    const myPosts = state.feed.posts.filter(p => p.author_id === me.id);
    const recent = state.feed.posts.slice(0, 3);
    const hires = state.hires.slice(0, 3);
    const stats = [
      ['Publicaciones', myPosts.length, 'tuyas', '#/perfil'],
      ['Seguidores', countFollowers(me.id), 'personas', '#/perfil'],
      ['Siguiendo', state.following.size, 'cuentas', '#/explorar'],
      ['Contrataciones', state.hires.length, 'con KAI', '#/contrataciones']
    ];
    const statHTML = stats.map(([k, v, s, href]) => `<a class="stat" href="${href}"><span class="stat-k">${k}</span><span class="stat-v${k === 'Contrataciones' && v > 0 ? ' hot' : ''}">${v}</span><span class="stat-s">${s}</span></a>`).join('');
    const hiresHTML = hires.length ? hires.map(h => {
      const st = STATUS[h.status] || { label: h.status };
      const svc = serviceByCode(h.service_code);
      return `<a class="mini-hire" href="#/contrataciones">
        <div class="suggest-id"><span class="suggest-name">${esc(svc ? svc.name : h.service_code)}</span><span class="suggest-handle">${priceLabel(h.price_usd)} USD · ${esc(h.period)}</span></div>
        <span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>
      </a>`;
    }).join('') : `<p class="hint">Aún no has contratado a KAI. Mira los servicios y empieza por el que necesites.</p>`;
    const recentHTML = recent.length ? recent.map(p => postHTML(p)).join('') : emptyHTML('Todavía no hay publicaciones', 'Sé el primero en contar algo. Escribe arriba y aparece en el feed.', '');
    return `<header class="view-head">
        ${pathHTML('inicio')}
        <h1 class="view-title">Hola, ${esc(me.display_name || me.username)}.</h1>
        <p class="view-sub">Tu panel en R/DEV /NEXO. Publica, sigue personas y contrata a KAI desde aquí.</p>
      </header>
      ${adminMiniBanner()}
      <div class="stat-grid">${statHTML}</div>
      <div class="dash-grid">
        <div class="stack">
          ${composerHTML('Cuenta algo a la comunidad de /NEXO…')}
          <div>
            <div class="sec-head"><h2 class="sec-title">Últimas publicaciones</h2><a class="sec-link" href="#/feed">Ver todo el feed →</a></div>
            <div class="post-list">${recentHTML}</div>
          </div>
        </div>
        <aside class="stack">
          <section class="card sec">
            <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Tus contrataciones</h2><a class="sec-link" href="#/contrataciones">Ver todas →</a></div>
            ${hiresHTML}
            <a class="btn btn-ghost btn-sm btn-block" href="#/agentes">Contratar a KAI <span class="arr">→</span></a>
          </section>
          ${suggestionsHTML(3)}
          ${kaiCardHTML()}
        </aside>
      </div>`;
  }

  /* ---------- view: feed ---------- */
  function viewFeed() {
    const isFollowing = state.feed.kind === 'following';
    const list = state.feed.posts.filter(p => !isFollowing || p.author_id === state.me.id || state.following.has(p.author_id));
    let listHTML;
    if (list.length) listHTML = list.map(p => postHTML(p)).join('');
    else if (isFollowing) listHTML = emptyHTML('Tu feed “Siguiendo” está vacío', 'Sigue a más personas para ver aquí sus publicaciones, o vuelve a “Para ti”.', '<a class="btn btn-sm" href="#/explorar">Explorar personas <span class="arr">→</span></a>');
    else listHTML = emptyHTML('Aún no hay publicaciones', 'Sé el primero en publicar algo en /NEXO. Escribe arriba y toca “Publicar”.', '');
    return `<header class="view-head">
        ${pathHTML('feed')}
        <h1 class="view-title">El feed de /NEXO.</h1>
        <p class="view-sub">Lo que comparte la comunidad. Publica lo tuyo, da me gusta y sigue a quienes te interesan.</p>
      </header>
      <div class="feed-layout">
        <div class="stack">
          ${composerHTML()}
          <div class="seg" role="tablist" aria-label="Filtrar publicaciones">
            <button class="seg-btn ${!isFollowing ? 'is-on' : ''}" type="button" role="tab" aria-selected="${!isFollowing}" data-action="feed-tab" data-kind="all">Para ti</button>
            <button class="seg-btn ${isFollowing ? 'is-on' : ''}" type="button" role="tab" aria-selected="${isFollowing}" data-action="feed-tab" data-kind="following">Siguiendo</button>
          </div>
          <div class="post-list" id="feedList">${listHTML}</div>
        </div>
        <aside class="stack">
          ${suggestionsHTML(4)}
          ${kaiCardHTML()}
        </aside>
      </div>`;
  }

  /* ---------- view: explorar ---------- */
  function exploreListHTML() {
    const q = state.exploreQuery.trim().toLowerCase();
    const others = state.users.filter(u => u.id !== state.me.id && !u.suspended);
    if (!others.length) return emptyHTML('Todavía estás solo por aquí', 'Cuando se registren más personas aparecerán en este lugar. Comparte /NEXO para que se sumen.');
    const list = others.filter(u => !q || u.username.toLowerCase().includes(q) || String(u.display_name || '').toLowerCase().includes(q));
    if (!list.length) return emptyHTML('Sin resultados', `No encontramos a nadie que coincida con “${state.exploreQuery.trim()}”.`);
    return list.map(u => `<article class="user-card card">
      <a class="avatar-link" href="#/u/${esc(u.username)}" aria-label="Ver perfil de ${esc(u.display_name || u.username)}">${avatarHTML(u)}</a>
      <div class="user-info">
        <div class="user-line"><a class="user-name" href="#/u/${esc(u.username)}">${esc(u.display_name || u.username)}</a>${u.role === 'admin' ? '<span class="chip chip--admin">Admin</span>' : ''}</div>
        <span class="user-handle">@${esc(u.username)}</span>
        ${u.bio ? `<p class="user-bio">${esc(u.bio)}</p>` : ''}
        <div class="user-stats">
          <span><b data-followers-of="${esc(u.id)}">${countFollowers(u.id)}</b> seguidores</span>
          <span><b>${countFollowing(u.id)}</b> siguiendo</span>
          <span>Se unió ${esc(fmtDate(u.created_at))}</span>
        </div>
      </div>
      <div class="user-actions">${followBtnHTML(u)}<a class="btn btn-ghost btn-sm" href="#/u/${esc(u.username)}">Ver perfil</a></div>
    </article>`).join('');
  }

  function viewExplorar() {
    return `<header class="view-head">
        ${pathHTML('explorar')}
        <h1 class="view-title">Explora /NEXO.</h1>
        <p class="view-sub">Encuentra personas, mira sus perfiles y síguelas para ver sus publicaciones en tu feed.</p>
      </header>
      <div class="search-wrap">
        <input class="input" id="exploreSearch" type="search" placeholder="Buscar por nombre o @usuario…" aria-label="Buscar personas" value="${esc(state.exploreQuery)}" autocomplete="off">
      </div>
      <div class="user-list" id="exploreList">${exploreListHTML()}</div>`;
  }

  /* ---------- view: agentes ---------- */
  function viewAgentes() {
    const svcs = state.services;
    const cards = svcs.length ? svcs.map(s => {
      const feats = Array.isArray(s.features) ? s.features : [];
      return `<article class="svc-card${s.code === 'assistant' ? ' dark' : ''}">
        <div class="svc-top"><span class="svc-no">0${esc(String(s.sort || ''))}</span><span class="svc-tag">${esc(s.tagline || '')}</span></div>
        <h3 class="svc-name">${esc(s.name)}</h3>
        <p class="svc-desc">${esc(s.description)}</p>
        <div class="svc-price"><b>${priceLabel(s.price_usd)}</b><span>USD · ${esc(s.period)}</span></div>
        <ul class="svc-list">${feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
        <button class="btn svc-btn" type="button" data-action="hire" data-service="${esc(s.code)}">Contratar <span class="arr">→</span></button>
      </article>`;
    }).join('') : emptyHTML('Cargando servicios…', 'Si esto no cambia, recarga la página.', '');
    return `<header class="view-head">
        ${pathHTML('agentes')}
        <h1 class="view-title">Agentes de /NEXO.</h1>
        <p class="view-sub">Contrata a KAI y recibe tu web, tu marca y un asistente virtual que te acompaña.</p>
      </header>
      <section class="kai-hero card">
        <div class="kai-copy">
          ${pathHTML('agente-01')}
          <h2 class="kai-title">KAI</h2>
          <p class="lead">Tu agente en R/DEV /NEXO. Es futurista y habla claro: te orienta, arma tu solicitud y se queda contigo si contratas el plan Asistente.</p>
          <dl class="kai-facts">
            <div><dt>Hace</dt><dd>Web, marca y asistente virtual</dd></div>
            <div><dt>Estilo</dt><dd>Futurista, directo, sin humo</dd></div>
            <div><dt>Estado</dt><dd>Disponible para contratar</dd></div>
          </dl>
          <div class="row">
            <button class="btn btn-sm" type="button" data-action="scroll-to" data-target="#contratar">Ver servicios <span class="arr">↓</span></button>
            <a class="btn btn-ghost btn-sm" href="#/contrataciones">Mis contrataciones</a>
          </div>
        </div>
        <div class="kai-frame">
          <img src="assets/kai.jpg" alt="KAI, el primer agente de R/DEV /NEXO" width="1200" height="1200" loading="lazy" decoding="async">
        </div>
      </section>
      <div class="sec-head" id="contratar"><h2 class="sec-title">Servicios de KAI</h2><span class="hint">Precios en USD · sin pago en línea por ahora</span></div>
      <div class="svc-grid">${cards}</div>
      <p class="svc-note">Al contratar, tu solicitud queda registrada en tu cuenta y R/DEV te escribe por Instagram (${esc(CFG.IG_HANDLE)}) para coordinar el pago y el arranque. Puedes seguir el estado en <a class="link-volt" href="#/contrataciones">Mis contrataciones</a>.</p>`;
  }

  /* ---------- view: contrataciones ---------- */
  function viewContrataciones() {
    const list = state.hires.length
      ? state.hires.map(h => hireCardHTML(h)).join('')
      : emptyHTML('Todavía no has contratado a KAI', 'Elige el servicio que tu negocio necesita y envía tu solicitud. Queda registrada en tu cuenta.', '<a class="btn btn-sm" href="#/agentes">Ver servicios de KAI <span class="arr">→</span></a>');
    return `<header class="view-head">
        ${pathHTML('contrataciones')}
        <h1 class="view-title">Mis contrataciones.</h1>
        <p class="view-sub">Aquí ves el estado de cada servicio que pediste a KAI. R/DEV actualiza el estado y te deja notas.</p>
      </header>
      <div class="hire-list">${list}</div>
      <div class="row" style="margin-top:18px"><a class="btn btn-ghost btn-sm" href="#/agentes">+ Contratar otro servicio</a></div>`;
  }

  /* ---------- view: perfil / usuario ---------- */
  function viewPerfil(user, isMe) {
    if (!user) {
      return `<header class="view-head">
          ${pathHTML('perfil')}
          <h1 class="view-title">No encontramos a esa persona.</h1>
          <p class="view-sub">Puede que el usuario no exista o haya cambiado de nombre.</p>
        </header>
        <a class="btn" href="#/explorar">Volver a Explorar</a>`;
    }
    const posts = state.feed.posts.filter(p => p.author_id === user.id);
    const editForm = (isMe && state.profileEdit) ? `<form class="profile-edit" id="form-profile">
        <label class="field"><span>Nombre visible</span><input class="input" name="display_name" maxlength="60" value="${esc(user.display_name || '')}" required></label>
        <label class="field"><span>Bio (opcional)</span><textarea class="input" name="bio" rows="3" maxlength="280" placeholder="Cuenta en una línea a qué te dedicas…">${esc(user.bio || '')}</textarea></label>
        <div class="row"><button class="btn btn-sm" type="submit">Guardar cambios</button><button class="btn btn-ghost btn-sm" type="button" data-action="profile-edit-toggle">Cancelar</button></div>
      </form>` : '';
    const bioHTML = user.bio
      ? `<p class="profile-bio">${esc(user.bio)}</p>`
      : (isMe && !state.profileEdit ? '<p class="hint">Aún no tienes bio. Toca “Editar perfil” para agregarla.</p>' : '');
    const postsHTML = posts.length
      ? posts.map(p => postHTML(p)).join('')
      : (isMe
        ? emptyHTML('Aún no has publicado nada', 'Cuenta algo en el feed para que la comunidad te conozca.', '<a class="btn btn-sm" href="#/feed">Ir al feed <span class="arr">→</span></a>')
        : emptyHTML('Sin publicaciones', 'Esta persona todavía no ha publicado nada en /NEXO.'));
    return `<article class="profile-head card">
        <div class="profile-top">
          ${avatarHTML(user, 'avatar--lg')}
          <div class="profile-id">
            ${pathHTML(isMe ? 'mi-perfil' : 'usuario')}
            <h1 class="profile-name">${esc(user.display_name || user.username)}</h1>
            <div class="row" style="gap:7px">
              <span class="profile-handle">@${esc(user.username)}</span>
              ${user.role === 'admin' ? '<span class="chip chip--admin">Admin</span>' : ''}
              ${user.suspended ? '<span class="chip chip--cancelado">Suspendido</span>' : ''}
            </div>
          </div>
          <div class="row">
            ${isMe ? `<button class="btn btn-sm ${state.profileEdit ? 'btn-ghost' : ''}" type="button" data-action="profile-edit-toggle">${state.profileEdit ? 'Cerrar edición' : 'Editar perfil'}</button>` : followBtnHTML(user)}
          </div>
        </div>
        ${bioHTML}
        <div class="profile-stats">
          <div><b>${posts.length}</b><span>Publicaciones</span></div>
          <div><b data-followers-of="${esc(user.id)}">${countFollowers(user.id)}</b><span>Seguidores</span></div>
          <div><b>${countFollowing(user.id)}</b><span>Siguiendo</span></div>
        </div>
        <div class="row" style="justify-content:space-between">
          <span class="hint">Se unió el ${esc(fmtDate(user.created_at))}</span>
          <div class="row">
            ${isMe && user.role === 'admin' ? '<a class="sec-link" href="#/admin">Abrir panel de admin →</a>' : ''}
            ${isMe ? '<button class="btn btn-ghost btn-xs" type="button" data-action="logout">Cerrar sesión</button>' : ''}
          </div>
        </div>
        ${editForm}
      </article>
      <div class="sec-head" style="margin-top:22px"><h2 class="sec-title">Publicaciones</h2><span class="hint">${posts.length} en total</span></div>
      <div class="post-list">${postsHTML}</div>`;
  }

  /* ---------- view: admin ---------- */
  function viewAdmin() {
    if (!isAdmin()) {
      return `<div class="gate-card card" style="margin:24px auto"><h1>Solo administradores.</h1><p>Esta sección es solo para el administrador de /NEXO.</p><a class="btn" href="#/inicio">Volver al inicio</a></div>`;
    }
    const tab = state.admin.tab || 'resumen';
    const hires = state.admin.hires || [];
    const posts = state.admin.posts || [];
    const users = state.users || [];
    const pend = hires.filter(h => h.status === 'pendiente').length;
    const seg = `<div class="seg admin-tabs" role="tablist" aria-label="Secciones de administración">
        ${[['resumen', 'Resumen'], ['contrataciones', `Contrataciones${hires.length ? ' (' + hires.length + ')' : ''}`], ['usuarios', `Usuarios (${users.length})`], ['publicaciones', `Publicaciones (${posts.length})`], ['servicios', 'Servicios']].map(([k, label]) =>
          `<button class="seg-btn ${tab === k ? 'is-on' : ''}" type="button" role="tab" aria-selected="${tab === k}" data-action="admin-tab" data-tab="${k}">${label}</button>`).join('')}
      </div>`;
    let body = '';
    if (tab === 'resumen') {
      const stats = [
        ['Usuarios', users.length, 'registrados', 'usuarios'],
        ['Publicaciones', posts.length, 'en el feed', 'publicaciones'],
        ['Contrataciones', hires.length, 'solicitudes', 'contrataciones'],
        ['Pendientes', pend, 'por atender', 'contrataciones']
      ].map(([k, v, s, t]) => `<button class="stat" type="button" data-action="admin-tab" data-tab="${t}" style="text-align:left;cursor:pointer;font:inherit;color:inherit"><span class="stat-k">${k}</span><span class="stat-v${k === 'Pendientes' && v > 0 ? ' hot' : ''}">${v}</span><span class="stat-s">${s}</span></button>`).join('');
      const recentHires = hires.slice(0, 4).map(h => {
        const u = h.user || {};
        const st = STATUS[h.status] || { label: h.status };
        const svc = serviceByCode(h.service_code);
        return `<div class="mini-hire" style="cursor:default">
          <div class="suggest-id"><span class="suggest-name">${esc(svc ? svc.name : h.service_code)} · <span style="color:var(--volt)">${priceLabel(h.price_usd)}</span></span><span class="suggest-handle">@${esc(u.username || '—')} · ${timeAgo(h.created_at)}</span></div>
          <span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>
        </div>`;
      }).join('') || '<p class="hint">Aún no hay contrataciones.</p>';
      const recentPosts = posts.slice(0, 3).map(p => `<div class="mini-hire" style="cursor:default">
          <div class="suggest-id"><span class="suggest-name">@${esc(p.author ? p.author.username : '—')}</span><span class="suggest-handle">${esc((p.content || '').slice(0, 70))}${(p.content || '').length > 70 ? '…' : ''}</span></div>
          <span class="hint">${timeAgo(p.created_at)}</span>
        </div>`).join('') || '<p class="hint">Sin publicaciones todavía.</p>';
      body = `<div class="stat-grid" style="margin-bottom:18px">${stats}</div>
        <div class="dash-grid">
          <section class="card sec">
            <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Contrataciones recientes</h2><button class="sec-link" type="button" data-action="admin-tab" data-tab="contrataciones" style="background:none;border:0;cursor:pointer;padding:0;font:inherit;font-family:var(--mono);font-size:.56rem;letter-spacing:.07em;text-transform:uppercase;color:var(--volt)">Gestionar →</button></div>
            ${recentHires}
          </section>
          <section class="card sec">
            <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Últimas publicaciones</h2><button class="sec-link" type="button" data-action="admin-tab" data-tab="publicaciones" style="background:none;border:0;cursor:pointer;padding:0;font:inherit;font-family:var(--mono);font-size:.56rem;letter-spacing:.07em;text-transform:uppercase;color:var(--volt)">Moderar →</button></div>
            ${recentPosts}
          </section>
        </div>
        <p class="hint" style="margin-top:18px">Administrador único: @${esc(state.me.username)}. Como admin también tienes todas las funciones de un usuario normal: publicar, seguir, dar me gusta y contratar.</p>`;
    } else if (tab === 'contrataciones') {
      body = hires.length ? `<div class="stack">${hires.map(h => {
        const u = h.user || {};
        const st = STATUS[h.status] || { label: h.status };
        const svc = serviceByCode(h.service_code);
        return `<form class="admin-hire card" data-admin-hire="${esc(h.id)}">
          <div class="admin-hire-top">
            <div>
              <span class="mono">rdev/hire/${esc(h.id.slice(0, 8))} · ${esc(fmtDate(h.created_at))}</span>
              <h3>${esc(svc ? svc.name : h.service_code)} <b>${priceLabel(h.price_usd)} USD</b> <span class="hint" style="text-transform:uppercase">${esc(h.period)}</span></h3>
              <p class="hint">Cliente: <a class="link-volt" href="#/u/${esc(u.username || '')}">@${esc(u.username || '—')}</a> · ${esc(u.display_name || '')}</p>
              ${h.business_name ? `<p style="font-size:.9rem;color:var(--soft);margin-top:5px">Negocio: <b>${esc(h.business_name)}</b></p>` : ''}
              ${h.notes ? `<div class="hire-notes" style="margin-top:8px">${esc(h.notes)}</div>` : ''}
            </div>
            <span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>
          </div>
          <div class="admin-hire-form">
            <label class="field"><span>Estado</span><select class="input" name="status">${STATUS_ORDER.map(k => `<option value="${k}"${h.status === k ? ' selected' : ''}>${STATUS[k].label}</option>`).join('')}</select></label>
            <label class="field grow"><span>Nota para el cliente</span><input class="input" name="admin_note" maxlength="600" value="${esc(h.admin_note || '')}" placeholder="Ej.: Te escribo por Instagram para coordinar el pago"></label>
            <button class="btn btn-sm" type="submit">Guardar</button>
          </div>
        </form>`;
      }).join('')}</div>` : '<div class="admin-empty">Aún no hay contrataciones. Cuando alguien contrate a KAI, aparecerá aquí para que cambies su estado.</div>';
    } else if (tab === 'usuarios') {
      body = users.length ? `<div class="stack">${users.map(u => `<div class="admin-user card">
          ${avatarHTML(u)}
          <div class="admin-user-id">
            <div class="admin-user-name">${esc(u.display_name || u.username)} ${u.role === 'admin' ? '<span class="chip chip--admin">Admin único</span>' : ''} ${u.suspended ? '<span class="chip chip--cancelado">Suspendido</span>' : '<span class="chip chip--activo">Activo</span>'}</div>
            <span class="admin-user-handle">@${esc(u.username)} · se unió ${esc(fmtDate(u.created_at))} · ${countFollowers(u.id)} seguidores · ${countFollowing(u.id)} siguiendo</span>
          </div>
          <div class="admin-user-actions">
            ${u.role === 'admin'
              ? '<span class="hint">Administrador</span>'
              : `<button class="btn btn-sm ${u.suspended ? '' : 'btn-ghost'}" type="button" data-action="admin-suspend" data-user="${esc(u.id)}" data-suspend="${u.suspended ? '0' : '1'}">${u.suspended ? 'Reactivar cuenta' : 'Suspender'}</button>`}
            <a class="btn btn-ghost btn-sm" href="#/u/${esc(u.username)}">Ver perfil</a>
          </div>
        </div>`).join('')}</div>` : '<div class="admin-empty">Sin usuarios.</div>';
    } else if (tab === 'servicios') {
      const svcs = state.services || [];
      body = svcs.length ? `<div class="stack">${svcs.map(s => `<form class="card admin-hire" data-admin-service="${esc(s.code)}">
          <div class="admin-hire-top">
            <div>
              <span class="mono">rdev/servicio/${esc(s.code)}</span>
              <h3 style="font-size:1.05rem;font-weight:700;margin:3px 0 2px">${esc(s.name)}</h3>
              <p class="hint">Precio actual: <b style="color:var(--volt)">${priceLabel(s.price_usd)} USD · ${esc(s.period)}</b> · estado: ${s.active ? 'activo' : 'inactivo'}</p>
            </div>
            <span class="chip ${s.active ? 'chip--activo' : 'chip--cancelado'}">${s.active ? 'Activo' : 'Inactivo'}</span>
          </div>
          <div class="admin-hire-form">
            <label class="field" style="flex:0 1 140px"><span>Precio (USD)</span><input class="input" name="price_usd" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(Number(s.price_usd))}" required></label>
            <label class="field" style="flex:0 1 180px"><span>Periodo</span><select class="input" name="period">${['pago único', 'al mes'].map(p => `<option value="${p}"${s.period === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
            <label class="field" style="flex:0 0 auto;justify-items:start"><span>Visible para contratar</span><span class="row" style="min-height:46px"><input type="checkbox" name="active" ${s.active ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--volt)"> <span class="hint" style="color:var(--soft)">Activo</span></span></label>
            <button class="btn btn-sm" type="submit">Guardar</button>
          </div>
        </form>`).join('')}
        <p class="hint">Los cambios de precio se reflejan en tu panel y en la landing pública de /NEXO (se recargan al abrir la página). Los precios se guardan en USD.</p>
      </div>` : '<div class="admin-empty">No se pudieron cargar los servicios.</div>';
    } else {
      body = posts.length ? `<div class="stack">${posts.map(p => {
        const a = p.author || {};
        const likes = p.likes.length;
        return `<div class="admin-post card">
          <div class="admin-post-top">
            <span class="mono">rdev/post/${esc(p.id.slice(0, 8))} · <a class="link-volt" href="#/u/${esc(a.username || '')}">@${esc(a.username || '—')}</a> · ${timeAgo(p.created_at)} · ${likes} me gusta</span>
            <button class="post-del" type="button" data-action="post-del" data-post="${esc(p.id)}">Eliminar</button>
          </div>
          <p>${esc(p.content)}</p>
        </div>`;
      }).join('')}</div>` : '<div class="admin-empty">No hay publicaciones en el feed.</div>';
    }
    return `<header class="view-head">
        ${pathHTML('admin')}
        <h1 class="view-title">Panel de administrador.</h1>
        <p class="view-sub">Solo @${esc(state.me.username)}. Gestiona contrataciones, usuarios y publicaciones. Tu cuenta también funciona como la de cualquier usuario.</p>
      </header>
      ${seg}
      ${body}`;
  }

  /* ---------- modal ---------- */
  function openModal(html) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal" data-modal>${html}</div>`;
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    const root = $('#modal-root');
    if (root) root.innerHTML = '';
    document.body.style.overflow = '';
    state.lastHire = null;
  }

  async function openHireModal(code) {
    if (!state.me) { state.pendingService = code; renderAuth(); return; }
    if (!state.services.length) await loadServices();
    const s = serviceByCode(code);
    if (!s) { toast('Ese servicio no está disponible.'); return; }
    const feats = Array.isArray(s.features) ? s.features : [];
    openModal(`<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="hireTitle">
      <button class="modal-x" type="button" data-action="modal-close" aria-label="Cerrar">×</button>
      ${pathHTML('contratar/' + s.code)}
      <h2 class="modal-title" id="hireTitle">${esc(s.name)}</h2>
      <div class="dlg-price"><b>${priceLabel(s.price_usd)}</b><span>USD · ${esc(s.period)}</span></div>
      <p class="modal-desc">${esc(s.description)}</p>
      <ul class="dlg-list">${feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <form class="form-grid" id="form-hire" data-service="${esc(s.code)}" autocomplete="off">
        <label class="field"><span>Nombre de tu negocio (opcional)</span><input class="input" name="business_name" maxlength="120" placeholder="Ej.: Panadería La Esquina"></label>
        <label class="field"><span>¿Qué necesitas? (opcional)</span><textarea class="input" name="notes" rows="3" maxlength="800" placeholder="Cuéntale a KAI lo que tienes en mente…"></textarea></label>
        <p class="hint">Sin pago en línea por ahora: tu solicitud queda registrada en tu cuenta y R/DEV te escribe por Instagram (${esc(CFG.IG_HANDLE)}) para coordinar el pago y el arranque.</p>
        <div class="modal-actions">
          <button class="btn" type="submit">Enviar solicitud a R/DEV <span class="arr">→</span></button>
          <button class="btn btn-ghost" type="button" data-action="modal-close">Cancelar</button>
        </div>
      </form>
    </div>`);
    const first = $('#form-hire input');
    if (first) setTimeout(() => { try { first.focus(); } catch (e) {} }, 60);
  }

  async function submitHire(form) {
    const code = form.dataset.service;
    const s = serviceByCode(code);
    const fd = new FormData(form);
    const business_name = String(fd.get('business_name') || '').trim();
    const notes = String(fd.get('notes') || '').trim();
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Enviando…'; }
    const { data, error } = await sb.from('hires')
      .insert({ user_id: state.me.id, service_code: code, business_name, notes })
      .select('*').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Enviar solicitud a R/DEV <span class="arr">→</span>'; }
      toast('No se pudo enviar la solicitud: ' + error.message);
      return;
    }
    await loadMyHires();
    const svc = s || { name: code, price_usd: data.price_usd, period: data.period };
    const msg = `Hola R/DEV, soy @${state.me.username} en R/DEV /NEXO. Acabo de solicitar: ${svc.name} (${priceLabel(data.price_usd)} USD · ${data.period}).`
      + (data.business_name ? ` Negocio: ${data.business_name}.` : '')
      + (data.notes ? ` Detalles: ${data.notes}` : '');
    state.lastHire = { msg, id: data.id };
    openModal(`<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="hireDoneTitle">
      <button class="modal-x" type="button" data-action="modal-close" aria-label="Cerrar">×</button>
      <div class="hire-done">
        <div class="hire-done-mark" aria-hidden="true">✓</div>
        ${pathHTML('solicitud-enviada')}
        <h2 class="modal-title" id="hireDoneTitle">Solicitud enviada.</h2>
        <p class="modal-desc">KAI ya registró tu solicitud de <b>${esc(svc.name)}</b> (${priceLabel(data.price_usd)} USD · ${esc(data.period)}) en tu cuenta. R/DEV te escribe por Instagram para coordinar el pago y el arranque.</p>
        <div class="hire-summary">${esc(msg)}</div>
        <div class="modal-actions">
          <button class="btn" type="button" data-action="copy-ig">Copiar resumen y abrir Instagram <span class="arr">→</span></button>
          <a class="btn btn-ghost" href="#/contrataciones" data-action="modal-go">Ver mis contrataciones</a>
        </div>
        <p class="hint">También puedes seguir usando /NEXO normalmente. El estado de tu contratación cambia desde el panel de R/DEV.</p>
      </div>
    </div>`);
  }

  async function copyIg() {
    const msg = (state.lastHire && state.lastHire.msg) || '';
    let ok = false;
    if (msg) {
      try { await navigator.clipboard.writeText(msg); ok = true; }
      catch (e) {
        try {
          const ta = document.createElement('textarea');
          ta.value = msg; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok = true;
        } catch (e2) {}
      }
    }
    try { window.open(CFG.IG_URL || 'https://ig.me/m/rdev.lab', '_blank', 'noopener'); } catch (e) {}
    toast(ok ? 'Resumen copiado. Pégalo en el chat de Instagram y envíalo.' : 'Abrimos Instagram. Copia el resumen desde tu solicitud.');
  }

  /* ---------- actions ---------- */
  async function submitPost(form) {
    const ta = form.querySelector('textarea[name=content]');
    const content = String((ta && ta.value) || '').trim();
    if (!content) { toast('Escribe algo para publicar.'); if (ta) ta.focus(); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Publicando…'; }
    const { error } = await sb.from('posts').insert({ author_id: state.me.id, content });
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Publicar <span class="arr">→</span>'; }
      toast('No se pudo publicar: ' + error.message);
      return;
    }
    state.draft = '';
    await loadFeedPosts();
    toast('Publicado en el feed.');
    renderShell();
  }

  async function submitProfile(form) {
    const fd = new FormData(form);
    const display_name = String(fd.get('display_name') || '').trim();
    const bio = String(fd.get('bio') || '').trim();
    if (!display_name) { toast('Escribe un nombre visible.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const { data, error } = await sb.from('profiles').update({ display_name, bio }).eq('id', state.me.id).select('*').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar cambios'; }
      toast('No se pudo guardar: ' + error.message);
      return;
    }
    state.me = data;
    const u = state.users.find(x => x.id === data.id);
    if (u) Object.assign(u, data);
    state.profileEdit = false;
    toast('Perfil actualizado.');
    renderShell();
  }

  async function submitAdminHire(form) {
    const id = form.dataset.adminHire;
    const fd = new FormData(form);
    const status = String(fd.get('status') || 'pendiente');
    const admin_note = String(fd.get('admin_note') || '').trim();
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const { data, error } = await sb.from('hires').update({ status, admin_note }).eq('id', id).select('*').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
      toast('No se pudo guardar: ' + error.message);
      return;
    }
    const h = state.admin.hires.find(x => x.id === id);
    if (h) { h.status = data.status; h.admin_note = data.admin_note; h.updated_at = data.updated_at; }
    const mine = state.hires.find(x => x.id === id);
    if (mine) { mine.status = data.status; mine.admin_note = data.admin_note; mine.updated_at = data.updated_at; }
    toast('Contratación actualizada.');
    renderShell();
  }

  async function submitAdminService(form) {
    const code = form.dataset.adminService;
    const fd = new FormData(form);
    const price = Number(fd.get('price_usd'));
    const period = String(fd.get('period') || 'pago único');
    const active = fd.get('active') === 'on';
    if (!Number.isFinite(price) || price < 0) { toast('Escribe un precio válido (0 o más).'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const { data, error } = await sb.from('services').update({ price_usd: price, period, active }).eq('code', code).select('*').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; }
      toast('No se pudo guardar: ' + error.message);
      return;
    }
    const s = state.services.find(x => x.code === code);
    if (s) Object.assign(s, data);
    toast('Servicio actualizado.');
    renderShell();
  }

  function updateFollowUI(id) {
    const following = state.following.has(id);
    $$(`[data-action="follow"][data-follow="${cssEsc(id)}"]`).forEach(b => {
      b.dataset.following = following ? '1' : '0';
      b.setAttribute('aria-pressed', String(following));
      b.classList.toggle('btn-ghost', following);
      b.textContent = following ? 'Siguiendo' : 'Seguir';
    });
    $$(`[data-followers-of="${cssEsc(id)}"]`).forEach(el => { el.textContent = String(countFollowers(id)); });
  }

  async function onFollowClick(btn) {
    const id = btn.dataset.follow;
    if (!id || id === state.me.id) return;
    const following = state.following.has(id);
    btn.disabled = true;
    let error = null;
    if (following) {
      const r = await sb.from('follows').delete().eq('follower_id', state.me.id).eq('following_id', id);
      error = r.error;
      if (!error) {
        state.follows = state.follows.filter(f => !(f.follower_id === state.me.id && f.following_id === id));
        state.following.delete(id);
      }
    } else {
      const r = await sb.from('follows').insert({ follower_id: state.me.id, following_id: id });
      error = r.error;
      if (!error) {
        state.follows.push({ follower_id: state.me.id, following_id: id, created_at: new Date().toISOString() });
        state.following.add(id);
      }
    }
    btn.disabled = false;
    if (error) { toast('No se pudo actualizar: ' + error.message); return; }
    updateFollowUI(id);
  }

  async function onLikeClick(btn) {
    const postId = btn.dataset.post;
    const post = findPostById(postId);
    if (!post) return;
    const liked = post.likes.some(l => l.user_id === state.me.id);
    btn.disabled = true;
    let error = null;
    if (liked) {
      const r = await sb.from('likes').delete().eq('post_id', postId).eq('user_id', state.me.id);
      error = r.error;
      if (!error) post.likes = post.likes.filter(l => l.user_id !== state.me.id);
    } else {
      const r = await sb.from('likes').insert({ post_id: postId, user_id: state.me.id });
      error = r.error;
      if (!error) post.likes.push({ user_id: state.me.id });
    }
    btn.disabled = false;
    if (error) { toast('No se pudo dar me gusta: ' + error.message); return; }
    const nowLiked = post.likes.some(l => l.user_id === state.me.id);
    const count = post.likes.length;
    $$(`[data-action="like"][data-post="${cssEsc(postId)}"]`).forEach(b => {
      b.classList.toggle('liked', nowLiked);
      b.setAttribute('aria-pressed', String(nowLiked));
      const heart = b.querySelector('.act-heart'); if (heart) heart.textContent = nowLiked ? '♥' : '♡';
      const cnt = b.querySelector('.act-count'); if (cnt) cnt.textContent = String(count);
    });
  }

  async function onDeletePost(id, btn) {
    if (!id) return;
    if (!window.confirm('¿Eliminar esta publicación? No se puede deshacer.')) return;
    btn.disabled = true;
    const { error } = await sb.from('posts').delete().eq('id', id);
    if (error) { btn.disabled = false; toast('No se pudo eliminar: ' + error.message); return; }
    state.feed.posts = state.feed.posts.filter(p => p.id !== id);
    state.admin.posts = state.admin.posts.filter(p => p.id !== id);
    toast('Publicación eliminada.');
    renderShell();
  }

  async function adminToggleSuspend(btn) {
    const id = btn.dataset.user;
    const makeSusp = btn.dataset.suspend === '1';
    const target = state.users.find(u => u.id === id);
    if (!target || target.role === 'admin') return;
    if (makeSusp && !window.confirm(`¿Suspender a @${target.username}? No podrá publicar ni interactuar mientras esté suspendido.`)) return;
    btn.disabled = true;
    const { data, error } = await sb.from('profiles').update({ suspended: makeSusp }).eq('id', id).select('id, suspended');
    if (error || !data || !data.length) {
      btn.disabled = false;
      toast('No se pudo actualizar: ' + (error ? error.message : 'sin permisos'));
      return;
    }
    target.suspended = makeSusp;
    toast(makeSusp ? `@${target.username} fue suspendido.` : `@${target.username} fue reactivado.`);
    renderShell();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) {
      if (e.target.classList && e.target.classList.contains('modal')) closeModal();
      return;
    }
    const act = a.dataset.action;
    if (act === 'scroll-to') { e.preventDefault(); const t = $(a.dataset.target || ''); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (act === 'modal-close') { e.preventDefault(); closeModal(); return; }
    if (act === 'modal-go') { closeModal(); return; }
    if (act === 'auth-tab') { e.preventDefault(); authMode = a.dataset.mode === 'signup' ? 'signup' : 'login'; renderAuth(); return; }
    if (act === 'logout') { e.preventDefault(); await doLogout(); return; }
    if (act === 'feed-tab') { e.preventDefault(); state.feed.kind = a.dataset.kind === 'following' ? 'following' : 'all'; renderShell(); return; }
    if (act === 'follow') { e.preventDefault(); await onFollowClick(a); return; }
    if (act === 'like') { e.preventDefault(); await onLikeClick(a); return; }
    if (act === 'post-del') { e.preventDefault(); await onDeletePost(a.dataset.post, a); return; }
    if (act === 'hire') { e.preventDefault(); await openHireModal(a.dataset.service); return; }
    if (act === 'copy-ig') { e.preventDefault(); await copyIg(); return; }
    if (act === 'profile-edit-toggle') { e.preventDefault(); state.profileEdit = !state.profileEdit; renderShell(); return; }
    if (act === 'admin-tab') { e.preventDefault(); state.admin.tab = a.dataset.tab || 'resumen'; renderShell(); return; }
    if (act === 'admin-suspend') { e.preventDefault(); await adminToggleSuspend(a); return; }
  });

  document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    if (f.id === 'form-login') { e.preventDefault(); await submitLogin(f); }
    else if (f.id === 'form-signup') { e.preventDefault(); await submitSignup(f); }
    else if (f.classList.contains('js-composer')) { e.preventDefault(); await submitPost(f); }
    else if (f.id === 'form-profile') { e.preventDefault(); await submitProfile(f); }
    else if (f.id === 'form-hire') { e.preventDefault(); await submitHire(f); }
    else if (f.dataset.adminHire) { e.preventDefault(); await submitAdminHire(f); }
    else if (f.dataset.adminService) { e.preventDefault(); await submitAdminService(f); }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t.id === 'composerText') {
      state.draft = t.value;
      const c = $('#composerCount');
      if (c) c.textContent = t.value.length + '/600';
    } else if (t.id === 'exploreSearch') {
      state.exploreQuery = t.value;
      const list = $('#exploreList');
      if (list) list.innerHTML = exploreListHTML();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const root = $('#modal-root');
      if (root && root.innerHTML) { closeModal(); return; }
    }
    if (e.target instanceof HTMLElement && e.target.id === 'composerText' && (e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      const form = e.target.closest('form');
      if (form) form.requestSubmit();
    }
  });

  window.addEventListener('hashchange', async () => {
    if (!state.me || state.suspended) return;
    closeModal();
    parseRoute();
    state.profileEdit = false;
    state.draft = '';
    await ensureRouteData(state.route, state.params);
    renderShell({ scroll: true });
  });

  /* ---------- start ---------- */
  async function boot() {
    renderBoot();
    try { await loadServices(); } catch (e) {}
    let session = null;
    try {
      const { data } = await sb.auth.getSession();
      session = data ? data.session : null;
    } catch (e) {}
    await applySession(session);
  }

  boot();
})();
