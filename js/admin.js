/**
 * ACHADINHOS PRO — admin.js
 * Admin panel logic: auth, CRUD, table management
 */

// ── State ─────────────────────────────────────────────────────
const adminState = {
  products: [],
  editingId: null,
  deleteTargetId: null,
  darkMode: localStorage.getItem('achadinhos_dark') !== 'light',
  user: null,
  searchQuery: '',
};

const $ = id => document.getElementById(id);

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  applyTheme();
  await checkAuth();

  // Check if Supabase is configured
  if (!window.AchadinhosAPI.SUPABASE_CONFIGURED) {
    showAdminToast('⚠️ Modo demo ativo — configure o Supabase para persistência real', 'info', 6000);
  }
});

// ── Auth ──────────────────────────────────────────────────────
async function checkAuth() {
  try {
    const session = await window.AchadinhosAPI.getSession();
    if (session) {
      showAdmin(session.user);
    }
  } catch (e) {}
}

async function handleLogin(e) {
  e.preventDefault();
  const email    = $('login-email').value.trim();
  const password = $('login-password').value;
  const btn      = $('login-btn');
  const errEl    = $('login-error');

  errEl.classList.remove('show');
  btn.disabled = true;
  btn.textContent = 'Entrando...';

  try {
    const data = await window.AchadinhosAPI.loginAdmin(email, password);
    sessionStorage.setItem('admin_logged', '1');
    showAdmin(data.user);
  } catch (err) {
    errEl.textContent = err.message || 'Email ou senha incorretos';
    errEl.classList.add('show');
    btn.disabled = false;
    btn.textContent = 'Entrar no Painel';
  }
}

function showAdmin(user) {
  adminState.user = user;
  $('login-screen').style.display = 'none';
  $('admin-app').classList.add('show');
  const emailEl = $('user-email');
  if (emailEl) emailEl.textContent = user.email;
  const initEl = $('user-initial');
  if (initEl) initEl.textContent = (user.email || 'A')[0].toUpperCase();
  loadAdminProducts();
  navigateTo('dashboard');
}

async function handleLogout() {
  await window.AchadinhosAPI.logoutAdmin();
  sessionStorage.removeItem('admin_logged');
  location.reload();
}

