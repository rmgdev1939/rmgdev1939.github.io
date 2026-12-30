/* R/DEV /NEXO · app (cuenta, dashboard, feed, explorar, KAI chat, ideas, trabajos, pagos/entregas, admin) */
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

  const PAY_STATUS = {
    pendiente: { label: 'Pago pendiente', help: 'Aún no se ha confirmado el pago.' },
    pagado: { label: 'Pagado', help: 'Pago confirmado por R/DEV.' },
    reembolsado: { label: 'Reembolsado', help: 'El pago fue devuelto.' }
  };
  const PAY_ORDER = ['pendiente', 'pagado', 'reembolsado'];

  const IDEA_STATUS = {
    nueva: { label: 'Nueva', help: 'Recibida. R/DEV la revisa.' },
    revisando: { label: 'Revisando', help: 'La estamos evaluando.' },
    aprobada: { label: 'Aprobada', help: 'Aprobada para llevarla a cabo.' },
    en_marcha: { label: 'En marcha', help: 'La estamos trabajando.' },
    lista: { label: 'Lista', help: 'Idea completada.' },
    archivada: { label: 'Archivada', help: 'Guardada sin acción por ahora.' }
  };
  const IDEA_ORDER = ['nueva', 'revisando', 'aprobada', 'en_marcha', 'lista', 'archivada'];

  const ICON = {
    inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/></svg>',
    feed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
    explorar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
    agentes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1z"/></svg>',
    perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.8 4.2-5.8 7.5-5.8s6.1 2 7.5 5.8"/></svg>',
    kai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h7M8.5 13.5h4"/></svg>',
    ideas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    trabajos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13"/><path d="M8 7V5h8v2M3 12h18"/></svg>'
  };

  /* Agentes de /NEXO: KAI (premium, plan Asistente) y VEX (gratuito, preguntas comunes) */
  const AGENT_META = {
    kai: {
      code: 'kai', no: '01', name: 'KAI', tag: 'Premium',
      avatar: 'assets/kai-avatar.jpg', photo: 'assets/kai.jpg',
      iq: 92, iqLabel: 'Alta', speed: 74, speedLabel: 'Buena', costPct: 100,
      desc: 'El agente encargado de /NEXO. Solo responde a las directrices de R/DEV. Te atiende en tu cuenta cuando el plan Asistente está activo y te ayuda con tu web cada mes.'
    },
    vex: {
      code: 'vex', no: '02', name: 'VEX', tag: 'Gratis',
      avatar: 'assets/vex.svg', photo: 'assets/vex.svg',
      iq: 38, iqLabel: 'Básica', speed: 100, speedLabel: 'Inmediata', costPct: 0,
      desc: 'El agente gratuito de /NEXO. Responde al instante preguntas comunes sobre servicios, precios, pagos, entregas, ideas y tu cuenta. No da atención personalizada.'
    }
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
    kai: { messages: [], announcement: '', busy: false, agent: 'kai', attachment: null, aiReady: null },
    kaiProfile: null,
    comments: { open: [], byPost: {} },
    ideas: { list: [], filter: 'todas' },
    works: [],
    admin: { tab: 'resumen', hires: [], posts: [], messages: [], works: [], ideas: [], announcement: '', chatUser: null },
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
  const kaiProfile = () => state.kaiProfile || state.users.find(u => u.is_agent && u.username === 'kai') || null;
  const startOfMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
  const startOfNextMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth() + 1, 1);

  function assistantPriceLabel() {
    const a = serviceByCode('assistant') || { price_usd: 5, period: 'al mes' };
    return /mes/i.test(a.period || '') ? `${priceLabel(a.price_usd)}/mes` : `${priceLabel(a.price_usd)} ${a.period || ''}`.trim();
  }

  /* Acceso a KAI: plan Asistente pagado en el mes en curso. Vence el día 1 de cada mes.
     La cuenta admin (momo) tiene KAI siempre activo, sin plan ni pago, para probar todo. */
  function kaiAccess() {
    const m0 = startOfMonth();
    if (isAdmin()) {
      return { active: true, hire: null, expired: false, expiredAt: null, pending: false, hasPending: false, until: startOfNextMonth(), monthStart: m0, admin: true };
    }
    const hs = (state.hires || []).filter(h => h.service_code === 'assistant' && h.status !== 'cancelado');
    const paid = hs.filter(h => h.payment_status === 'pagado');
    const byPaid = (a, b) => new Date(b.paid_at || b.created_at) - new Date(a.paid_at || a.created_at);
    const valid = paid.filter(h => {
      const t = new Date(h.paid_at || h.created_at);
      return !isNaN(t) && t >= m0;
    }).sort(byPaid)[0] || null;
    const old = valid ? null : (paid.slice().sort(byPaid)[0] || null);
    const pending = !valid ? (hs.find(h => (h.payment_status || 'pendiente') === 'pendiente') || null) : null;
    return {
      active: !!valid,
      hire: valid,
      expired: !!old && !pending,
      expiredAt: old ? new Date(old.paid_at || old.created_at) : null,
      pending: !!pending,
      hasPending: !!pending,
      until: startOfNextMonth(),
      monthStart: m0
    };
  }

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
      sb.from('profiles').select('id, username, display_name, bio, role, suspended, is_agent, created_at').order('created_at', { ascending: true }),
      sb.from('follows').select('follower_id, following_id, created_at')
    ]);
    if (!pr.error && pr.data) state.users = pr.data;
    if (!fr.error && fr.data) state.follows = fr.data;
    if (state.me) state.following = new Set(state.follows.filter(f => f.follower_id === state.me.id).map(f => f.following_id));
  }

  async function loadKaiProfile() {
    const { data } = await sb.from('profiles')
      .select('id, username, display_name, bio, role, suspended, is_agent, created_at')
      .eq('username', 'kai').eq('is_agent', true).maybeSingle();
    if (data) state.kaiProfile = data;
  }

  const commentCount = (p) => (Array.isArray(p.comments) && p.comments[0] ? Number(p.comments[0].count) || 0 : 0);

  async function loadFeedPosts() {
    const { data, error } = await sb.from('posts')
      .select('id, content, created_at, author_id, author:profiles!posts_author_id_fkey(id, username, display_name, role, suspended, is_agent), likes(user_id), comments(count)')
      .order('created_at', { ascending: false })
      .limit(150);
    if (error) { toast('No se pudo cargar el feed.'); return; }
    state.feed.posts = (data || []).map(p => {
      const comment_count = commentCount(p);
      return { ...p, likes: Array.isArray(p.likes) ? p.likes : [], comment_count };
    });
  }

  async function loadComments(postId) {
    const { data, error } = await sb.from('comments')
      .select('id, post_id, author_id, content, created_at, author:profiles!comments_author_id_fkey(id, username, display_name, role, is_agent)')
      .eq('post_id', postId).order('created_at', { ascending: true }).limit(200);
    state.comments.byPost[postId] = (!error && Array.isArray(data)) ? data : [];
    return state.comments.byPost[postId];
  }

  async function loadMyHires() {
    if (!state.me) return;
    const { data, error } = await sb.from('hires').select('*').eq('user_id', state.me.id).order('created_at', { ascending: false });
    if (!error && data) state.hires = data;
  }

  async function loadKaiChat() {
    if (!state.me) return;
    const [ms, ks] = await Promise.all([
      sb.from('messages').select('*').eq('user_id', state.me.id).order('created_at', { ascending: true }).limit(300),
      sb.from('kai_settings').select('announcement').eq('id', 1).maybeSingle()
    ]);
    if (!ms.error && ms.data) state.kai.messages = ms.data;
    if (!ks.error && ks.data) state.kai.announcement = ks.data.announcement || '';
  }

  /* ¿La IA de KAI está conectada? (se pregunta una vez por sesión a la Edge Function kai-ai) */
  async function loadKaiAiStatus() {
    if (state.kai.aiReady !== null || !state.me || !kaiAccess().active) return;
    try {
      const { data, error } = await sb.functions.invoke('kai-ai', { body: { action: 'status' } });
      state.kai.aiReady = !error && !!(data && data.ok && data.ai);
    } catch (e) { state.kai.aiReady = false; }
  }

  async function loadIdeas() {
    const { data, error } = await sb.from('ideas')
      .select('id, title, description, status, admin_note, created_at, updated_at, author_id, author:profiles!ideas_author_id_fkey(id, username, display_name, role)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) { toast('No se pudieron cargar las ideas.'); return; }
    state.ideas.list = data || [];
  }

  async function loadWorks() {
    const { data, error } = await sb.from('works').select('*').order('sort', { ascending: true }).order('created_at', { ascending: false });
    if (!error && data) state.works = data;
  }

  async function loadAdminData() {
    const [hi, po, pr, fr, me, wo, id, ks] = await Promise.all([
      sb.from('hires').select('*').order('created_at', { ascending: false }),
      sb.from('posts').select('id, content, created_at, author_id, author:profiles!posts_author_id_fkey(id, username, display_name, role, is_agent), likes(user_id), comments(count)').order('created_at', { ascending: false }).limit(300),
      sb.from('profiles').select('id, username, display_name, bio, role, suspended, is_agent, created_at').order('created_at', { ascending: true }),
      sb.from('follows').select('follower_id, following_id, created_at'),
      sb.from('messages').select('*').order('created_at', { ascending: true }).limit(800),
      sb.from('works').select('*').order('sort', { ascending: true }).order('created_at', { ascending: false }),
      sb.from('ideas').select('id, title, description, status, admin_note, created_at, updated_at, author_id, author:profiles!ideas_author_id_fkey(id, username, display_name, role)').order('created_at', { ascending: false }).limit(300),
      sb.from('kai_settings').select('announcement').eq('id', 1).maybeSingle()
    ]);
    if (hi.error || po.error || pr.error) { toast('No se pudo cargar el panel de admin.'); return; }
    state.admin.posts = (po.data || []).map(p => ({ ...p, likes: Array.isArray(p.likes) ? p.likes : [], comment_count: commentCount(p) }));
    if (pr.data) state.users = pr.data;
    if (fr.data) state.follows = fr.data;
    const byId = new Map(state.users.map(u => [u.id, u]));
    state.admin.hires = (hi.data || []).map(h => ({ ...h, user: byId.get(h.user_id) || null }));
    state.admin.messages = (me.data || []).map(m => ({ ...m, user: m.user || byId.get(m.user_id) || null }));
    state.admin.works = (wo.error || !wo.data) ? [] : wo.data;
    state.admin.ideas = (id.error || !id.data) ? [] : id.data.map(x => ({ ...x, author: x.author || byId.get(x.author_id) || null }));
    state.admin.announcement = (!ks.error && ks.data && ks.data.announcement) || '';
  }

  async function ensureRouteData(route, params) {
    if (route === 'inicio') { await Promise.all([loadFeedPosts(), loadMyHires(), loadWorks(), loadKaiProfile()]); }
    else if (route === 'feed') { await Promise.all([loadFeedPosts(), loadKaiProfile()]); }
    else if (route === 'explorar') { await loadUsersAndFollows(); }
    else if (route === 'agentes') { await Promise.all([loadServices(), loadMyHires(), loadKaiProfile()]); }
    else if (route === 'kai') {
      if (params && (params.agent === 'vex' || params.agent === 'kai')) state.kai.agent = params.agent;
      await Promise.all([loadKaiChat(), loadServices(), loadMyHires(), loadKaiProfile()]);
      if (state.kai.agent === 'kai' && kaiAccess().active) await loadKaiAiStatus();
    }
    else if (route === 'ideas') { await loadIdeas(); }
    else if (route === 'trabajos') { await loadWorks(); }
    else if (route === 'contrataciones') { await loadMyHires(); }
    else if (route === 'perfil') { await Promise.all([loadFeedPosts(), loadUsersAndFollows(), loadMyHires(), loadKaiProfile()]); }
    else if (route === 'admin') { await Promise.all([loadAdminData(), loadServices(true), loadMyHires()]); }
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
    state.kai = { messages: [], announcement: '', busy: false, agent: 'kai', attachment: null, aiReady: null };
    state.comments = { open: [], byPost: {} };
    state.ideas = { list: [], filter: 'todas' };
    state.works = [];
    state.admin = { tab: 'resumen', hires: [], posts: [], messages: [], works: [], ideas: [], announcement: '', chatUser: null };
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
    if (!['inicio', 'feed', 'explorar', 'agentes', 'kai', 'ideas', 'trabajos', 'contrataciones', 'perfil', 'admin', 'user'].includes(route)) route = 'inicio';
    if (route === 'user' && !username) route = 'explorar';
    if (route === 'admin' && !(state.me && state.me.role === 'admin')) route = 'inicio';
    let agent;
    if (route === 'kai') {
      const sub = (parts[1] || '').toLowerCase();
      agent = sub === 'vex' ? 'vex' : (sub ? 'kai' : undefined);
    }
    state.route = route;
    state.params = { username, agent };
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
    await Promise.all([loadUsersAndFollows(), loadServices(), loadKaiProfile()]);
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
    const cls = 'avatar' + (extra ? ' ' + extra : '') + (user && user.role === 'admin' ? ' is-admin' : '') + (user && user.is_agent ? ' is-agent' : '');
    if (user && user.is_agent) return `<span class="${cls}" aria-hidden="true"><img src="${esc(AGENT_META.kai.avatar)}" alt=""></span>`;
    return `<span class="${cls}" aria-hidden="true">${esc(initial)}</span>`;
  }
  function roleChipHTML(u) {
    if (!u) return '';
    if (u.role === 'admin') return '<span class="chip chip--admin">Admin</span>';
    if (u.is_agent) return '<span class="chip chip--agent">Agente KAI</span>';
    return '';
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
  function safeUrl(u) {
    const s = String(u || '').trim();
    if (!s) return '';
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s);
      return (url.protocol === 'http:' || url.protocol === 'https:') ? url.href : '';
    } catch (e) { return ''; }
  }
  function payChipHTML(status) {
    const ps = PAY_STATUS[status] || PAY_STATUS.pendiente;
    return `<span class="chip chip--${esc(status || 'pendiente')}">${esc(ps.label)}</span>`;
  }

  function composerHTML(placeholder = '¿Qué está pasando en tu negocio?') {
    const draft = state.draft || '';
    const asKai = isAdmin() && kaiProfile()
      ? `<label class="as-kai" title="Solo admin: publicar con el perfil de KAI"><input type="checkbox" name="as_kai" value="1"><span>como <b>KAI</b> <em>@kai</em></span></label>`
      : '';
    return `<form class="card composer js-composer" autocomplete="off">
      <div class="composer-top">
        ${avatarHTML(state.me)}
        <textarea id="composerText" class="composer-input" name="content" rows="2" maxlength="600" placeholder="${esc(placeholder)}" aria-label="Escribir publicación">${esc(draft)}</textarea>
      </div>
      <div class="composer-foot">
        <div class="composer-meta">${asKai}<span class="composer-count" id="composerCount">${draft.length}/600</span></div>
        <button class="btn btn-sm" type="submit">Publicar <span class="arr">→</span></button>
      </div>
    </form>`;
  }

  function kaiComposerHTML() {
    const kp = kaiProfile();
    if (!isAdmin() || !kp) return '';
    const draft = state.draft || '';
    return `<form class="card composer composer--kai js-composer" data-as-kai="1" autocomplete="off">
      <div class="composer-top">
        ${avatarHTML(kp)}
        <textarea id="composerText" class="composer-input" name="content" rows="2" maxlength="600" placeholder="Escribe una publicación como KAI para el feed…" aria-label="Publicar como KAI">${esc(draft)}</textarea>
      </div>
      <div class="composer-foot">
        <div class="composer-meta"><span class="hint" style="color:var(--volt)">Publicando como KAI · @kai</span><span class="composer-count" id="composerCount">${draft.length}/600</span></div>
        <button class="btn btn-sm" type="submit">Publicar como KAI <span class="arr">→</span></button>
      </div>
    </form>`;
  }

  function commentHTML(c) {
    const a = c.author || { username: '?', display_name: 'Usuario' };
    const canDel = c.author_id === state.me.id || isAdmin();
    return `<div class="comment">
      <a class="avatar-link" href="#/u/${esc(a.username)}" aria-label="Ver perfil de ${esc(a.display_name || a.username)}">${avatarHTML(a, 'avatar--xs')}</a>
      <div class="comment-body">
        <div class="comment-head">
          <a class="comment-author" href="#/u/${esc(a.username)}">${esc(a.display_name || a.username)}</a>
          ${roleChipHTML(a)}
          <span class="comment-meta">@${esc(a.username)} · ${esc(timeAgo(c.created_at))}</span>
          ${canDel ? `<button class="post-del comment-del" type="button" data-action="comment-del" data-comment="${esc(c.id)}" data-post="${esc(c.post_id)}">Eliminar</button>` : ''}
        </div>
        <p class="comment-text">${esc(c.content)}</p>
      </div>
    </div>`;
  }

  function postHTML(p) {
    const a = p.author || { username: '?', display_name: 'Usuario' };
    const liked = p.likes.some(l => l.user_id === state.me.id);
    const count = p.likes.length;
    const canDel = p.author_id === state.me.id || isAdmin();
    const own = p.author_id === state.me.id;
    const cCount = p.comment_count != null ? p.comment_count : commentCount(p);
    const open = state.comments.open.includes(p.id);
    const loaded = state.comments.byPost[p.id];
    const commentsBlock = open ? `<section class="comments" aria-label="Comentarios">
        ${loaded ? (loaded.length ? loaded.map(commentHTML).join('') : '<p class="comment-empty">Todavía no hay comentarios. Sé el primero.</p>') : '<p class="comment-empty">Cargando comentarios…</p>'}
        <form class="comment-form" data-comment-post="${esc(p.id)}" autocomplete="off">
          <div class="comment-row">
            <input class="input" name="content" maxlength="500" placeholder="Escribe un comentario…" aria-label="Escribe un comentario" required>
            <button class="btn btn-sm" type="submit">Comentar</button>
          </div>
          ${isAdmin() && kaiProfile() ? `<label class="as-kai"><input type="checkbox" name="as_kai" value="1"><span>Comentar como <b>KAI</b> <em>@kai</em></span></label>` : ''}
        </form>
      </section>` : '';
    return `<article class="post card" data-post-id="${esc(p.id)}">
      <header class="post-head">
        <a class="avatar-link" href="#/u/${esc(a.username)}" aria-label="Ver perfil de ${esc(a.display_name || a.username)}">${avatarHTML(a)}</a>
        <div class="post-who">
          <div class="post-who-line"><a class="post-author" href="#/u/${esc(a.username)}">${esc(a.display_name || a.username)}</a>${roleChipHTML(a)}</div>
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
        <button class="act ${open ? 'is-on' : ''}" type="button" data-action="comments-toggle" data-post="${esc(p.id)}" aria-expanded="${open}" aria-label="Comentarios">
          <span class="act-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H10l-5 4z"/></svg></span><span>Comentarios</span><span class="act-count">${cCount}</span>
        </button>
      </footer>
      ${commentsBlock}
    </article>`;
  }

  function suggestionsHTML(limit = 3) {
    const list = state.users.filter(u => u.id !== state.me.id && !u.suspended && !state.following.has(u.id)).slice(0, limit);
    const rows = list.map(u => `<div class="suggest-row">
      <a class="avatar-link" href="#/u/${esc(u.username)}" aria-label="Ver perfil de ${esc(u.display_name || u.username)}">${avatarHTML(u, 'avatar--sm')}</a>
      <div class="suggest-id">
        <a class="suggest-name" href="#/u/${esc(u.username)}">${esc(u.display_name || u.username)}</a>
        <span class="suggest-handle">@${esc(u.username)}${u.role === 'admin' ? ' · Admin' : (u.is_agent ? ' · Agente KAI' : '')}</span>
      </div>
      ${followBtnHTML(u, 'btn-xs')}
    </div>`).join('');
    return `<section class="card sec">
      <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">A quién seguir</h2><a class="sec-link" href="#/explorar">Explorar →</a></div>
      ${rows || `<p class="hint">${state.users.length <= 1 ? 'Cuando se registren más personas, aparecerán aquí.' : 'Ya sigues a todas las personas de /NEXO.'}</p>`}
    </section>`;
  }

  function kaiCardHTML() {
    const acc = kaiAccess();
    return `<section class="card sec">
      <span class="path">rdev/<b>agentes</b></span>
      <div class="mini-agent">
        <img src="assets/kai-avatar.jpg" alt="" width="38" height="38" loading="lazy">
        <div><h3 class="sec-title" style="font-size:1rem">KAI</h3><p class="hint" style="margin-top:1px">Premium · ${esc(assistantPriceLabel())}${acc.admin ? ' · activo (admin)' : acc.active ? ' · activo' : ''}</p></div>
      </div>
      <div class="mini-agent">
        <img src="assets/vex.svg" alt="" width="38" height="38" loading="lazy">
        <div><h3 class="sec-title" style="font-size:1rem">VEX</h3><p class="hint" style="margin-top:1px">Gratis · preguntas comunes</p></div>
      </div>
      <p style="font-size:.9rem;color:var(--soft);line-height:1.5">VEX responde al instante lo común. KAI es el agente premium: se activa en tu cuenta con el plan Asistente y vence el día 1 de cada mes.</p>
      <a class="btn btn-sm btn-block" href="#/kai/vex">Hablar con VEX <span class="arr">→</span></a>
      <a class="btn btn-ghost btn-sm btn-block" href="#/agentes">Comparar agentes y servicios</a>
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
    const ps = PAY_STATUS[h.payment_status] || PAY_STATUS.pendiente;
    const svc = serviceByCode(h.service_code);
    const durl = safeUrl(h.delivery_url);
    const hasDelivery = !!(h.delivery_url || h.delivery_note);
    const payParts = [`<span>Pago: <b>${esc(ps.label)}</b>${h.paid_at ? ` · ${esc(fmtDate(h.paid_at))}` : ''}</span>`];
    if (h.payment_method) payParts.push(`<span>Método: <b>${esc(h.payment_method)}</b></span>`);
    return `<article class="hire-card card">
      <div class="hire-top">
        <div>
          <span class="mono">rdev/hire/${esc(h.id.slice(0, 8))} · ${esc(fmtDate(h.created_at))}</span>
          <h3 class="hire-name" style="margin-top:4px">${esc(svc ? svc.name : h.service_code)}</h3>
          <div class="hire-price"><b>${priceLabel(h.price_usd)}</b><span>USD · ${esc(h.period)}</span></div>
        </div>
        <div class="hire-badges"><span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>${payChipHTML(h.payment_status)}</div>
      </div>
      ${h.business_name ? `<p class="hint">Negocio: ${esc(h.business_name)}</p>` : ''}
      ${h.notes ? `<div class="hire-notes">${esc(h.notes)}</div>` : ''}
      <div class="hire-pay">${payParts.join('')}</div>
      ${hasDelivery ? `<div class="hire-delivery">
        <span class="path">rdev/<b>entrega</b></span>
        ${h.delivery_note ? `<p>${esc(h.delivery_note)}</p>` : ''}
        ${durl ? `<a class="btn btn-sm" href="${esc(durl)}" target="_blank" rel="noopener">Abrir entrega <span class="arr">→</span></a>` : ''}
      </div>` : ''}
      ${h.admin_note ? `<div class="hire-admin-note"><b>R/DEV:</b> ${esc(h.admin_note)}</div>` : ''}
      <div class="hire-foot">
        <p class="hire-state">${esc(st.help)} ${esc(ps.help)}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-action="hire" data-service="${esc(h.service_code)}">Volver a contratar</button>
      </div>
    </article>`;
  }

  /* ---------- boot / suspended ---------- */
  function renderBoot() {
    const app = $('#app');
    if (app) app.innerHTML = '<div class="boot"><div class="boot-mark" aria-hidden="true">R/</div><p class="boot-txt">Iniciando /NEXO…</p></div>';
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
        <label class="field"><span>Usuario</span><input class="input" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="Ej.: kai2048 (3 a 20: letras, números, _)" required></label>
        <label class="field"><span>Nombre visible</span><input class="input" name="display_name" maxlength="60" placeholder="Ej.: kai" required></label>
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
          <p class="lead">Entra a R/DEV /NEXO: tu nodo dentro del sistema. Publica en el feed, sigue personas, explora la comunidad, habla con VEX o KAI y contrata desde tu cuenta.</p>
          <ul class="auth-checks" aria-label="Servicios">
            <li>Web $30</li><li>Branding $15</li><li>Asistente $5/mes</li>
          </ul>
          <div class="auth-note">
            <img src="assets/kai-avatar.jpg" alt="" width="54" height="54">
            <p><b>KAI</b> es tu agente: te orienta, arma tu solicitud y te acompaña dentro del sistema.</p>
          </div>
        </div>
        <div class="auth-card">
          <span class="path">rdev/<b>acceso</b></span>
          <div class="auth-tabs" role="tablist" aria-label="Entrar o crear cuenta">
            <button class="auth-tab ${authMode === 'login' ? 'is-on' : ''}" type="button" role="tab" aria-selected="${authMode === 'login'}" data-action="auth-tab" data-mode="login">Entrar</button>
            <button class="auth-tab ${authMode === 'signup' ? 'is-on' : ''}" type="button" role="tab" aria-selected="${authMode === 'signup'}" data-action="auth-tab" data-mode="signup">Crear cuenta</button>
          </div>
          <h2>${authMode === 'login' ? 'Entra a /NEXO.' : 'Activa tu cuenta.'}</h2>
          ${svcHint}
          ${authMode === 'login' ? loginForm : signupForm}
          <p class="hint">Tu cuenta usa usuario y clave, sin necesidad de correo. Tu nodo en la comunidad de R/DEV: sin spam.</p>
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
    if (m.includes('different') && m.includes('password')) return 'La nueva clave debe ser diferente a la actual.';
    if (m.includes('invalid login')) return 'Usuario o clave incorrectos.';
    if (m.includes('already') || m.includes('registered') || m.includes('exists')) return 'Ese usuario ya está registrado. Prueba con otro o inicia sesión.';
    if (m.includes('password') && (m.includes('least') || m.includes('short') || m.includes('length'))) return 'La clave debe tener al menos 6 caracteres.';
    if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera un momento y vuelve a probar.';
    if (m.includes('fetch') || m.includes('network')) return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
    const prefix = mode === 'signup' ? 'No se pudo crear la cuenta. ' : mode === 'password' ? 'No se pudo cambiar la clave. ' : 'No se pudo entrar. ';
    return prefix + ((error && error.message) || 'Intenta de nuevo.');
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
      ['kai', '05', 'Chat', '#/kai'],
      ['ideas', '06', 'Ideas', '#/ideas'],
      ['trabajos', '07', 'Trabajos', '#/trabajos'],
      ['contrataciones', '08', 'Contrataciones', '#/contrataciones'],
      ['perfil', '09', 'Mi perfil', '#/perfil']
    ];
    const sideLinks = nav.map(([key, no, label, href]) =>
      `<a class="side-link ${active === key ? 'is-on' : ''}" href="${href}"${active === key ? ' aria-current="page"' : ''}><span class="side-no">${no}</span>${label}</a>`
    ).join('') + (me.role === 'admin'
      ? `<a class="side-link ${active === 'admin' ? 'is-on' : ''}" href="#/admin"${active === 'admin' ? ' aria-current="page"' : ''}><span class="side-no">10</span>Admin<span class="side-admin">ADMIN</span></a>`
      : '');
    const tabs = [
      ['inicio', 'Inicio', ICON.inicio], ['feed', 'Feed', ICON.feed], ['kai', 'Chat', ICON.kai],
      ['ideas', 'Ideas', ICON.ideas], ['perfil', 'Perfil', ICON.perfil]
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
    const thread = document.getElementById('chatThread');
    if (thread) thread.scrollTop = thread.scrollHeight;
    const athread = document.getElementById('adminChatThread');
    if (athread) athread.scrollTop = athread.scrollHeight;
  }

  function renderView() {
    switch (state.route) {
      case 'inicio': return viewInicio();
      case 'feed': return viewFeed();
      case 'explorar': return viewExplorar();
      case 'agentes': return viewAgentes();
      case 'kai': return viewKai();
      case 'ideas': return viewIdeas();
      case 'trabajos': return viewTrabajos();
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
      ['Contrataciones', state.hires.length, 'servicios', '#/contrataciones']
    ];
    const statHTML = stats.map(([k, v, s, href]) => `<a class="stat" href="${href}"><span class="stat-k">${k}</span><span class="stat-v${k === 'Contrataciones' && v > 0 ? ' hot' : ''}">${v}</span><span class="stat-s">${s}</span></a>`).join('');
    const hiresHTML = hires.length ? hires.map(h => {
      const st = STATUS[h.status] || { label: h.status };
      const svc = serviceByCode(h.service_code);
      return `<a class="mini-hire" href="#/contrataciones">
        <div class="suggest-id"><span class="suggest-name">${esc(svc ? svc.name : h.service_code)}</span><span class="suggest-handle">${priceLabel(h.price_usd)} USD · ${esc(h.period)}</span></div>
        <span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>
      </a>`;
    }).join('') : `<p class="hint">Aún no has contratado ningún servicio. Mira los agentes y servicios y empieza por el que necesites.</p>`;
    const recentHTML = recent.length ? recent.map(p => postHTML(p)).join('') : emptyHTML('Todavía no hay publicaciones', 'Sé el primero en contar algo. Escribe arriba y aparece en el feed.', '');
    const quickHTML = [
      ['rdev/chat', 'Habla con los agentes', 'VEX gratis · KAI premium', '#/kai/vex'],
      ['rdev/agentes', 'Agentes y servicios', 'Compara, elige y contrata', '#/agentes'],
      ['rdev/trabajos', 'Trabajos', 'Proyectos reales', '#/trabajos'],
      ['rdev/ideas', 'Ideas', 'Anota y sigue su estado', '#/ideas']
    ].map(([k, t, s, href]) => `<a class="quick-card" href="${href}"><span class="quick-k">${esc(k)}</span><span class="quick-t">${esc(t)}</span><span class="quick-s">${esc(s)}</span></a>`).join('');
    return `<header class="view-head">
        ${pathHTML('inicio')}
        <h1 class="view-title">Hola, ${esc(me.display_name || me.username)}.</h1>
        <p class="view-sub">Tu panel de control en R/DEV /NEXO. Habla con VEX o KAI, sigue tus pagos y entregas, publica, comenta y comparte ideas.</p>
      </header>
      ${adminMiniBanner()}
      <div class="stat-grid">${statHTML}</div>
      <div class="quick-grid">${quickHTML}</div>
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
            <a class="btn btn-ghost btn-sm btn-block" href="#/agentes">Ver agentes y servicios <span class="arr">→</span></a>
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
        <h1 class="view-title">La señal de /NEXO.</h1>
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
        <div class="user-line"><a class="user-name" href="#/u/${esc(u.username)}">${esc(u.display_name || u.username)}</a>${roleChipHTML(u)}</div>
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
        <p class="view-sub">Encuentra personas, mira sus perfiles y síguelas para ver su señal en tu feed.</p>
      </header>
      <div class="search-wrap">
        <input class="input" id="exploreSearch" type="search" placeholder="Buscar por nombre o @usuario…" aria-label="Buscar personas" value="${esc(state.exploreQuery)}" autocomplete="off">
      </div>
      <div class="user-list" id="exploreList">${exploreListHTML()}</div>`;
  }

  /* ---------- view: agentes ---------- */
  function meterHTML(label, pct, value) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    return `<div class="ag-meter">
      <div class="ag-meter-head"><span>${esc(label)}</span><b>${esc(value)}</b></div>
      <div class="ag-meter-track" role="img" aria-label="${esc(label)}: ${esc(value)}">${p > 0 ? `<span style="width:${p}%"></span>` : '<span class="is-zero"></span>'}</div>
    </div>`;
  }

  function agentCardHTML(code) {
    const meta = AGENT_META[code];
    const kai = code === 'kai';
    const acc = kaiAccess();
    const cost = kai ? assistantPriceLabel() : 'Gratis';
    const stateChip = kai
      ? (acc.active ? '<span class="chip chip--live">Activo</span>'
        : acc.pending ? '<span class="chip chip--pendiente">Pago pendiente</span>'
        : acc.expired ? '<span class="chip chip--cancelado">Vencido</span>'
        : '<span class="chip chip--muted">No activo</span>')
      : '<span class="chip chip--live">Disponible</span>';
    let access;
    if (kai) {
      if (acc.admin) {
        access = `<p class="ag-status"><b>Cuenta admin: siempre activo.</b> KAI está disponible para probar todas las funciones sin plan ni pago.</p>
          <div class="row"><a class="btn btn-sm" href="#/kai/kai">Hablar con KAI <span class="arr">→</span></a></div>`;
      } else if (acc.active) {
        access = `<p class="ag-status"><b>Activo en tu cuenta</b> hasta el ${esc(fmtDate(acc.until.toISOString()))}. Renueva cuando llegue el día 1.</p>
          <div class="row"><a class="btn btn-sm" href="#/kai/kai">Hablar con KAI <span class="arr">→</span></a><a class="btn btn-ghost btn-sm" href="#/contrataciones">Mis contrataciones</a></div>`;
      } else if (acc.pending) {
        access = `<p class="ag-status"><b>Pago pendiente.</b> Tu solicitud ya está registrada; KAI se activa en tu cuenta cuando R/DEV confirme el pago.</p>
          <div class="row"><a class="btn btn-sm" href="#/contrataciones">Ver mi solicitud <span class="arr">→</span></a><a class="btn btn-ghost btn-sm" href="#/kai/vex">Hablar con VEX mientras tanto</a></div>`;
      } else if (acc.expired) {
        access = `<p class="ag-status"><b>Tu plan venció el ${esc(fmtDate(acc.monthStart.toISOString()))}.</b> Renueva por ${esc(cost)} para reactivar a KAI en tu cuenta.</p>
          <div class="row"><button class="btn btn-sm" type="button" data-action="hire" data-service="assistant">Renovar KAI · ${esc(cost)} <span class="arr">→</span></button><a class="btn btn-ghost btn-sm" href="#/kai/vex">Hablar con VEX</a></div>`;
      } else {
        access = `<p class="ag-status"><b>No está activo en tu cuenta.</b> Se activa con el plan Asistente virtual (${esc(cost)}) y dura hasta el día 1 del mes siguiente.</p>
          <div class="row"><button class="btn btn-sm" type="button" data-action="hire" data-service="assistant">Activar KAI · ${esc(cost)} <span class="arr">→</span></button><a class="btn btn-ghost btn-sm" href="#/kai/vex">Probar VEX gratis</a></div>`;
      }
    } else {
      access = `<p class="ag-status"><b>Disponible siempre.</b> Sin costo y sin activación: responde preguntas comunes al instante, todos los días.</p>
        <div class="row"><a class="btn btn-sm" href="#/kai/vex">Hablar con VEX <span class="arr">→</span></a></div>`;
    }
    return `<article class="ag-card${kai ? ' ag-card--kai' : ''}">
      <div class="ag-top">
        <img class="ag-pic" src="${esc(meta.avatar)}" alt="${esc(meta.name)}" width="58" height="58" loading="lazy">
        <div class="ag-id">
          <span class="path">rdev/<b>agente-${esc(meta.no)}</b></span>
          <h2 class="ag-name">${esc(meta.name)} <span class="ag-tag">${esc(meta.tag)}</span></h2>
        </div>
        ${stateChip}
      </div>
      <p class="ag-desc">${esc(meta.desc)}</p>
      <div class="ag-meters">
        ${meterHTML('Inteligencia', meta.iq, meta.iqLabel)}
        ${meterHTML('Rapidez al responder', meta.speed, meta.speedLabel)}
        ${meterHTML('Costo mensual', meta.costPct, cost)}
      </div>
      <div class="ag-access">${access}</div>
    </article>`;
  }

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
        <p class="view-sub">Dos agentes, dos ritmos. VEX es gratis y responde al instante preguntas comunes. KAI es el agente premium: se activa en tu cuenta con el plan Asistente y vence el día 1 de cada mes.</p>
      </header>
      <div class="agent-grid">${agentCardHTML('kai')}${agentCardHTML('vex')}</div>
      <div class="sec-head" id="contratar" style="margin-top:26px"><h2 class="sec-title">Servicios de R/DEV</h2><span class="hint">Precios en USD · pago y entrega visibles en tu cuenta</span></div>
      <div class="svc-grid">${cards}</div>
      <p class="svc-note">Al contratar, tu solicitud queda registrada en tu cuenta y R/DEV te escribe por Instagram (${esc(CFG.IG_HANDLE)}) para coordinar el pago y el arranque. En <a class="link-volt" href="#/contrataciones">Mis contrataciones</a> ves el estado del servicio, si tu pago está confirmado y tu entrega cuando esté lista. El plan Asistente activa a KAI en tu cuenta y vence el día 1 de cada mes. Para dudas comunes, <a class="link-volt" href="#/kai/vex">habla con VEX gratis</a>.</p>`;
  }

  /* ---------- view: contrataciones ---------- */
  function viewContrataciones() {
    const paid = state.hires.filter(h => h.payment_status === 'pagado').length;
    const pendPay = state.hires.filter(h => (h.payment_status || 'pendiente') === 'pendiente').length;
    const list = state.hires.length
      ? state.hires.map(h => hireCardHTML(h)).join('')
      : emptyHTML('Todavía no has contratado ningún servicio', 'Elige el servicio que tu negocio necesita y envía tu solicitud. Queda registrada en tu cuenta.', '<a class="btn btn-sm" href="#/agentes">Ver agentes y servicios <span class="arr">→</span></a>');
    const summary = state.hires.length ? `<div class="pay-summary">
        <div class="pay-pill"><span>Contrataciones</span><b>${state.hires.length}</b></div>
        <div class="pay-pill live"><span>Pagadas</span><b>${paid}</b></div>
        <div class="pay-pill hot"><span>Pago pendiente</span><b>${pendPay}</b></div>
      </div>` : '';
    return `<header class="view-head">
        ${pathHTML('contrataciones')}
        <h1 class="view-title">Mis contrataciones.</h1>
        <p class="view-sub">El estado de tus servicios en el sistema: avance, pago confirmado y entrega, todo en un solo lugar. R/DEV actualiza el estado y te deja notas.</p>
      </header>
      ${summary}
      <div class="hire-list">${list}</div>
      <div class="row" style="margin-top:18px"><a class="btn btn-ghost btn-sm" href="#/agentes">+ Contratar otro servicio</a><a class="btn btn-ghost btn-sm" href="#/kai/vex">Hablar con los agentes</a></div>`;
  }

  /* ---------- KAI chat ---------- */
  function messageHTML(m, opts = {}) {
    const adminView = !!opts.adminView;
    const isUser = m.sender === 'user';
    const agent = (m.agent || opts.agent || 'kai') === 'vex' ? 'vex' : 'kai';
    const label = isUser ? (adminView ? '@' + (opts.username || 'usuario') : 'Tú') : (m.by_admin ? 'KAI · R/DEV' : (agent === 'vex' ? 'VEX' : 'KAI'));
    const avSrc = agent === 'vex' ? 'assets/vex.svg' : 'assets/kai-avatar.jpg';
    const av = isUser ? '' : `<img class="msg-av${agent === 'vex' ? ' msg-av--vex' : ''}" src="${avSrc}" alt="" width="26" height="26" loading="lazy">`;
    return `<div class="msg ${isUser ? 'msg--user' : 'msg--kai' + (agent === 'vex' ? ' msg--vex' : '')}${(!isUser && m.by_admin) ? ' is-admin' : ''}">
      ${av}
      <div class="msg-body">
        <div class="msg-bubble">${esc(m.content || '')}</div>
        <div class="msg-meta"><span>${esc(label)} · ${esc(timeAgo(m.created_at))}</span></div>
      </div>
    </div>`;
  }

  function typingHTML(agent) {
    const isVex = agent === 'vex';
    const avSrc = isVex ? 'assets/vex.svg' : 'assets/kai-avatar.jpg';
    return `<div class="msg msg--kai${isVex ? ' msg--vex' : ''} msg--typing" aria-live="polite">
      <img class="msg-av${isVex ? ' msg-av--vex' : ''}" src="${avSrc}" alt="" width="26" height="26">
      <div class="msg-body"><div class="msg-bubble"><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${isVex ? 'VEX' : 'KAI'} está escribiendo…</span></div></div>
    </div>`;
  }

  function chatAttachHTML() {
    const att = state.kai.attachment;
    if (!att) return '';
    return `<div class="chat-attach-chip">
      <img src="${esc(att)}" alt="Imagen adjunta">
      <span>Imagen lista para enviar. KAI la verá junto con tu mensaje.</span>
      <button class="chat-attach-x" type="button" data-action="kai-image-clear">Quitar</button>
    </div>`;
  }

  function syncChatAttach() {
    const slot = document.getElementById('chatAttach');
    if (slot) slot.innerHTML = chatAttachHTML();
    const btn = document.querySelector('.chat-attach-btn');
    if (btn) btn.classList.toggle('is-on', !!state.kai.attachment);
  }

  function chatFormHTML(active) {
    const isKai = active === 'kai';
    const busy = !!state.kai.busy;
    const attachBtn = isKai
      ? `<label class="chat-attach-btn${state.kai.attachment ? ' is-on' : ''}" title="Adjuntar una imagen (PNG, JPG, WebP o GIF)"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-action="kai-image" tabindex="-1" aria-label="Adjuntar imagen para KAI">Adjuntar imagen</label>`
      : '';
    return `<div class="chat-attach-slot" id="chatAttach">${isKai ? chatAttachHTML() : ''}</div>
      <form class="chat-form" id="form-kai" autocomplete="off">
        <textarea class="input" name="content" rows="1" maxlength="1000" placeholder="${isKai ? 'Escríbele a KAI…' : 'Pregúntale algo común a VEX…'}" aria-label="Mensaje para ${isKai ? 'KAI' : 'VEX'}"></textarea>
        <div class="chat-actions">
          ${attachBtn}
          <button class="btn" type="submit"${busy ? ' disabled' : ''}>${busy ? 'Escribiendo…' : 'Enviar <span class="arr">→</span>'}</button>
        </div>
      </form>`;
  }

  function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(fr.error || new Error('read'));
      fr.readAsDataURL(file);
    });
  }

  /* Deja la imagen lista para enviar: si es liviana va tal cual; si pesa, se reduce en canvas. */
  async function prepareKaiImage(file) {
    if (!file) return '';
    if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) { toast('Usa una imagen PNG, JPG, WebP o GIF.'); return ''; }
    if (file.size > 8 * 1024 * 1024) { toast('La imagen es muy grande (máx. 8 MB).'); return ''; }
    let raw = '';
    try { raw = await fileToDataURL(file); } catch (e) { raw = ''; }
    if (!raw) return '';
    const LIMIT = 1_600_000;
    if (raw.length <= LIMIT) return raw;
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('img'));
        i.src = raw;
      });
      const w0 = img.naturalWidth || img.width || 1;
      const h0 = img.naturalHeight || img.height || 1;
      const scale = Math.min(1, 1400 / Math.max(w0, h0));
      const w = Math.max(1, Math.round(w0 * scale));
      const h = Math.max(1, Math.round(h0 * scale));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      if (!ctx) return raw.length <= 3_600_000 ? raw : '';
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      let out = cv.toDataURL('image/jpeg', 0.85);
      if (out.length > LIMIT) out = cv.toDataURL('image/jpeg', 0.72);
      return out.length <= 3_600_000 ? out : '';
    } catch (e) {
      return raw.length <= 3_600_000 ? raw : '';
    }
  }

  function agentSelectorHTML(active) {
    const acc = kaiAccess();
    const opt = (code) => {
      const meta = AGENT_META[code];
      const on = active === code;
      const sub = code === 'vex'
        ? 'Gratis · preguntas comunes'
        : (acc.admin ? 'Premium · admin activo' : acc.active ? `Premium · activo` : `Premium · ${assistantPriceLabel()}`);
      const locked = code === 'kai' && !acc.active;
      const lock = locked ? '<span class="ag-lock" aria-label="No contratado">No contratado</span>' : '';
      return `<button class="agent-opt${on ? ' is-on' : ''}${code === 'kai' ? ' agent-opt--kai' : ''}${locked ? ' is-locked' : ''}" type="button" role="tab" aria-selected="${on}" data-action="agent-switch" data-agent="${code}">
        <img src="${esc(meta.avatar)}" alt="" width="34" height="34" loading="lazy">
        <span class="agent-opt-id"><b>${esc(meta.name)}</b><small>${esc(sub)}</small></span>
        ${lock}<span class="agent-opt-dot" aria-hidden="true"></span>
      </button>`;
    };
    return `<div class="agent-switch" role="tablist" aria-label="Elegir agente">${opt('vex')}${opt('kai')}</div>`;
  }

  function viewKai() {
    const active = state.kai.agent === 'vex' ? 'vex' : 'kai';
    const meta = AGENT_META[active];
    const acc = kaiAccess();
    const all = state.kai.messages || [];
    const msgs = all.filter(m => ((m.agent || 'kai') === 'vex' ? 'vex' : 'kai') === active);
    const kaiLocked = active === 'kai' && !acc.active;
    const notice = state.kai.announcement ? `<p class="chat-notice"><b>Mensaje de R/DEV para todos</b>${esc(state.kai.announcement)}</p>` : '';
    let headSub, body;
    if (active === 'vex') {
      headSub = 'En línea · agente gratuito · solo preguntas comunes';
      const quick = ['¿Qué es /NEXO?', '¿Cuánto cuestan los servicios?', '¿Cómo se paga?', '¿Cómo recibo mi entrega?', '¿Quién es KAI?']
        .map(t => `<button type="button" data-action="kai-quick" data-text="${esc(t)}">${esc(t)}</button>`).join('');
      const empty = `<div class="chat-empty">VEX responde al instante preguntas comunes sobre /NEXO: servicios, precios, pagos, entregas, ideas, feed y tu cuenta.<br><span class="hint">No da atención personalizada ni revisa tu caso.</span></div>`;
      body = `${notice}
        <div class="chat-thread" id="chatThread" aria-live="polite">${msgs.length ? msgs.map(m => messageHTML(m, { agent: active })).join('') : empty}${state.kai.busy ? typingHTML('vex') : ''}</div>
        <div class="chat-quick">${quick}</div>
        ${chatFormHTML('vex')}`;
    } else if (kaiLocked) {
      headSub = acc.pending ? 'Premium · pago pendiente' : acc.expired ? 'Premium · vencido' : 'Premium · no contratado';
      const statusText = acc.pending
        ? `<b>Tu pago está pendiente.</b> Ya registraste tu solicitud del plan Asistente (${esc(assistantPriceLabel())}). KAI se activa en tu cuenta cuando R/DEV confirme el pago.`
        : acc.expired
          ? `<b>Tu plan venció el ${esc(fmtDate(acc.monthStart.toISOString()))}.</b> KAI se renueva por mes calendario: el plan venció el día 1. Renueva por ${esc(assistantPriceLabel())} para volver a hablar con KAI.`
          : `Es el agente premium: se activa con el plan Asistente virtual (${esc(assistantPriceLabel())}) y dura hasta el día 1 del mes siguiente.`;
      const cta = acc.pending
        ? `<a class="btn" href="#/contrataciones">Ver mi solicitud <span class="arr">→</span></a>`
        : `<button class="btn" type="button" data-action="hire" data-service="assistant">${acc.expired ? 'Renovar KAI' : 'Activar KAI'} · ${esc(assistantPriceLabel())} <span class="arr">→</span></button>`;
      body = `${notice}
        <div class="chat-locked" id="chatThread">
          <div class="chat-locked-ico" aria-hidden="true"><img src="assets/kai-avatar.jpg" alt="" width="64" height="64" loading="lazy"></div>
          <h3>KAI no está contratado todavía.</h3>
          <p>${statusText}</p>
          <div class="row" style="justify-content:center;flex-wrap:wrap">
            ${cta}
            <a class="btn btn-ghost" href="#/kai/vex">Hablar con VEX gratis</a>
          </div>
          <p class="hint">Mientras tanto, VEX responde al instante preguntas comunes. KAI es mensual y vence el día 1 de cada mes.</p>
        </div>`;
    } else {
      const aiOn = state.kai.aiReady === true;
      const aiTag = aiOn ? 'IA conectada' : (acc.admin ? 'IA pendiente' : 'agente premium');
      headSub = acc.admin ? `En línea · ${aiTag} · cuenta admin` : `En línea · ${aiTag} · activo hasta el ${fmtDate(acc.until.toISOString())}`;
      const quick = ['¿Qué servicio me conviene?', '¿Cuándo se renueva KAI?', '¿Cómo va mi proyecto?', '¿Cómo se paga?', 'Quiero una web']
        .map(t => `<button type="button" data-action="kai-quick" data-text="${esc(t)}">${esc(t)}</button>`).join('');
      const empty = `<div class="chat-empty">${acc.admin ? 'KAI está activo en tu cuenta de admin, siempre disponible para probar.' : 'KAI está activo en tu cuenta.'}<br>Saluda o cuéntale qué necesita tu negocio: te orienta, arma tu solicitud y sigue tus servicios.</div>`;
      body = `${notice}
        <div class="chat-thread" id="chatThread" aria-live="polite">${msgs.length ? msgs.map(m => messageHTML(m, { agent: active })).join('') : empty}${state.kai.busy ? typingHTML('kai') : ''}</div>
        <div class="chat-quick">${quick}</div>
        ${chatFormHTML('kai')}`;
    }
    const svcs = state.services.length ? state.services.map(s => `<div class="mini-hire" style="cursor:default">
        <div class="suggest-id"><span class="suggest-name">${esc(s.name)}</span><span class="suggest-handle">${priceLabel(s.price_usd)} USD · ${esc(s.period)}</span></div>
        <span class="chip">${esc(s.tagline || '')}</span>
      </div>`).join('') : '<p class="hint">Cargando servicios…</p>';
    const adminNote = isAdmin() ? '<p class="hint">Como admin, respondes a los chats de KAI en <a class="link-volt" href="#/admin">Admin → Chats</a>. Los chats de VEX son automáticos.</p>' : '';
    const kaiSide = active === 'kai' || acc.active
      ? `<section class="card sec">
          <span class="path">rdev/<b>plan-asistente</b></span>
          <h2 class="sec-title">Tu acceso a KAI</h2>
          <p style="font-size:.9rem;color:var(--soft);line-height:1.5">${acc.active
            ? (acc.admin
              ? `Cuenta admin: <b>KAI está activo siempre</b>, sin costo y sin plan Asistente, para probar todas las funciones.`
              : `Activo en tu cuenta hasta el <b>${esc(fmtDate(acc.until.toISOString()))}</b>. El plan es mensual y se renueva el día 1 de cada mes.`)
            : `KAI se activa con el plan Asistente (${esc(assistantPriceLabel())}) y vence el día 1 de cada mes.`}</p>
          ${acc.active && active === 'kai' && state.kai.aiReady === true ? `<p class="hint" style="margin-top:8px">KAI con IA: entiende tu caso, revisa tus contrataciones, registra solicitudes e ideas y puede mirar una imagen (logo, captura, referencia) que le adjuntes.</p>` : ''}
          ${acc.active
            ? (acc.admin ? '' : `<a class="btn btn-ghost btn-sm btn-block" href="#/contrataciones">Ver mi plan en Contrataciones</a>`)
            : `<button class="btn btn-sm btn-block" type="button" data-action="hire" data-service="assistant">${acc.expired ? 'Renovar KAI' : 'Activar KAI'} · ${esc(assistantPriceLabel())}</button>`}
        </section>`
      : '';
    return `<header class="view-head">
        ${pathHTML('kai')}
        <h1 class="view-title">Habla con los agentes.</h1>
        <p class="view-sub">Dos agentes en /NEXO: <b>VEX</b> es gratis y responde al instante preguntas comunes; <b>KAI</b> es premium, se activa en tu cuenta con el plan Asistente y vence el día 1 de cada mes.</p>
      </header>
      <div class="chat-layout">
        <section class="chat-card card">
          ${agentSelectorHTML(active)}
          <div class="chat-head">
            <img class="${active === 'vex' ? 'is-vex' : ''}" src="${esc(meta.avatar)}" alt="" width="40" height="40">
            <div class="chat-head-id"><h2>${esc(meta.name)}</h2><span class="chat-status">${esc(headSub)}</span></div>
            <a class="sec-link" style="margin-left:auto" href="#/agentes">Comparar →</a>
          </div>
          ${body}
        </section>
        <aside class="stack">
          <section class="card sec">
            <span class="path">rdev/<b>servicios</b></span>
            <h2 class="sec-title">Lo que puedes contratar</h2>
            ${svcs}
            <a class="btn btn-sm btn-block" href="#/agentes">Ver agentes y servicios <span class="arr">→</span></a>
            ${adminNote}
          </section>
          ${kaiSide}
          <section class="card sec">
            <span class="path">rdev/<b>jefe</b></span>
            <h2 class="sec-title">KAI responde bajo órdenes de R/DEV.</h2>
            <p style="font-size:.9rem;color:var(--soft);line-height:1.5">KAI es el agente encargado del proyecto y solo responde a las directrices de R/DEV. VEX es el agente gratuito para preguntas comunes. Si algo necesita intervención humana, lo verás por aquí.</p>
          </section>
        </aside>
      </div>`;
  }

  /* ---------- ideas ---------- */
  function ideaListHTML() {
    const all = state.ideas.list || [];
    const list = all.filter(x => state.ideas.filter === 'todas' || x.status === state.ideas.filter);
    if (!all.length) return emptyHTML('Todavía no hay ideas', 'Anota la primera: qué quieres construir, mejorar o probar en tu negocio. R/DEV la revisa y le cambia el estado.', '');
    if (!list.length) return emptyHTML('Sin ideas en este estado', 'Prueba con otro filtro para ver las demás ideas.');
    return list.map(x => {
      const st = IDEA_STATUS[x.status] || { label: x.status, help: '' };
      const a = x.author || {};
      const mine = x.author_id === state.me.id;
      const canDel = mine && (x.status === 'nueva' || x.status === 'archivada');
      return `<article class="idea-card card">
        <div class="idea-top">
          <div class="row" style="gap:7px"><span class="chip chip--${esc(x.status)}">${esc(st.label)}</span><span class="hint">${esc(fmtDate(x.created_at))}</span></div>
          <span class="hint">${a.username ? `por <a class="link-volt" href="#/u/${esc(a.username)}">@${esc(a.username)}</a>` : 'por @—'}</span>
        </div>
        <h3 class="idea-title">${esc(x.title)}</h3>
        ${x.description ? `<p class="idea-desc">${esc(x.description)}</p>` : ''}
        ${x.admin_note ? `<div class="idea-note"><b>R/DEV:</b> ${esc(x.admin_note)}</div>` : ''}
        <div class="idea-foot">
          <span class="hint">${esc(st.help || '')}</span>
          ${canDel ? `<button class="post-del" type="button" data-action="idea-del" data-idea="${esc(x.id)}">Eliminar</button>` : ''}
        </div>
      </article>`;
    }).join('');
  }

  function viewIdeas() {
    const all = state.ideas.list || [];
    const counts = { todas: all.length };
    IDEA_ORDER.forEach(k => { counts[k] = all.filter(x => x.status === k).length; });
    const opts = [['todas', 'Todas']].concat(IDEA_ORDER.map(k => [k, IDEA_STATUS[k].label]));
    const seg = `<div class="seg" role="tablist" aria-label="Filtrar ideas">${opts.map(([k, label]) =>
      `<button class="seg-btn ${state.ideas.filter === k ? 'is-on' : ''}" type="button" role="tab" aria-selected="${state.ideas.filter === k}" data-action="idea-filter" data-filter="${k}">${esc(label)} <small>${counts[k] || 0}</small></button>`).join('')}</div>`;
    return `<header class="view-head">
        ${pathHTML('ideas')}
        <h1 class="view-title">Ideas de /NEXO.</h1>
        <p class="view-sub">El tablero de ideas del sistema. Anota lo que quieres construir o mejorar y sigue su estado: nueva, revisando, aprobada, en marcha, lista o archivada. R/DEV las revisa y te deja notas.</p>
      </header>
      <form class="idea-form card" id="form-idea" autocomplete="off">
        <div class="idea-form-row">
          <label class="field"><span>Título de la idea</span><input class="input" name="title" maxlength="120" placeholder="Ej.: Portal de reservas para Estudio Nova" required></label>
          <button class="btn" type="submit">Guardar idea <span class="arr">→</span></button>
        </div>
        <label class="field"><span>Cuéntala en pocas líneas (opcional)</span><textarea class="input" name="description" rows="2" maxlength="600" placeholder="¿Qué quieres lograr? ¿Para quién es?"></textarea></label>
      </form>
      ${seg}
      <div class="idea-list" id="ideaList" style="margin-top:16px">${ideaListHTML()}</div>`;
  }

  /* ---------- trabajos ---------- */
  function workCardHTML(w) {
    const url = safeUrl(w.url);
    const img = w.image_url && /^https?:\/\//i.test(w.image_url)
      ? `<img class="work-img" src="${esc(w.image_url)}" alt="${esc(w.title)}" loading="lazy">`
      : `<div class="work-ph" aria-hidden="true">${esc(String(w.category || 'R/DEV').slice(0, 12))}</div>`;
    return `<article class="work-card card">
      ${img}
      <div class="work-meta"><span class="chip">${esc(w.category || 'Proyecto')}</span>${w.published ? '' : '<span class="chip chip--archivada">Oculto en la web</span>'}</div>
      <h3 class="work-title">${esc(w.title)}</h3>
      ${w.description ? `<p class="work-desc">${esc(w.description)}</p>` : ''}
      <div class="work-meta">${url ? `<a class="sec-link" href="${esc(url)}" target="_blank" rel="noopener">Ver proyecto ↗</a>` : '<span class="hint">Trabajo de R/DEV</span>'}</div>
    </article>`;
  }

  function viewTrabajos() {
    const works = state.works || [];
    const list = works.length
      ? works.map(workCardHTML).join('')
      : emptyHTML('Todavía no hay trabajos publicados', 'Cuando R/DEV publique un proyecto terminado, aparecerá aquí y en la web de /NEXO.');
    return `<header class="view-head">
        ${pathHTML('trabajos')}
        <h1 class="view-title">Trabajos realizados.</h1>
        <p class="view-sub">Proyectos reales que R/DEV ya puso en producción. Los publicados también se muestran en la web pública de /NEXO.</p>
      </header>
      <div class="works-grid">${list}</div>
      ${isAdmin() ? '<div class="row" style="margin-top:18px"><a class="btn btn-ghost btn-sm" href="#/admin">Gestionar trabajos en Admin →</a></div>' : ''}`;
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
              ${roleChipHTML(user)}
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
            ${isMe ? '<button class="btn btn-ghost btn-xs" type="button" data-action="password-open">Cambiar clave</button>' : ''}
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
    const ADMIN_TABS = ['resumen', 'pagos', 'chats', 'trabajos', 'ideas', 'usuarios', 'publicaciones', 'servicios'];
    const tab = ADMIN_TABS.includes(state.admin.tab) ? state.admin.tab : 'resumen';
    const hires = state.admin.hires || [];
    const posts = state.admin.posts || [];
    const users = state.users || [];
    const allMsgs = state.admin.messages || [];
    const msgs = allMsgs.filter(m => (m.agent || 'kai') === 'kai');
    const works = state.admin.works || [];
    const ideas = state.admin.ideas || [];
    const convUsers = [...new Set(msgs.map(m => m.user_id))];
    const closed = hires.filter(h => h.payment_status === 'pagado').reduce((n, h) => n + (Number(h.price_usd) || 0), 0);
    const due = hires.filter(h => (h.payment_status || 'pendiente') === 'pendiente').reduce((n, h) => n + (Number(h.price_usd) || 0), 0);
    const seg = `<div class="seg admin-tabs" role="tablist" aria-label="Secciones de administración">
        ${[['resumen', 'Resumen'], ['pagos', `Pagos${hires.length ? ' (' + hires.length + ')' : ''}`], ['chats', `Chats${convUsers.length ? ' (' + convUsers.length + ')' : ''}`], ['trabajos', `Trabajos${works.length ? ' (' + works.length + ')' : ''}`], ['ideas', `Ideas${ideas.length ? ' (' + ideas.length + ')' : ''}`], ['usuarios', `Usuarios (${users.length})`], ['publicaciones', `Publicaciones (${posts.length})`], ['servicios', 'Servicios']].map(([k, label]) =>
          `<button class="seg-btn ${tab === k ? 'is-on' : ''}" type="button" role="tab" aria-selected="${tab === k}" data-action="admin-tab" data-tab="${k}">${label}</button>`).join('')}
      </div>`;
    let body = '';
    if (tab === 'resumen') {
      const stats = [
        ['Usuarios', users.length, 'registrados', 'usuarios', ''],
        ['Pagos', hires.length, 'contrataciones', 'pagos', ''],
        ['Cobrado', priceLabel(closed), 'confirmado', 'pagos', ' live'],
        ['Por cobrar', priceLabel(due), 'pendiente', 'pagos', due > 0 ? ' hot' : '']
      ].map(([k, v, s, t, cls]) => `<button class="stat" type="button" data-action="admin-tab" data-tab="${t}" style="text-align:left;cursor:pointer;font:inherit;color:inherit"><span class="stat-k">${k}</span><span class="stat-v${cls || ''}">${v}</span><span class="stat-s">${s}</span></button>`).join('');
      const recentPays = hires.slice(0, 4).map(h => {
        const u = h.user || {};
        const svc = serviceByCode(h.service_code);
        return `<button class="mini-hire" type="button" data-action="admin-tab" data-tab="pagos" style="width:100%;background:none;border:0;text-align:left;cursor:pointer;font:inherit;color:inherit">
          <div class="suggest-id"><span class="suggest-name">${esc(svc ? svc.name : h.service_code)} · <span style="color:var(--volt)">${priceLabel(h.price_usd)}</span></span><span class="suggest-handle">@${esc(u.username || '—')} · ${timeAgo(h.created_at)}</span></div>
          ${payChipHTML(h.payment_status)}
        </button>`;
      }).join('') || '<p class="hint">Aún no hay pagos registrados.</p>';
      const convRows = convUsers.slice(0, 4).map(uid => {
        const list = msgs.filter(m => m.user_id === uid);
        const last = list[list.length - 1];
        const u = (last && last.user) || users.find(x => x.id === uid) || {};
        return `<button class="mini-hire" type="button" data-action="admin-tab" data-tab="chats" style="width:100%;background:none;border:0;text-align:left;cursor:pointer;font:inherit;color:inherit">
          <div class="suggest-id"><span class="suggest-name">@${esc(u.username || 'usuario')}</span><span class="suggest-handle">${esc((last.content || '').slice(0, 48))}${(last.content || '').length > 48 ? '…' : ''}</span></div>
          <span class="conv-count">${list.length}</span>
        </button>`;
      }).join('') || '<p class="hint">Sin chats con KAI todavía.</p>';
      const ideaRows = ideas.slice(0, 4).map(x => {
        const st = IDEA_STATUS[x.status] || { label: x.status };
        return `<button class="mini-hire" type="button" data-action="admin-tab" data-tab="ideas" style="width:100%;background:none;border:0;text-align:left;cursor:pointer;font:inherit;color:inherit">
          <div class="suggest-id"><span class="suggest-name">${esc(x.title)}</span><span class="suggest-handle">@${esc(x.author ? x.author.username : '—')} · ${timeAgo(x.created_at)}</span></div>
          <span class="chip chip--${esc(x.status)}">${esc(st.label)}</span>
        </button>`;
      }).join('') || '<p class="hint">Sin ideas todavía.</p>';
      body = `<div class="stat-grid" style="margin-bottom:18px">${stats}</div>
        <div class="dash-grid">
          <div class="stack">
            <section class="card sec">
              <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Pagos recientes</h2><button class="sec-link" type="button" data-action="admin-tab" data-tab="pagos" style="background:none;border:0;cursor:pointer;padding:0;font:inherit;font-family:var(--mono);font-size:.56rem;letter-spacing:.07em;text-transform:uppercase;color:var(--volt)">Gestionar →</button></div>
              ${recentPays}
            </section>
            <section class="card sec">
              <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Últimas publicaciones</h2><button class="sec-link" type="button" data-action="admin-tab" data-tab="publicaciones" style="background:none;border:0;cursor:pointer;padding:0;font:inherit;font-family:var(--mono);font-size:.56rem;letter-spacing:.07em;text-transform:uppercase;color:var(--volt)">Moderar →</button></div>
              ${posts.slice(0, 3).map(p => `<div class="mini-hire" style="cursor:default"><div class="suggest-id"><span class="suggest-name">@${esc(p.author ? p.author.username : '—')}</span><span class="suggest-handle">${esc((p.content || '').slice(0, 70))}${(p.content || '').length > 70 ? '…' : ''}</span></div><span class="hint">${timeAgo(p.created_at)}</span></div>`).join('') || '<p class="hint">Sin publicaciones todavía.</p>'}
            </section>
          </div>
          <aside class="stack">
            <section class="card sec">
              <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Chats con KAI</h2><button class="sec-link" type="button" data-action="admin-tab" data-tab="chats" style="background:none;border:0;cursor:pointer;padding:0;font:inherit;font-family:var(--mono);font-size:.56rem;letter-spacing:.07em;text-transform:uppercase;color:var(--volt)">Responder →</button></div>
              ${convRows}
            </section>
            <section class="card sec">
              <div class="sec-head" style="margin-bottom:2px"><h2 class="sec-title">Ideas recientes</h2><button class="sec-link" type="button" data-action="admin-tab" data-tab="ideas" style="background:none;border:0;cursor:pointer;padding:0;font:inherit;font-family:var(--mono);font-size:.56rem;letter-spacing:.07em;text-transform:uppercase;color:var(--volt)">Organizar →</button></div>
              ${ideaRows}
            </section>
          </aside>
        </div>
        <p class="hint" style="margin-top:18px">Administrador único: @${esc(state.me.username)}. Como admin también tienes todas las funciones de un usuario normal: publicar (también como KAI), comentar, seguir, dar me gusta, contratar y hablar con los agentes.</p>`;
    } else if (tab === 'pagos') {
      const sum = (arr) => arr.reduce((n, h) => n + (Number(h.price_usd) || 0), 0);
      const paid = hires.filter(h => h.payment_status === 'pagado');
      const pend = hires.filter(h => (h.payment_status || 'pendiente') === 'pendiente');
      const refunded = hires.filter(h => h.payment_status === 'reembolsado');
      const pills = `<div class="pay-summary">
          <div class="pay-pill live"><span>Cobrado</span><b>${priceLabel(sum(paid))}</b></div>
          <div class="pay-pill hot"><span>Por cobrar</span><b>${priceLabel(sum(pend))}</b></div>
          <div class="pay-pill"><span>Reembolsado</span><b>${priceLabel(sum(refunded))}</b></div>
          <div class="pay-pill"><span>Servicios</span><b>${hires.length}</b></div>
        </div>`;
      body = hires.length ? pills + `<div class="stack">${hires.map(h => {
        const u = h.user || {};
        const svc = serviceByCode(h.service_code);
        const st = STATUS[h.status] || { label: h.status };
        return `<form class="admin-hire card" data-admin-hire="${esc(h.id)}">
          <div class="admin-hire-top">
            <div>
              <span class="mono">rdev/pago/${esc(h.id.slice(0, 8))} · ${esc(fmtDate(h.created_at))}</span>
              <h3>${esc(svc ? svc.name : h.service_code)} <b>${priceLabel(h.price_usd)} USD</b> <span class="hint" style="text-transform:uppercase">${esc(h.period)}</span></h3>
              <p class="hint">Cliente: <a class="link-volt" href="#/u/${esc(u.username || '')}">@${esc(u.username || '—')}</a> · ${esc(u.display_name || '')}</p>
              ${h.business_name ? `<p style="font-size:.9rem;color:var(--soft);margin-top:5px">Negocio: <b>${esc(h.business_name)}</b></p>` : ''}
              ${h.notes ? `<div class="hire-notes" style="margin-top:8px">${esc(h.notes)}</div>` : ''}
            </div>
            <div class="hire-badges"><span class="chip chip--${esc(h.status)}">${esc(st.label)}</span>${payChipHTML(h.payment_status)}</div>
          </div>
          <div class="admin-hire-grid">
            <label class="field"><span>Estado del servicio</span><select class="input" name="status">${STATUS_ORDER.map(k => `<option value="${k}"${h.status === k ? ' selected' : ''}>${STATUS[k].label}</option>`).join('')}</select></label>
            <label class="field"><span>Estado del pago</span><select class="input" name="payment_status">${PAY_ORDER.map(k => `<option value="${k}"${(h.payment_status || 'pendiente') === k ? ' selected' : ''}>${PAY_STATUS[k].label}</option>`).join('')}</select></label>
            <label class="field"><span>Método de pago</span><input class="input" name="payment_method" maxlength="60" value="${esc(h.payment_method || '')}" placeholder="Pago Móvil, Zelle, Binance…"></label>
            <label class="field"><span>Pagado el</span><input class="input" value="${esc(h.paid_at ? fmtDate(h.paid_at) : '—')}" disabled></label>
            <label class="field span2"><span>Enlace de entrega</span><input class="input" name="delivery_url" maxlength="500" value="${esc(h.delivery_url || '')}" placeholder="https://… (web, carpeta o archivo)"></label>
            <label class="field span2"><span>Nota de entrega</span><input class="input" name="delivery_note" maxlength="600" value="${esc(h.delivery_note || '')}" placeholder="Ej.: Tu web ya está publicada. Aquí tienes el enlace y los accesos."></label>
            <label class="field span4"><span>Nota para el cliente</span><input class="input" name="admin_note" maxlength="600" value="${esc(h.admin_note || '')}" placeholder="Ej.: Pago confirmado. Arrancamos con el diseño esta semana."></label>
            <div class="span4 row" style="justify-content:space-between">
              <span class="hint">El cliente ve el pago, la entrega y tus notas en “Mis contrataciones”.${h.service_code === 'assistant' ? ' KAI queda activo en su cuenta hasta el día 1 del mes siguiente al pago.' : ''}</span>
              <span class="row">
                ${h.service_code === 'assistant' ? `<button class="btn btn-ghost btn-sm" type="button" data-action="admin-renew" data-hire="${esc(h.id)}">Renovar mes (hoy)</button>` : ''}
                <button class="btn btn-sm" type="submit">Guardar cambios</button>
              </span>
            </div>
          </div>
        </form>`;
      }).join('')}</div>` : '<div class="admin-empty">Aún no hay pagos ni contrataciones. Cuando alguien contrate un servicio, aparecerá aquí para que registres su pago y su entrega. El plan Asistente activa a KAI en la cuenta del cliente hasta el día 1 del mes siguiente.</div>';
    } else if (tab === 'chats') {
      const settings = `<form class="card admin-settings" data-kai-settings>
          <label class="field"><span>Mensaje de KAI para todos (lo define el jefe)</span><input class="input" name="announcement" maxlength="300" value="${esc(state.admin.announcement || '')}" placeholder="Ej.: Esta semana las webs tienen prioridad de entrega."></label>
          <button class="btn btn-sm" type="submit">Publicar mensaje</button>
        </form>`;
      if (!convUsers.length) {
        body = settings + '<div class="admin-empty">Aún no hay chats con KAI. Cuando alguien con el plan Asistente activo le escriba, verás la conversación aquí y podrás responder como KAI. Los chats con VEX (agente gratuito) son automáticos y no requieren respuesta.</div>';
      } else {
        if (!state.admin.chatUser || !convUsers.includes(state.admin.chatUser)) state.admin.chatUser = convUsers[0];
        const activeId = state.admin.chatUser;
        const convList = convUsers.map(uid => {
          const list = msgs.filter(m => m.user_id === uid);
          const last = list[list.length - 1];
          const u = (last && last.user) || users.find(x => x.id === uid) || { username: 'usuario' };
          return `<button class="conv-btn ${uid === activeId ? 'is-on' : ''}" type="button" data-action="admin-chat-open" data-user="${esc(uid)}">
            ${avatarHTML(u, 'avatar--sm')}
            <span class="conv-id"><span class="conv-name">${esc(u.display_name || u.username)}</span><span class="conv-last">${esc((last && last.content) || '')}</span></span>
            <span class="conv-count">${list.length}</span>
          </button>`;
        }).join('');
        const thread = msgs.filter(m => m.user_id === activeId);
        const activeUser = (thread[0] && thread[0].user) || users.find(x => x.id === activeId) || { username: 'usuario' };
        body = settings + `<div class="admin-chat-grid">
          <div><p class="hint" style="margin-bottom:8px">Conversaciones con KAI (${convUsers.length}) · VEX es automático</p><div class="conv-list">${convList}</div></div>
          <section class="chat-card card">
            <div class="chat-head">
              ${avatarHTML(activeUser, 'avatar--sm')}
              <div class="chat-head-id"><h2>@${esc(activeUser.username)}</h2><span class="chat-status">Canal con KAI · ${thread.length} mensajes</span></div>
              <a class="sec-link" style="margin-left:auto" href="#/u/${esc(activeUser.username)}">Ver perfil →</a>
            </div>
            <div class="chat-thread" id="adminChatThread" style="max-height:min(48dvh,480px)">${thread.map(m => messageHTML(m, { adminView: true, username: activeUser.username })).join('')}</div>
            <form class="chat-form" data-admin-reply="${esc(activeId)}" autocomplete="off">
              <textarea class="input" name="content" rows="1" maxlength="1000" placeholder="Responder como KAI (se verá como KAI · R/DEV)…" aria-label="Respuesta como KAI" required></textarea>
              <button class="btn" type="submit">Enviar <span class="arr">→</span></button>
            </form>
          </section>
        </div>`;
      }
    } else if (tab === 'trabajos') {
      const workForm = (w, isNew) => `<form class="admin-work card" data-admin-work="${isNew ? '' : esc(w.id)}" autocomplete="off">
          <div class="admin-hire-top">
            <div>
              <span class="mono">${isNew ? 'rdev/trabajo/nuevo' : 'rdev/trabajo/' + esc(String(w.id).slice(0, 8))}</span>
              <h3 style="font-size:1rem;font-weight:700;margin:3px 0 0">${isNew ? 'Nuevo trabajo' : esc(w.title)}</h3>
            </div>
            ${isNew ? '' : `<span class="row">${w.published ? '<span class="chip chip--live">Visible en la web</span>' : '<span class="chip chip--archivada">Oculto</span>'}</span>`}
          </div>
          <div class="admin-hire-grid">
            <label class="field span2"><span>Título</span><input class="input" name="title" maxlength="120" value="${esc(w.title || '')}" placeholder="Ej.: Panel de reservas para Estudio Nova" required></label>
            <label class="field"><span>Categoría</span><input class="input" name="category" maxlength="40" value="${esc(w.category || 'Web')}" placeholder="Web, Plataforma, App…"></label>
            <label class="field"><span>Orden</span><input class="input" name="sort" type="number" step="1" value="${esc(Number(w.sort) || 0)}"></label>
            <label class="field span2"><span>Descripción corta</span><textarea class="input" name="description" maxlength="600" placeholder="Qué hace y qué problema resuelve.">${esc(w.description || '')}</textarea></label>
            <label class="field span2"><span>Enlace del proyecto (opcional)</span><input class="input" name="url" maxlength="500" value="${esc(w.url || '')}" placeholder="https://…"></label>
            <label class="field span2"><span>URL de imagen (opcional)</span><input class="input" name="image_url" maxlength="800" value="${esc(w.image_url || '')}" placeholder="https://… o sube una abajo"></label>
            <label class="field span2"><span>Subir imagen (JPG, PNG o WEBP · máx. 2 MB)</span><input class="input" type="file" name="image" accept="image/jpeg,image/png,image/webp"></label>
            <label class="field span2" style="justify-items:start"><span>Visible en la web pública</span><span class="row" style="min-height:46px"><input type="checkbox" name="published" ${isNew || w.published ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--volt)"><span class="hint" style="color:var(--soft)">Publicado</span></span></label>
            ${w.image_url ? `<div class="span4"><img class="work-thumb" src="${esc(w.image_url)}" alt=""></div>` : ''}
            <div class="span4 row" style="justify-content:space-between">
              <span class="hint">${isNew ? 'Al guardar aparece en la app y, si está publicado, en la web pública de /NEXO.' : 'Los cambios se reflejan al recargar la app y la web pública.'}</span>
              <span class="row">${isNew ? '' : `<button class="post-del" type="button" data-action="admin-work-del" data-work="${esc(w.id)}">Eliminar</button>`}<button class="btn btn-sm" type="submit">${isNew ? 'Agregar trabajo' : 'Guardar'}</button></span>
            </div>
          </div>
        </form>`;
      body = `<div class="stack">
        ${workForm({ category: 'Web', sort: works.length ? Math.max(...works.map(x => Number(x.sort) || 0)) + 1 : 1 }, true)}
        ${works.length ? works.map(w => workForm(w, false)).join('') : '<div class="admin-empty">Aún no hay trabajos. Agrega el primero arriba.</div>'}
      </div>`;
    } else if (tab === 'ideas') {
      body = ideas.length ? `<div class="stack">${ideas.map(x => {
        const a = x.author || {};
        const st = IDEA_STATUS[x.status] || { label: x.status };
        return `<form class="admin-idea card" data-admin-idea="${esc(x.id)}">
          <div class="admin-hire-top">
            <div>
              <span class="mono">rdev/idea/${esc(x.id.slice(0, 8))} · ${esc(fmtDate(x.created_at))} · <a class="link-volt" href="#/u/${esc(a.username || '')}">@${esc(a.username || '—')}</a></span>
              <h3 style="font-size:1rem;font-weight:700;margin:4px 0 0">${esc(x.title)}</h3>
              ${x.description ? `<p style="font-size:.9rem;color:var(--soft);margin-top:6px;line-height:1.5;white-space:pre-wrap">${esc(x.description)}</p>` : ''}
            </div>
            <span class="chip chip--${esc(x.status)}">${esc(st.label)}</span>
          </div>
          <div class="admin-idea-form">
            <label class="field"><span>Estado</span><select class="input" name="status">${IDEA_ORDER.map(k => `<option value="${k}"${x.status === k ? ' selected' : ''}>${IDEA_STATUS[k].label}</option>`).join('')}</select></label>
            <label class="field grow"><span>Nota para el autor</span><input class="input" name="admin_note" maxlength="600" value="${esc(x.admin_note || '')}" placeholder="Ej.: Buena idea. La revisamos esta semana."></label>
            <button class="btn btn-sm" type="submit">Guardar</button>
            <button class="post-del" type="button" data-action="admin-idea-del" data-idea="${esc(x.id)}">Eliminar</button>
          </div>
        </form>`;
      }).join('')}</div>` : '<div class="admin-empty">Aún no hay ideas. Cuando alguien registre una, aparecerá aquí para que le cambies el estado y le dejes una nota.</div>';
    } else if (tab === 'usuarios') {
      body = users.length ? `<div class="stack">${users.map(u => `<div class="admin-user card">
          ${avatarHTML(u)}
          <div class="admin-user-id">
            <div class="admin-user-name">${esc(u.display_name || u.username)} ${u.role === 'admin' ? '<span class="chip chip--admin">Admin único</span>' : (u.is_agent ? '<span class="chip chip--agent">Agente KAI</span>' : '')} ${u.suspended ? '<span class="chip chip--cancelado">Suspendido</span>' : '<span class="chip chip--activo">Activo</span>'}</div>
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
      const kaiComposer = kaiProfile()
        ? `<div class="stack" style="margin-bottom:16px">${kaiComposerHTML()}<p class="hint">Publicas en el feed con el perfil real de KAI (@kai). También puedes comentar como KAI desde cualquier publicación.</p></div>`
        : '';
      body = kaiComposer + (posts.length ? `<div class="stack">${posts.map(p => {
        const a = p.author || {};
        const likes = p.likes.length;
        return `<div class="admin-post card">
          <div class="admin-post-top">
            <span class="mono">rdev/post/${esc(p.id.slice(0, 8))} · <a class="link-volt" href="#/u/${esc(a.username || '')}">@${esc(a.username || '—')}</a>${a.is_agent ? ' · Agente KAI' : ''} · ${timeAgo(p.created_at)} · ${likes} me gusta · ${Number(p.comment_count) || 0} comentarios</span>
            <button class="post-del" type="button" data-action="post-del" data-post="${esc(p.id)}">Eliminar</button>
          </div>
          <p>${esc(p.content)}</p>
        </div>`;
      }).join('')}</div>` : '<div class="admin-empty">No hay publicaciones en el feed.</div>');
    }
    return `<header class="view-head">
        ${pathHTML('admin')}
        <h1 class="view-title">Centro de mando.</h1>
        <p class="view-sub">Solo @${esc(state.me.username)}. Controla pagos y entregas, chats con KAI, publicaciones y comentarios de KAI, trabajos, ideas, usuarios y servicios de /NEXO. Tu cuenta también funciona como la de cualquier usuario.</p>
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

  function openPasswordModal() {
    openModal(`<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pwTitle">
      <button class="modal-x" type="button" data-action="modal-close" aria-label="Cerrar">×</button>
      ${pathHTML('clave')}
      <h2 class="modal-title" id="pwTitle">Cambiar clave.</h2>
      <p class="modal-desc">Actualiza la clave de acceso a tu cuenta. Necesitas tu clave actual para confirmar.</p>
      <form class="form-grid" id="form-password" novalidate>
        <label class="field"><span>Clave actual</span><input class="input" name="current" type="password" autocomplete="current-password" required></label>
        <label class="field"><span>Nueva clave (mínimo 6)</span><input class="input" name="next" type="password" autocomplete="new-password" minlength="6" required></label>
        <label class="field"><span>Repite la nueva clave</span><input class="input" name="next2" type="password" autocomplete="new-password" minlength="6" required></label>
        <div id="pwMsgSlot"></div>
        <div class="modal-actions">
          <button class="btn" type="submit">Guardar nueva clave <span class="arr">→</span></button>
          <button class="btn btn-ghost" type="button" data-action="modal-close">Cancelar</button>
        </div>
      </form>
    </div>`);
    const first = $('#form-password input');
    if (first) setTimeout(() => { try { first.focus(); } catch (e) {} }, 60);
  }

  function setPwMsg(msg) {
    const el = $('#pwMsgSlot');
    if (el) el.innerHTML = msg ? `<p class="form-err" role="alert">${esc(msg)}</p>` : '';
  }

  async function submitPassword(form) {
    const fd = new FormData(form);
    const current = String(fd.get('current') || '');
    const next = String(fd.get('next') || '');
    const next2 = String(fd.get('next2') || '');
    if (!current || !next) { setPwMsg('Completa los tres campos.'); return; }
    if (next.length < 6) { setPwMsg('La nueva clave debe tener al menos 6 caracteres.'); return; }
    if (next !== next2) { setPwMsg('Las nuevas claves no coinciden.'); return; }
    if (next === current) { setPwMsg('La nueva clave debe ser diferente a la actual.'); return; }
    const email = state.me && state.session && state.session.user ? state.session.user.email : '';
    if (!email) { setPwMsg('No pudimos identificar tu cuenta. Vuelve a iniciar sesión.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const reauth = await sb.auth.signInWithPassword({ email, password: current });
    if (reauth.error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Guardar nueva clave <span class="arr">→</span>'; }
      setPwMsg('La clave actual no es correcta.');
      return;
    }
    const upd = await sb.auth.updateUser({ password: next });
    if (upd.error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Guardar nueva clave <span class="arr">→</span>'; }
      setPwMsg(friendlyAuthError(upd.error, 'password'));
      return;
    }
    closeModal();
    toast('Clave actualizada. Úsala en tu próximo inicio de sesión.');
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
        <label class="field"><span>Nombre de tu negocio (opcional)</span><input class="input" name="business_name" maxlength="120" placeholder="Ej.: Estudio Nova"></label>
        <label class="field"><span>¿Qué necesitas? (opcional)</span><textarea class="input" name="notes" rows="3" maxlength="800" placeholder="Cuéntanos qué tienes en mente…"></textarea></label>
        <p class="hint">Sin pago en línea por ahora: tu solicitud queda registrada en tu cuenta y R/DEV te escribe por Instagram (${esc(CFG.IG_HANDLE)}) para coordinar el pago y el arranque. Cuando se confirme, verás tu pago y tu entrega en “Mis contrataciones”.</p>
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
          <a class="btn" href="#/kai/kai" data-action="modal-go">Hablar con los agentes <span class="arr">→</span></a>
          <button class="btn btn-ghost" type="button" data-action="copy-ig">Copiar resumen y abrir Instagram</button>
          <a class="btn btn-ghost" href="#/contrataciones" data-action="modal-go">Ver mis contrataciones</a>
        </div>
        <p class="hint">Cuando R/DEV confirme tu pago y tu entrega, lo verás actualizado en “Mis contrataciones”. KAI te orienta mientras tanto desde el chat.</p>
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
    const btn0 = form.querySelector('button[type=submit]');
    const btnLabel = btn0 ? btn0.innerHTML : 'Publicar <span class="arr">→</span>';
    const asKai = form.dataset.asKai === '1' || new FormData(form).get('as_kai') === '1';
    const kp = kaiProfile();
    if (asKai && !(isAdmin() && kp)) { toast('Solo la administración puede publicar como KAI.'); return; }
    const btn = btn0;
    if (btn) { btn.disabled = true; btn.textContent = 'Publicando…'; }
    const { error } = await sb.from('posts').insert({ author_id: asKai ? kp.id : state.me.id, content });
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = btnLabel; }
      toast('No se pudo publicar: ' + error.message);
      return;
    }
    state.draft = '';
    await loadFeedPosts();
    if (state.route === 'admin') await loadAdminData();
    toast(asKai ? 'Publicado en el feed como KAI.' : 'Publicado en el feed.');
    renderShell();
  }

  /* ---------- comentarios ---------- */
  async function toggleComments(postId) {
    if (!postId) return;
    const isOpen = state.comments.open.includes(postId);
    if (isOpen) state.comments.open = state.comments.open.filter(id => id !== postId);
    else {
      state.comments.open = state.comments.open.concat(postId);
      if (!state.comments.byPost[postId]) await loadComments(postId);
    }
    renderShell();
    const el = document.querySelector(`[data-post-id="${cssEsc(postId)}"]`);
    if (el && !isOpen) { try { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }
  }

  async function submitComment(form) {
    const postId = form.dataset.commentPost;
    const input = form.querySelector('input[name=content]');
    const content = String((input && input.value) || '').trim();
    if (!postId || !content) { toast('Escribe un comentario.'); if (input) input.focus(); return; }
    const asKai = new FormData(form).get('as_kai') === '1';
    const kp = kaiProfile();
    if (asKai && !(isAdmin() && kp)) { toast('Solo la administración puede comentar como KAI.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Enviando…'; }
    const { error } = await sb.from('comments').insert({ post_id: postId, author_id: asKai ? kp.id : state.me.id, content });
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = 'Comentar'; }
      toast('No se pudo comentar: ' + error.message);
      return;
    }
    if (!state.comments.open.includes(postId)) state.comments.open.push(postId);
    await loadComments(postId);
    const post = findPostById(postId);
    if (post) post.comment_count = (Number(post.comment_count) || 0) + 1;
    toast(asKai ? 'Comentario publicado como KAI.' : 'Comentario publicado.');
    renderShell();
  }

  async function deleteComment(commentId, postId, btn) {
    if (!commentId) return;
    if (!window.confirm('¿Eliminar este comentario? No se puede deshacer.')) return;
    btn.disabled = true;
    const { error } = await sb.from('comments').delete().eq('id', commentId);
    if (error) { btn.disabled = false; toast('No se pudo eliminar: ' + error.message); return; }
    if (state.comments.byPost[postId]) state.comments.byPost[postId] = state.comments.byPost[postId].filter(c => c.id !== commentId);
    const post = findPostById(postId);
    if (post) post.comment_count = Math.max(0, (Number(post.comment_count) || 0) - 1);
    toast('Comentario eliminado.');
    renderShell();
  }

  async function adminRenewHire(btn) {
    const id = btn.dataset.hire;
    const h = (state.admin.hires || []).find(x => x.id === id);
    if (!h) return;
    if (!window.confirm('¿Renovar el mes de KAI para este cliente? La fecha de pago pasa a hoy y KAI queda activo hasta el día 1 del próximo mes.')) return;
    btn.disabled = true; btn.textContent = 'Renovando…';
    const { data, error } = await sb.from('hires').update({ payment_status: 'pagado', paid_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) {
      btn.disabled = false; btn.textContent = 'Renovar mes (hoy)';
      toast('No se pudo renovar: ' + error.message);
      return;
    }
    const fields = ['payment_status', 'paid_at', 'updated_at'];
    for (const list of [state.admin.hires, state.hires]) {
      const item = list.find(x => x.id === id);
      if (item) fields.forEach(k => { item[k] = data[k]; });
    }
    toast('Mes renovado. KAI queda activo hasta el día 1 del próximo mes.');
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
    const payment_status = String(fd.get('payment_status') || 'pendiente');
    const payment_method = String(fd.get('payment_method') || '').trim();
    let delivery_url = String(fd.get('delivery_url') || '').trim();
    if (delivery_url && !/^https?:\/\//i.test(delivery_url)) delivery_url = 'https://' + delivery_url;
    if (delivery_url && !safeUrl(delivery_url)) { toast('El enlace de entrega debe ser una URL http(s) válida.'); return; }
    const delivery_note = String(fd.get('delivery_note') || '').trim();
    const admin_note = String(fd.get('admin_note') || '').trim();
    if (!STATUS[status] || !PAY_STATUS[payment_status]) { toast('Estado no válido.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const { data, error } = await sb.from('hires').update({ status, payment_status, payment_method, delivery_url, delivery_note, admin_note }).eq('id', id).select('*').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = 'Guardar cambios'; }
      toast('No se pudo guardar: ' + error.message);
      return;
    }
    const fields = ['status', 'payment_status', 'payment_method', 'delivery_url', 'delivery_note', 'admin_note', 'paid_at', 'updated_at'];
    for (const list of [state.admin.hires, state.hires]) {
      const item = list.find(x => x.id === id);
      if (item) fields.forEach(k => { item[k] = data[k]; });
    }
    toast('Pago y entrega actualizados.');
    renderShell();
  }

  async function submitKaiSettings(form) {
    const fd = new FormData(form);
    const announcement = String(fd.get('announcement') || '').trim();
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Publicando…'; }
    const { data, error } = await sb.from('kai_settings').update({ announcement }).eq('id', 1).select('announcement').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.textContent = 'Publicar mensaje'; }
      toast('No se pudo guardar: ' + error.message);
      return;
    }
    state.admin.announcement = data.announcement || '';
    state.kai.announcement = data.announcement || '';
    toast(announcement ? 'Mensaje de KAI actualizado para todos.' : 'Mensaje de KAI borrado.');
    renderShell();
  }

  /* ---------- agentes: respuestas por reglas (VEX gratis · KAI premium) ---------- */
  const normText = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

  function agentPrices() {
    const svc = (code) => state.services.find(s => s.code === code) || null;
    const w = svc('web') || { price_usd: 30, period: 'pago único' };
    const b = svc('brand') || { price_usd: 15, period: 'pago único' };
    const a = svc('assistant') || { price_usd: 5, period: 'al mes' };
    const list = `Web ${priceLabel(w.price_usd)} (${w.period}) · Branding ${priceLabel(b.price_usd)} (${b.period}) · Asistente ${priceLabel(a.price_usd)} ${a.period}`;
    return { w, b, a, list };
  }

  /* Motor de reglas: misma base de conocimiento para ambos agentes; VEX responde corto y solo lo común, KAI amplía y personaliza. */
  const AGENT_RULES = [
    { id: 'pago', w: 3.4, re: /(como se paga|formas? de pago|metodos? de pago|pagar|pago movil|zelle|binance|transferencia|efectivo|tarjeta|donde pago|se paga en linea|cobro en linea|pago en linea)/ },
    { id: 'entrega', w: 3.2, re: /(entrega|entregar|plazo|cuanto tarda|cuando (estara|lo recibo|recibo|me lo dan)|como recibo|recibir mi|fecha de entrega|tiempo de entrega)/ },
    { id: 'kai_premium', w: 3.2, re: /(kai premium|plan asistente|suscripcion|renovar|renovacion|vence|vencimiento|dia 1|primer dia|cuando se renueva|activar kai|activar el plan|cuanto dura|plan mensual|mensualidad|se renueva)/ },
    { id: 'web', w: 3.0, re: /(pagina web|pagina|pajina|web|sitio|landing)/ },
    { id: 'branding', w: 3.0, re: /(branding|manual de marca|identidad|logo|colores|tipografia|mi marca)/ },
    { id: 'asistente', w: 3.0, re: /(asistente|edita mi web|edicion mensual|consejos cada mes)/ },
    { id: 'mi_estado', w: 3.0, re: /(mi plan|mi suscripcion|estoy activo|tengo kai activo|mi solicitud|mis contrataciones|como va mi|mi proyecto|mi pago|estado de mi|mi entrega)/ },
    { id: 'agentes', w: 2.8, re: /(que agentes|los agentes|agentes?|vex|diferencia entre|quien es vex|que hace vex)/ },
    { id: 'kai_quien', w: 2.8, re: /(quien es kai|que es kai|que hace kai|hablar con kai|kai es un)/ },
    { id: 'jefe', w: 2.8, re: /(quien (te |lo )?controla|quien manda|quien dirige|jefe|jefa|dueno|directrices|ordenes|quien responde)/ },
    { id: 'ideas', w: 2.6, re: /(idea|ideas|sugerencia|sugerir|propuesta|proyecto nuevo)/ },
    { id: 'contratar', w: 2.6, re: /(como contrato|como contratar|contratar|solicitar|solicitud|como activo|como compro|como empiezo|pasos|proceso)/ },
    { id: 'nexo', w: 2.6, re: /(que es nexo|que es \/nexo|nexo|rdev|r\/dev|plataforma|para que sirve|de que trata|que puedo hacer)/ },
    { id: 'precios', w: 2.4, re: /(cuanto (cuesta|cuestan|vale|valen|salen|es)|precio|precios|tarifa|costo|costos|cobran|valor)/ },
    { id: 'cuenta', w: 2.4, re: /(mi cuenta|la cuenta|crear cuenta|registrar|registro|iniciar sesion|entrar|clave|contrasena|mi usuario|mi perfil|editar perfil|cambiar clave)/ },
    { id: 'feed', w: 2.4, re: /(feed|publicar|publicacion|post|comentar|comentario|seguir|seguidores|me gusta|likes?)/ },
    { id: 'trabajos', w: 2.4, re: /(trabajos?|portafolio|ejemplos?|proyectos?|casos|muestras?)/ },
    { id: 'contacto', w: 2.4, re: /(contacto|instagram|rdev\.lab|hablar con rdev|escribir a rdev|comunicarme|atencion al cliente|soporte humano)/ },
    { id: 'seguridad', w: 2.4, re: /(seguro|segura|seguridad|privacidad|privado|datos|confidencial|ven mis mensajes|quien ve mi chat)/ },
    { id: 'saludo', w: 0, re: /(hola|buenas|hey|saludos|buenos dias|buenas tardes|buenas noches|que tal)/ },
    { id: 'gracias', w: 0, re: /(gracias|genial|perfecto|excelente|buenisimo|chevere|super|listo)/ },
    { id: 'servicios', w: 1.6, re: /(servicio|servicios|conviene|recomiendas|recomiendame|necesito|quiero|busco|ayuda|que hago|por donde empiezo)/ }
  ];

  function detectIntent(norm) {
    const words = norm.split(' ').filter(Boolean).length;
    let best = { id: 'fallback', score: 0 };
    for (const r of AGENT_RULES) {
      if (!r.re.test(norm)) continue;
      let score = r.w;
      if (r.id === 'saludo') score = words <= 4 ? 2.6 : 0.3;
      if (r.id === 'gracias') score = words <= 4 ? 2.4 : 0.3;
      if (score > best.score) best = { id: r.id, score };
    }
    return best.id;
  }

  function myHiresSummary() {
    const hs = state.hires || [];
    const acc = kaiAccess();
    const kaiLine = acc.admin
      ? 'Tu cuenta admin tiene KAI activo siempre para probar, sin plan ni pago.'
      : acc.active
      ? `KAI está activo en tu cuenta hasta el ${fmtDate(acc.until.toISOString())}.`
      : acc.pending ? 'Tu plan Asistente está pendiente de confirmación de pago.'
      : acc.expired ? `Tu plan Asistente venció el ${fmtDate(acc.monthStart.toISOString())}; puedes renovarlo en Agentes.`
      : 'Todavía no tienes el plan Asistente activo.';
    if (!hs.length) return `${kaiLine} No tienes contrataciones registradas: cuando envíes una solicitud desde Agentes, la verás en Mis contrataciones con su pago y su entrega.`;
    const parts = hs.slice(0, 4).map(h => {
      const svc = serviceByCode(h.service_code);
      const ps = (PAY_STATUS[h.payment_status] || PAY_STATUS.pendiente).label;
      const st = (STATUS[h.status] || { label: h.status }).label;
      return `${svc ? svc.name : h.service_code} (${st}, pago ${ps}${h.delivery_url || h.delivery_note ? ', con entrega lista' : ''})`;
    });
    return `${kaiLine} Tus contrataciones: ${parts.join('; ')}. El detalle completo está en Mis contrataciones.`;
  }

  function agentReply(text, agent = 'kai') {
    const norm = normText(text);
    const intent = detectIntent(norm);
    const { w, b, a, list } = agentPrices();
    const kai = agent !== 'vex';
    const ig = CFG.IG_HANDLE;
    const next = '\n\n¿Quieres que siga con algo puntual?';
    switch (intent) {
      case 'saludo':
        return kai
          ? `¡Hola! Soy KAI, tu agente en /NEXO y activo en tu cuenta. Puedo orientarte con tu web, tu marca o tu plan Asistente, revisar tus contrataciones y ayudarte a armar tu solicitud. ¿Qué necesita tu negocio ahora?`
          : `¡Hola! Soy VEX, el agente gratuito de /NEXO. Respondo al instante preguntas comunes sobre servicios, precios, pagos, entregas, ideas y tu cuenta. ¿Qué quieres saber?`;
      case 'gracias':
        return kai
          ? `¡Con gusto! Cuando quieras seguimos. Si ya sabes qué necesitas, entra a Agentes y envía tu solicitud; si quieres que revise tu caso, aquí estoy.`
          : `¡Con gusto! Si te queda otra duda común, aquí estoy. Para algo personalizado, activa a KAI con el plan Asistente.`;
      case 'pago':
        return kai
          ? `Por ahora no hay cobro en línea: el pago se coordina con R/DEV por Instagram (${ig}). Cuando R/DEV lo confirme, tu contratación pasa a “Pagado” en Mis contrataciones con fecha y método. Si tu plan Asistente está pendiente, KAI se activa en cuanto se confirme el pago.`
          : `El pago se coordina con R/DEV por Instagram (${ig}); no hay cobro en línea. Cuando R/DEV lo confirma, aparece como “Pagado” en Mis contrataciones.`;
      case 'entrega':
        return kai
          ? `Cada servicio se entrega dentro de tu cuenta: cuando esté listo verás el enlace y la nota en Mis contrataciones, y el estado del servicio actualizado. El tiempo depende del alcance y lo coordina R/DEV contigo por Instagram (${ig}).`
          : `La entrega aparece en Mis contrataciones: enlace, nota y estado del servicio. El plazo lo coordina R/DEV contigo por Instagram (${ig}).`;
      case 'kai_premium':
        return kai
          ? `KAI es el agente premium: se activa en tu cuenta con el plan Asistente virtual (${assistantPriceLabel()}) y responde bajo las directrices de R/DEV. Es mensual por mes calendario: vence el día 1 de cada mes y, si no lo renuevas, KAI deja de estar disponible y solo sigue VEX (gratis). Se activa cuando R/DEV confirma tu pago; puedes solicitarlo o renovarlo desde Agentes.`
          : `KAI es el agente premium: se activa con el plan Asistente virtual (${assistantPriceLabel()}). Es mensual y vence el día 1 de cada mes: si no se renueva, KAI deja de estar disponible. Se solicita o renueva desde Agentes. Para el detalle de tu caso, habla con KAI.`;
      case 'web':
        return kai
          ? `La Creación de web cuesta ${priceLabel(w.price_usd)} (${w.period}): diseño alineado a tu marca, versión para teléfono y escritorio, y publicada en internet. Puedes activarla en Agentes → Contratar; queda registrada en tu cuenta y R/DEV te escribe por Instagram para coordinar el pago y el arranque.`
          : `La web cuesta ${priceLabel(w.price_usd)} (${w.period}): diseño con tu marca, versión móvil y escritorio, y publicada. Se solicita en Agentes → Contratar.`;
      case 'branding':
        return kai
          ? `El Manual de marca + branding completo cuesta ${priceLabel(b.price_usd)} (${b.period}): logo, colores, tipografías y una guía para usar tu marca en redes y web. Si después quieres presencia en internet, el siguiente paso natural es la web.`
          : `Branding + manual de marca cuesta ${priceLabel(b.price_usd)} (${b.period}): logo, colores, tipografías y guía de uso. Se solicita en Agentes → Contratar.`;
      case 'asistente':
        return kai
          ? `El plan Asistente virtual cuesta ${priceLabel(a.price_usd)} ${a.period}: activa a KAI en tu cuenta para editar tu página web y darte consejos cada mes. Es por mes calendario y vence el día 1; se solicita o renueva desde Agentes.`
          : `El Asistente virtual cuesta ${priceLabel(a.price_usd)} ${a.period}: activa a KAI en tu cuenta y vence el día 1 de cada mes. Se solicita en Agentes → Contratar.`;
      case 'mi_estado':
        return kai
          ? `${myHiresSummary()}${next}`
          : `Eso es una consulta personalizada y VEX solo responde preguntas comunes. Revisa Mis contrataciones o Contrataciones en tu cuenta; para atención personalizada, activa a KAI con el plan Asistente.`;
      case 'agentes':
        return kai
          ? `En /NEXO hay dos agentes. VEX es gratuito: responde al instante preguntas comunes, sin costo y siempre disponible. KAI es premium: inteligencia alta, se activa con el plan Asistente (${assistantPriceLabel()}) y vence el día 1 de cada mes. Puedes comparar sus barras de inteligencia, rapidez y costo en Agentes.`
          : `Hay dos agentes: VEX (gratis, respuestas inmediatas para preguntas comunes) y KAI (premium, plan Asistente ${assistantPriceLabel()}, vence el día 1 de cada mes). Compara sus barras en Agentes.`;
      case 'kai_quien':
        return kai
          ? `Soy KAI, el agente encargado de /NEXO. Trabajo solo bajo las directrices de R/DEV: oriento a los usuarios, armo solicitudes y acompaño los servicios contratados. En la comunidad también tengo perfil propio (@kai) donde publico avances y respondo comentarios.`
          : `KAI es el agente encargado de /NEXO y responde solo a las directrices de R/DEV. Es premium: se activa con el plan Asistente (${assistantPriceLabel()}). En la comunidad tiene perfil propio (@kai).`;
      case 'jefe':
        return kai
          ? `R/DEV es la dirección y el jefe del proyecto: KAI solo hace lo que R/DEV le indica y nadie más lo controla. Las cuentas y accesos quedan a nombre de R/DEV.`
          : `KAI responde únicamente a las directrices de R/DEV, que es la dirección del proyecto. Nadie más lo controla.`;
      case 'nexo':
        return kai
          ? `/NEXO es la plataforma de R/DEV: aquí tienes tu cuenta, el feed de la comunidad, los agentes VEX y KAI, el tablero de ideas, los trabajos reales y tus contrataciones con pago y entrega visibles. La web pública de R/DEV es la portada; /NEXO es todo el sistema.`
          : `/NEXO es la plataforma de R/DEV: cuenta, feed, agentes (VEX y KAI), ideas, trabajos y contrataciones con pago y entrega visibles. La web pública es la portada.`;
      case 'precios':
        return kai
          ? `Estos son los precios vigentes en dólares (USD): ${list}. El plan Asistente es el único mensual y vence el día 1 de cada mes. Si me cuentas qué necesita tu negocio, te digo por dónde empezar.`
          : `Precios en USD: ${list}. El Asistente es mensual y vence el día 1 de cada mes.`;
      case 'contratar':
        return kai
          ? `Contratar es simple: entra a Agentes, elige el servicio y pulsa “Contratar”. Se abre una ficha donde cuentas lo que necesitas y envías la solicitud; queda registrada en tu cuenta (Mis contrataciones) y R/DEV te escribe por Instagram (${ig}) para coordinar el pago y el arranque.`
          : `Para contratar: Agentes → Contratar → llena la ficha breve y envía la solicitud. Queda en Mis contrataciones y R/DEV te escribe por Instagram (${ig}).`;
      case 'cuenta':
        return kai
          ? `Tu cuenta de /NEXO se crea gratis con usuario y clave; el correo interno es tu usuario + @${CFG.EMAIL_DOMAIN}. En Mi perfil puedes cambiar tu nombre visible, tu bio y tu clave, o cerrar sesión. Si olvidaste tu clave, escribe a R/DEV por Instagram (${ig}) para recuperarla.`
          : `La cuenta se crea gratis con usuario y clave. En Mi perfil editas nombre, bio y clave. Si olvidas la clave, escribe a R/DEV por Instagram (${ig}).`;
      case 'feed':
        return kai
          ? `En el Feed publicas lo que está pasando en tu negocio y ves lo que comparten otros usuarios y KAI (@kai). Puedes dar me gusta, comentar las publicaciones, seguir a otros perfiles y usar el filtro “Siguiendo”.`
          : `En el Feed publicas, das me gusta, comentas y sigues a otros perfiles. También ves las publicaciones de KAI (@kai).`;
      case 'ideas':
        return kai
          ? `Registra tu idea en la sección Ideas con un título y una descripción corta. R/DEV la revisa y le cambia el estado (nueva, revisando, aprobada, en marcha, lista o archivada) y puede dejarte una nota.`
          : `En Ideas registras título y descripción; R/DEV la revisa y le cambia el estado (nueva, revisando, aprobada, en marcha, lista o archivada).`;
      case 'trabajos':
        return kai
          ? `En Trabajos ves proyectos reales desplegados por R/DEV. Los marcados como publicados también aparecen en la web pública de /NEXO.`
          : `En Trabajos ves proyectos reales de R/DEV; los publicados también salen en la web pública de /NEXO.`;
      case 'contacto':
        return kai
          ? `El canal directo con R/DEV es Instagram (${ig}). Por ahí se coordinan pagos, arranques y entregas. Dentro de /NEXO, este chat y tus contrataciones quedan registrados en tu cuenta.`
          : `El canal con R/DEV es Instagram (${ig}). Ahí se coordinan pagos, arranques y entregas.`;
      case 'seguridad':
        return kai
          ? `Tu cuenta es personal: cada usuario solo ve sus mensajes, sus contrataciones y sus ideas. R/DEV como administrador puede ver los chats para dar soporte. Tu clave se guarda cifrada y nunca se comparte. KAI solo actúa bajo las directrices de R/DEV.`
          : `Tu cuenta es personal: solo ves tus mensajes, contrataciones e ideas. La administración ve los chats para dar soporte. Tu clave se guarda cifrada.`;
      case 'servicios':
        return kai
          ? `Trabajamos tres servicios: ${list}. Si buscas presencia en internet, empieza por la web; si tu marca aún no está clara, por branding; y si quieres acompañamiento mensual con KAI, por el plan Asistente. ¿Cuál encaja con lo que necesitas?`
          : `Los servicios son: ${list}. La web y el branding son pagos únicos; el Asistente es el plan mensual que activa a KAI.`;
      default:
        return kai
          ? `Te leo. Puedo ayudarte con la web, el branding, el plan Asistente (KAI), tu cuenta, el feed, las ideas o tus contrataciones. Dime qué necesitas y lo aterrizamos; si es algo que solo R/DEV puede resolver, quedará registrado en este chat.`
          : `Soy VEX, el agente gratuito de /NEXO: solo respondo preguntas comunes sobre servicios, precios, pagos, entregas, ideas, feed y tu cuenta. Para algo personalizado necesitas a KAI (plan Asistente).`;
    }
  }

  /* Llama a la Edge Function kai-ai (Gemini/DeepSeek gratis o de pago según secretos de Supabase).
     Devuelve { ok, code, message }. Si la IA no está disponible, quien llama cae al motor de reglas. */
  async function callKaiAI(content, image) {
    try {
      const body = image ? { content, image } : { content };
      const { data, error } = await sb.functions.invoke('kai-ai', { body });
      if (error) {
        let info = null;
        try { if (error.context && typeof error.context.json === 'function') info = await error.context.json(); } catch (e) { info = null; }
        return { ok: false, code: (info && info.code) || 'unavailable', message: (info && info.message) || '' };
      }
      if (data && data.ok) return { ok: true };
      return { ok: false, code: (data && data.code) || 'unavailable', message: (data && data.message) || '' };
    } catch (e) {
      return { ok: false, code: 'unavailable', message: '' };
    }
  }

  async function sendKaiMessage(text, opts = {}) {
    const image = opts && opts.image ? String(opts.image) : '';
    const rawText = String(text || '').trim();
    const content = rawText ? (image ? ('[Imagen] ' + rawText) : rawText) : (image ? 'Imagen adjunta' : '');
    if (!content || state.kai.busy) return;
    if (content.length > 1000) { toast('El mensaje es demasiado largo (máx. 1000 caracteres).'); return; }
    const active = state.kai.agent === 'vex' ? 'vex' : 'kai';
    if (active === 'kai' && !kaiAccess().active) {
      toast('KAI no está activo en tu cuenta. Actívalo con el plan Asistente o habla con VEX.');
      return;
    }
    state.kai.busy = true;
    const ins = await sb.from('messages').insert({ user_id: state.me.id, sender: 'user', content, agent: active });
    if (ins.error) {
      state.kai.busy = false;
      if (active === 'kai' && image) state.kai.attachment = image;
      toast('No se pudo enviar: ' + ins.error.message);
      return;
    }
    // Muestra el mensaje enviado y el indicador de "escribiendo…" mientras responde el agente.
    await loadKaiChat();
    renderShell();

    let useRules = active === 'vex';
    if (active === 'kai') {
      const ai = await callKaiAI(content, image);
      if (ai.ok) {
        state.kai.aiReady = true;
        useRules = false;
      } else if (ai.code === 'kai_inactive') {
        useRules = false;
        toast('KAI no está activo en tu cuenta. Renueva el plan Asistente para continuar.');
      } else if (ai.code === 'rate_limit') {
        useRules = false;
        toast(ai.message || 'Vas muy rápido. Espera un momento antes de seguir.');
      } else {
        // IA no configurada, sin cupo o caída: KAI responde con el motor de reglas para no dejar el chat vacío.
        if (ai.code !== 'ai_not_configured') console.warn('[kai-ai]', ai.code, ai.message || '');
        useRules = true;
      }
    }

    if (useRules) {
      const replyText = agentReply(content, active);
      const rp = await sb.rpc('agent_say', { p_agent: active, p_content: replyText });
      if (rp.error) {
        const needsPay = /activo|activa|pago|plan/i.test(rp.error.message || '');
        toast(needsPay && active === 'kai' ? 'KAI no está activo en tu cuenta. Renueva el plan Asistente para continuar.' : 'El agente recibió tu mensaje, pero no pudo responder al instante.');
      }
    }
    state.kai.busy = false;
    await loadKaiChat();
    renderShell();
    const input = $('#form-kai textarea');
    if (input) { try { input.focus(); } catch (e) {} }
  }

  async function submitKaiMessage(form) {
    const ta = form.querySelector('textarea[name=content]');
    const content = String((ta && ta.value) || '').trim();
    const active = state.kai.agent === 'vex' ? 'vex' : 'kai';
    const image = active === 'kai' ? (state.kai.attachment || '') : '';
    if (!content && !image) { toast('Escribe un mensaje.'); if (ta) ta.focus(); return; }
    if (ta) ta.value = '';
    if (image) state.kai.attachment = null;
    await sendKaiMessage(content, { image });
  }

  async function submitAdminReply(form) {
    const userId = form.dataset.adminReply;
    const ta = form.querySelector('textarea[name=content]');
    const content = String((ta && ta.value) || '').trim();
    if (!content) { toast('Escribe la respuesta.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Enviando…'; }
    const { data, error } = await sb.from('messages').insert({ user_id: userId, sender: 'kai', content, by_admin: true, agent: 'kai' }).select('*').single();
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Enviar <span class="arr">→</span>'; }
      toast('No se pudo enviar: ' + error.message);
      return;
    }
    const u = state.users.find(x => x.id === userId) || null;
    state.admin.messages.push({ ...data, user: u });
    if (state.me && userId === state.me.id) state.kai.messages.push(data);
    toast('Respuesta enviada como KAI · R/DEV.');
    renderShell();
  }

  /* ---------- ideas actions ---------- */
  async function submitIdea(form) {
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const description = String(fd.get('description') || '').trim();
    if (title.length < 2) { toast('Escribe un título para tu idea.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const { error } = await sb.from('ideas').insert({ author_id: state.me.id, title, description });
    if (error) {
      if (btn) { btn.disabled = false; btn.innerHTML = 'Guardar idea <span class="arr">→</span>'; }
      toast('No se pudo guardar la idea: ' + error.message);
      return;
    }
    await loadIdeas();
    toast('Idea registrada. R/DEV la revisa y le cambia el estado.');
    renderShell();
  }

  async function deleteIdea(id, btn) {
    if (!id) return;
    if (!window.confirm('¿Eliminar esta idea? No se puede deshacer.')) return;
    btn.disabled = true;
    const { error } = await sb.from('ideas').delete().eq('id', id);
    if (error) { btn.disabled = false; toast('No se pudo eliminar: ' + error.message); return; }
    await loadIdeas();
    toast('Idea eliminada.');
    renderShell();
  }

  async function submitAdminIdea(form) {
    const id = form.dataset.adminIdea;
    const fd = new FormData(form);
    const status = String(fd.get('status') || 'nueva');
    const admin_note = String(fd.get('admin_note') || '').trim();
    if (!IDEA_STATUS[status]) { toast('Estado no válido.'); return; }
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    const { data, error } = await sb.from('ideas').update({ status, admin_note }).eq('id', id).select('*').single();
    if (error) { if (btn) { btn.disabled = false; btn.textContent = 'Guardar'; } toast('No se pudo guardar: ' + error.message); return; }
    const item = state.admin.ideas.find(x => x.id === id) || state.ideas.list.find(x => x.id === id);
    if (item) { item.status = data.status; item.admin_note = data.admin_note; item.updated_at = data.updated_at; }
    toast('Idea actualizada.');
    renderShell();
  }

  async function deleteAdminIdea(id, btn) {
    if (!id) return;
    if (!window.confirm('¿Eliminar esta idea definitivamente?')) return;
    btn.disabled = true;
    const { error } = await sb.from('ideas').delete().eq('id', id);
    if (error) { btn.disabled = false; toast('No se pudo eliminar: ' + error.message); return; }
    state.admin.ideas = state.admin.ideas.filter(x => x.id !== id);
    state.ideas.list = state.ideas.list.filter(x => x.id !== id);
    toast('Idea eliminada.');
    renderShell();
  }

  /* ---------- trabajos actions ---------- */
  async function uploadWorkImage(file) {
    if (!file || !file.size) return null;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Formato no permitido. Usa JPG, PNG o WEBP.');
    if (file.size > 2 * 1024 * 1024) throw new Error('La imagen supera los 2 MB.');
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const up = await sb.storage.from('works').upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type });
    if (up.error) throw new Error('No se pudo subir la imagen: ' + up.error.message);
    const pub = sb.storage.from('works').getPublicUrl(path);
    return pub && pub.data ? pub.data.publicUrl : '';
  }

  async function submitAdminWork(form) {
    const isNew = !form.dataset.adminWork;
    const id = form.dataset.adminWork || '';
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    if (title.length < 2) { toast('Escribe un título para el trabajo.'); return; }
    const category = String(fd.get('category') || 'Web').trim() || 'Web';
    const sort = Number(fd.get('sort')) || 0;
    const description = String(fd.get('description') || '').trim();
    let url = String(fd.get('url') || '').trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    if (url && !safeUrl(url)) { toast('El enlace del proyecto debe ser una URL http(s) válida.'); return; }
    let image_url = String(fd.get('image_url') || '').trim();
    const fileInput = form.querySelector('input[type=file][name=image]');
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;
    const published = fd.get('published') === 'on';
    const btn = form.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    try {
      if (file) {
        const uploaded = await uploadWorkImage(file);
        if (uploaded) image_url = uploaded;
      }
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = isNew ? 'Agregar trabajo' : 'Guardar'; }
      toast(err.message || 'No se pudo subir la imagen.');
      return;
    }
    const payload = { title, category, description, url, image_url, published, sort };
    const res = isNew
      ? await sb.from('works').insert(payload).select('*').single()
      : await sb.from('works').update(payload).eq('id', id).select('*').single();
    if (res.error) {
      if (btn) { btn.disabled = false; btn.textContent = isNew ? 'Agregar trabajo' : 'Guardar'; }
      toast('No se pudo guardar: ' + res.error.message);
      return;
    }
    if (isNew) state.admin.works.push(res.data);
    else {
      const i = state.admin.works.findIndex(x => x.id === id);
      if (i >= 0) state.admin.works[i] = res.data;
    }
    state.admin.works.sort((x, y) => (Number(x.sort) || 0) - (Number(y.sort) || 0) || String(y.created_at).localeCompare(String(x.created_at)));
    state.works = state.admin.works.slice();
    toast(isNew ? 'Trabajo agregado.' : 'Trabajo actualizado.');
    renderShell();
  }

  async function deleteAdminWork(id, btn) {
    if (!id) return;
    if (!window.confirm('¿Eliminar este trabajo? También se quitará de la web pública.')) return;
    btn.disabled = true;
    const { error } = await sb.from('works').delete().eq('id', id);
    if (error) { btn.disabled = false; toast('No se pudo eliminar: ' + error.message); return; }
    state.admin.works = state.admin.works.filter(w => w.id !== id);
    state.works = state.works.filter(w => w.id !== id);
    toast('Trabajo eliminado.');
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
    if (act === 'password-open') { e.preventDefault(); openPasswordModal(); return; }
    if (act === 'kai-quick') { e.preventDefault(); await sendKaiMessage(a.dataset.text || ''); return; }
    if (act === 'kai-image-clear') { e.preventDefault(); state.kai.attachment = null; syncChatAttach(); return; }
    if (act === 'agent-switch') {
      e.preventDefault();
      const ag = a.dataset.agent === 'vex' ? 'vex' : 'kai';
      state.kai.agent = ag;
      const target = '#/kai/' + ag;
      if (location.hash === target) { renderShell(); } else { location.hash = target; }
      return;
    }
    if (act === 'comments-toggle') { e.preventDefault(); await toggleComments(a.dataset.post); return; }
    if (act === 'comment-del') { e.preventDefault(); await deleteComment(a.dataset.comment, a.dataset.post, a); return; }
    if (act === 'admin-renew') { e.preventDefault(); await adminRenewHire(a); return; }
    if (act === 'idea-filter') {
      e.preventDefault();
      state.ideas.filter = a.dataset.filter || 'todas';
      const wrap = $('#ideaList');
      if (wrap) wrap.innerHTML = ideaListHTML();
      document.querySelectorAll('.seg [data-action="idea-filter"]').forEach(b => {
        const on = b.dataset.filter === state.ideas.filter;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      return;
    }
    if (act === 'idea-del') { e.preventDefault(); await deleteIdea(a.dataset.idea, a); return; }
    if (act === 'admin-chat-open') { e.preventDefault(); state.admin.chatUser = a.dataset.user || null; renderShell(); return; }
    if (act === 'admin-work-del') { e.preventDefault(); await deleteAdminWork(a.dataset.work, a); return; }
    if (act === 'admin-idea-del') { e.preventDefault(); await deleteAdminIdea(a.dataset.idea, a); return; }
  });

  document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    if (f.id === 'form-login') { e.preventDefault(); await submitLogin(f); }
    else if (f.id === 'form-signup') { e.preventDefault(); await submitSignup(f); }
    else if (f.classList.contains('js-composer')) { e.preventDefault(); await submitPost(f); }
    else if (f.classList.contains('comment-form')) { e.preventDefault(); await submitComment(f); }
    else if (f.id === 'form-profile') { e.preventDefault(); await submitProfile(f); }
    else if (f.id === 'form-hire') { e.preventDefault(); await submitHire(f); }
    else if (f.id === 'form-password') { e.preventDefault(); await submitPassword(f); }
    else if (f.id === 'form-kai') { e.preventDefault(); await submitKaiMessage(f); }
    else if (f.id === 'form-idea') { e.preventDefault(); await submitIdea(f); }
    else if (f.dataset.adminHire) { e.preventDefault(); await submitAdminHire(f); }
    else if (f.dataset.adminService) { e.preventDefault(); await submitAdminService(f); }
    else if (f.dataset.kaiSettings !== undefined) { e.preventDefault(); await submitKaiSettings(f); }
    else if (f.dataset.adminReply) { e.preventDefault(); await submitAdminReply(f); }
    else if (f.dataset.adminWork !== undefined) { e.preventDefault(); await submitAdminWork(f); }
    else if (f.dataset.adminIdea) { e.preventDefault(); await submitAdminIdea(f); }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || t.dataset.action !== 'kai-image') return;
    const file = t.files && t.files[0];
    t.value = '';
    if (!file) return;
    const data = await prepareKaiImage(file);
    if (!data) { toast('No se pudo preparar la imagen. Prueba con una más liviana (JPG o PNG).'); return; }
    state.kai.attachment = data;
    syncChatAttach();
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
    if (e.key === 'Enter' && !e.shiftKey && e.target instanceof HTMLTextAreaElement && e.target.closest('.chat-form')) {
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