// ── Navigation ────────────────────────────────────────────────
function navigateTo(page) {
  document.querySelectorAll('.admin-page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pageEl = $(`page-${page}`);
  const navEl  = $(`nav-${page}`);
  if (pageEl) pageEl.classList.add('active');
  if (navEl)  navEl.classList.add('active');
  const titleEl = $('topbar-title');
  const titles  = { dashboard: '📊 Dashboard', products: '📋 Produtos', add: '➕ Adicionar Produto', settings: '⚙️ Configurações' };
  if (titleEl) titleEl.textContent = titles[page] || page;
  closeSidebar();
  if (page === 'dashboard') updateDashboard();
}

function toggleSidebar() {
  $('sidebar').classList.toggle('open');
}
function closeSidebar() {
  $('sidebar').classList.remove('open');
}

// ── Products ──────────────────────────────────────────────────
async function loadAdminProducts() {
  try {
    adminState.products = await window.AchadinhosAPI.fetchProducts();
    renderProductsTable();
    updateDashboard();
  } catch (err) {
    showAdminToast('❌ Erro ao carregar produtos', 'error');
  }
}

function renderProductsTable(list = null) {
  const tbody = $('products-tbody');
  if (!tbody) return;
  const products = list || filterTableProducts();

  if (products.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="8" style="text-align:center;padding:40px;color:var(--c-text-muted)">
        Nenhum produto encontrado
      </td></tr>
    `;
    return;
  }

  tbody.innerHTML = products.map(p => `
    <tr>
      <td><img class="tbl-img" src="${p.image_url || ''}"
               onerror="this.src='https://via.placeholder.com/44?text=?'"
               alt="${esc(p.name)}"></td>
      <td class="tbl-name" title="${esc(p.name)}">${esc(p.name)}</td>
      <td class="tbl-price">R$ ${fmt(p.price_current)}</td>
      <td class="tbl-discount">${p.discount_percentage || calcDisc(p.price_current, p.price_old)}%</td>
      <td><span class="tbl-badge ${p.is_manual ? 'manual' : 'auto'}">${p.is_manual ? '✍️ Manual' : '🤖 Auto'}</span></td>
      <td>
        <span style="width:10px;height:10px;border-radius:50%;background:${p.is_featured ? 'var(--c-accent)' : 'var(--c-border)'};display:inline-block;margin-right:6px"></span>
        ${p.is_featured ? 'Sim' : 'Não'}
      </td>
      <td style="color:${p.is_expired ? 'var(--c-red)' : 'var(--c-green)'}">
        ${p.is_expired ? '⏰ Expirado' : '✅ Ativo'}
      </td>
      <td>
        <div class="tbl-actions">
          <button class="tbl-btn edit"    onclick="editProduct('${p.id}')">✏️ Editar</button>
          <button class="tbl-btn feature" onclick="toggleFeatured('${p.id}')">${p.is_featured ? '⬇️' : '⭐'}</button>
          <button class="tbl-btn"         onclick="toggleExpired('${p.id}')">${p.is_expired ? '♻️' : '⏰'}</button>
          <button class="tbl-btn delete"  onclick="confirmDelete('${p.id}')">🗑️</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function filterTableProducts() {
  let list = [...adminState.products];
  const q = adminState.searchQuery.toLowerCase().trim();
  if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || (p.description||'').toLowerCase().includes(q));
  return list;
}

// ── Add / Edit Product ────────────────────────────────────────
function resetProductForm() {
  adminState.editingId = null;
  $('form-title').textContent = '➕ Novo Produto';
  $('product-form').reset();
  $('img-preview-img').style.display = 'none';
  $('img-preview-placeholder').style.display = '';
  $('submit-btn').textContent = '➕ Adicionar Produto';
  updateDiscountPreview();
}

function editProduct(id) {
  const p = adminState.products.find(p => p.id === id);
  if (!p) return;
  adminState.editingId = id;

  $('form-title').textContent = '✏️ Editar Produto';
  $('prod-name').value         = p.name        || '';
  $('prod-url').value          = p.product_url || '';
  $('prod-img').value          = p.image_url   || '';
  $('prod-price').value        = p.price_current || '';
  $('prod-price-old').value    = p.price_old    || '';
  $('prod-desc').value         = p.description  || '';
  $('prod-tag').value          = p.tag          || '';
  $('prod-featured').checked   = !!p.is_featured;
  $('prod-expired').checked    = !!p.is_expired;
  $('submit-btn').textContent  = '💾 Salvar Alterações';

  updateDiscountPreview();
  updateImgPreview();
  navigateTo('add');
}

async function handleProductSubmit(e) {
  e.preventDefault();
  const btn = $('submit-btn');
  btn.disabled = true;
  btn.textContent = adminState.editingId ? '💾 Salvando...' : '⏳ Adicionando...';

  const priceC = parseFloat($('prod-price').value);
  const priceO = parseFloat($('prod-price-old').value) || null;

  const payload = {
    name:                $('prod-name').value.trim(),
    product_url:         $('prod-url').value.trim(),
    image_url:           $('prod-img').value.trim(),
    price_current:       priceC,
    price_old:           priceO,
    discount_percentage: priceO ? Math.round((1 - priceC/priceO)*100) : 0,
    description:         $('prod-desc').value.trim() || null,
    tag:                 $('prod-tag').value.trim()  || null,
    is_featured:         $('prod-featured').checked,
    is_expired:          $('prod-expired').checked,
  };

  try {
    if (adminState.editingId) {
      await window.AchadinhosAPI.updateProduct(adminState.editingId, payload);
      showAdminToast('✅ Produto atualizado com sucesso!');
    } else {
      await window.AchadinhosAPI.addProduct(payload);
      showAdminToast('✅ Produto adicionado com sucesso!');
    }
    await loadAdminProducts();
    resetProductForm();
    navigateTo('products');
  } catch (err) {
    showAdminToast(`❌ ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = adminState.editingId ? '💾 Salvar Alterações' : '➕ Adicionar Produto';
  }
}

async function toggleFeatured(id) {
  const p = adminState.products.find(p => p.id === id);
  if (!p) return;
  try {
    await window.AchadinhosAPI.updateProduct(id, { is_featured: !p.is_featured });
    showAdminToast(p.is_featured ? '⬇️ Removido do destaque' : '⭐ Marcado como destaque');
    await loadAdminProducts();
  } catch (err) {
    showAdminToast(`❌ ${err.message}`, 'error');
  }
}

async function toggleExpired(id) {
  const p = adminState.products.find(p => p.id === id);
  if (!p) return;
  try {
    await window.AchadinhosAPI.updateProduct(id, { is_expired: !p.is_expired });
    showAdminToast(p.is_expired ? '♻️ Oferta reativada' : '⏰ Marcado como expirado');
    await loadAdminProducts();
  } catch (err) {
    showAdminToast(`❌ ${err.message}`, 'error');
  }
}

// ── Delete ────────────────────────────────────────────────────
function confirmDelete(id) {
  adminState.deleteTargetId = id;
  $('confirm-modal').classList.add('open');
}

function closeConfirmModal() {
  adminState.deleteTargetId = null;
  $('confirm-modal').classList.remove('open');
}

async function executeDelete() {
  if (!adminState.deleteTargetId) return;
  const btn = $('confirm-delete-btn');
  btn.disabled = true;
  btn.textContent = 'Excluindo...';
  try {
    await window.AchadinhosAPI.deleteProduct(adminState.deleteTargetId);
    showAdminToast('🗑️ Produto excluído');
    await loadAdminProducts();
  } catch (err) {
    showAdminToast(`❌ ${err.message}`, 'error');
  } finally {
    closeConfirmModal();
    btn.disabled = false;
    btn.textContent = 'Excluir';
  }
}

// ── Dashboard ─────────────────────────────────────────────────
function updateDashboard() {
  const all      = adminState.products;
  const active   = all.filter(p => !p.is_expired);
  const manual   = all.filter(p => p.is_manual);
  const featured = all.filter(p => p.is_featured);
  const totalClicks = all.reduce((s, p) => s + (p.click_count || 0), 0);

  const set = (id, val) => { const el = $(id); if (el) el.textContent = val; };
  set('dash-total',    all.length);
  set('dash-active',   active.length);
  set('dash-manual',   manual.length);
  set('dash-clicks',   totalClicks.toLocaleString('pt-BR'));

  // Recent products
  const recentEl = $('recent-products');
  if (recentEl) {
    const recent = [...all].sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
    recentEl.innerHTML = recent.map(p => `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--c-border)">
        <img src="${p.image_url||''}" style="width:40px;height:40px;object-fit:cover;border-radius:8px;background:var(--c-surface2)"
             onerror="this.src='https://via.placeholder.com/40?text=?'">
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</div>
          <div style="font-size:.75rem;color:var(--c-text-muted)">${p.is_manual ? '✍️ Manual' : '🤖 Auto'} · R$ ${fmt(p.price_current)}</div>
        </div>
        <span style="font-size:.72rem;color:var(--c-text-muted)">${getAgo(p.created_at)}</span>
      </div>
    `).join('');
  }

  // Top clicked
  const topEl = $('top-clicked');
  if (topEl) {
    const top = [...all].sort((a,b) => (b.click_count||0) - (a.click_count||0)).slice(0, 5);
    topEl.innerHTML = top.map((p, i) => `
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--c-border)">
        <span style="font-family:var(--font-display);font-size:1.1rem;font-weight:800;color:${i===0?'var(--c-accent)':'var(--c-text-muted)'};width:20px;text-align:center">${i+1}</span>
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</div>
          <div style="font-size:.75rem;color:var(--c-primary)">👆 ${(p.click_count||0).toLocaleString('pt-BR')} cliques</div>
        </div>
      </div>
    `).join('');
  }

  // Nav badge
  const navBadge = document.querySelector('#nav-products .nav-badge');
  if (navBadge) navBadge.textContent = all.length;
}

// ── Discount Preview ──────────────────────────────────────────
function updateDiscountPreview() {
  const curr = parseFloat($('prod-price')?.value) || 0;
  const old  = parseFloat($('prod-price-old')?.value) || 0;
  const el   = $('discount-preview');
  if (!el) return;
  if (old > curr && curr > 0) {
    const pct = Math.round((1 - curr/old) * 100);
    el.textContent = `🏷️ Desconto calculado: ${pct}%`;
    el.style.color = 'var(--c-green)';
  } else {
    el.textContent = old && curr && old <= curr ? '⚠️ Preço atual maior que o antigo' : '';
    el.style.color = 'var(--c-red)';
  }
}

function updateImgPreview() {
  const url = $('prod-img')?.value.trim();
  const img = $('img-preview-img');
  const placeholder = $('img-preview-placeholder');
  if (url && img) {
    img.src = url;
    img.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
    img.onerror = () => {
      img.style.display = 'none';
      if (placeholder) placeholder.style.display = '';
    };
  } else {
    if (img) img.style.display = 'none';
    if (placeholder) placeholder.style.display = '';
  }
}

// ── Toast ─────────────────────────────────────────────────────
let toastTimer = null;
function showAdminToast(msg, type = 'success', duration = 3000) {
  const el = $('admin-toast');
  if (!el) return;
  el.textContent = msg;
  el.className = `admin-toast show${type === 'error' ? ' error' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// ── Theme ─────────────────────────────────────────────────────
function applyTheme() {
  document.documentElement.setAttribute('data-theme', adminState.darkMode ? 'dark' : 'light');
  const btn = $('theme-toggle');
  if (btn) btn.textContent = adminState.darkMode ? '☀️' : '🌙';
}
function toggleTheme() {
  adminState.darkMode = !adminState.darkMode;
  localStorage.setItem('achadinhos_dark', adminState.darkMode ? 'dark' : 'light');
  applyTheme();
}

// ── Table search ─────────────────────────────────────────────
function handleTableSearch(e) {
  adminState.searchQuery = e.target.value;
  renderProductsTable();
}

// ── Helpers ───────────────────────────────────────────────────
function fmt(n) {
  return Number(n||0).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
}
function esc(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function calcDisc(c, o) {
  return (!o || o <= c) ? 0 : Math.round((1 - c/o)*100);
}
function getAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff/60000);
  if (m < 1)  return 'agora';
  if (m < 60) return `${m}min`;
  const h = Math.floor(m/60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h/24)}d`;
}

// Export to global
window.navigateTo    = navigateTo;
window.handleLogin   = handleLogin;
window.handleLogout  = handleLogout;
window.handleProductSubmit = handleProductSubmit;
window.resetProductForm    = resetProductForm;
window.editProduct   = editProduct;
window.confirmDelete = confirmDelete;
window.closeConfirmModal   = closeConfirmModal;
window.executeDelete = executeDelete;
window.toggleFeatured = toggleFeatured;
window.toggleExpired  = toggleExpired;
window.toggleTheme    = toggleTheme;
window.toggleSidebar  = toggleSidebar;
window.updateDiscountPreview = updateDiscountPreview;
window.updateImgPreview      = updateImgPreview;
window.handleTableSearch     = handleTableSearch;
