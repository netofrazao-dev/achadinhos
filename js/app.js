/**
 * ACHADINHOS PRO — app.js
 * Main application logic
 */

// ── State ────────────────────────────────────────────────────
const state = {
  allProducts: [],
  filtered: [],
  favorites: JSON.parse(localStorage.getItem('achadinhos_favs') || '[]'),
  darkMode: localStorage.getItem('achadinhos_dark') !== 'light',
  activeCategory: 'all',
  activeSort: 'featured',
  searchQuery: '',
  shareTarget: null,
  favPanelOpen: false,
  refreshInterval: null,
};

// ── DOM References ───────────────────────────────────────────
const $ = id => document.getElementById(id);
const grid        = $('products-grid');
const searchInput = $('search-input');
const sortSelect  = $('sort-select');
const resultsCount = $('results-count');
const notifContainer = $('notifications');
const favPanel    = $('fav-panel');
const favList     = $('fav-list');
const overlay     = $('overlay');
const shareModal  = $('share-modal');
const favCountBadge = $('fav-count');
const backTop     = $('back-top');

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  applyTheme();
  renderSkeletons(8);
  await loadProducts();
  bindEvents();
  startAutoRefresh();
  updateFavBadge();
  animateHeroStats();
});

// ── Theme ─────────────────────────────────────────────────────
function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
  const btn = $('theme-toggle');
  if (btn) btn.querySelector('.icon').textContent = state.darkMode ? '☀️' : '🌙';
}

function toggleTheme() {
  state.darkMode = !state.darkMode;
  localStorage.setItem('achadinhos_dark', state.darkMode ? 'dark' : 'light');
  applyTheme();
  showToast(state.darkMode ? '🌙 Modo escuro ativado' : '☀️ Modo claro ativado', 'info');
}

// ── Load & Refresh ────────────────────────────────────────────
async function loadProducts(silent = false) {
  try {
    const products = await window.AchadinhosAPI.fetchProducts();
    const prevCount = state.allProducts.length;
    state.allProducts = products;
    applyFilters();
    if (!silent && prevCount > 0 && products.length > prevCount) {
      const diff = products.length - prevCount;
      showToast(`🎉 ${diff} nova${diff > 1 ? 's' : ''} oferta${diff > 1 ? 's' : ''} adicionada${diff > 1 ? 's' : ''}!`, 'success');
    }
    updateStats();
  } catch (err) {
    console.error('Erro ao carregar produtos:', err);
    showToast('❌ Erro ao carregar ofertas', 'error');
    grid.innerHTML = '';
  }
}

function startAutoRefresh() {
  state.refreshInterval = setInterval(() => loadProducts(true), 5 * 60 * 1000);
}

function updateStats() {
  const total  = $('stat-total');
  const active = $('stat-active');
  if (total)  total.textContent  = state.allProducts.length;
  if (active) active.textContent = state.allProducts.filter(p => !p.is_expired).length;
}

// ── Filters & Search ──────────────────────────────────────────
function applyFilters() {
  let list = [...state.allProducts];

  // Category filter
  if (state.activeCategory !== 'all') {
    if (state.activeCategory === 'featured') list = list.filter(p => p.is_featured);
    else if (state.activeCategory === 'manual') list = list.filter(p => p.is_manual);
    else if (state.activeCategory === 'hot') {
      list = list.filter(p => p.tag && (p.tag.includes('quente') || p.tag.includes('imperdível')));
    } else if (state.activeCategory === 'expired') list = list.filter(p => p.is_expired);
  }

  // Search
  if (state.searchQuery.trim()) {
    const q = state.searchQuery.toLowerCase().trim();
    list = list.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q) ||
      (p.tag || '').toLowerCase().includes(q)
    );
  }

  // Sort
  switch (state.activeSort) {
    case 'featured':
      list.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0) || new Date(b.created_at) - new Date(a.created_at));
      break;
    case 'discount':
      list.sort((a, b) => (b.discount_percentage || 0) - (a.discount_percentage || 0));
      break;
    case 'price_asc':
      list.sort((a, b) => a.price_current - b.price_current);
      break;
    case 'price_desc':
      list.sort((a, b) => b.price_current - a.price_current);
      break;
    case 'newest':
      list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      break;
    case 'popular':
      list.sort((a, b) => (b.click_count || 0) - (a.click_count || 0));
      break;
  }

  state.filtered = list;
  renderProducts();
  updateResultsCount();
}

function updateResultsCount() {
  if (resultsCount) {
    resultsCount.innerHTML = `<strong>${state.filtered.length}</strong> oferta${state.filtered.length !== 1 ? 's' : ''}`;
  }
}

// ── Render Products ───────────────────────────────────────────
function renderProducts() {
  if (!grid) return;
  grid.innerHTML = '';

  if (state.filtered.length === 0) {
    const empty = document.createElement('div');
    empty.id = 'empty-state';
    empty.style.cssText = 'grid-column:1/-1;text-align:center;padding:80px 20px';
    empty.innerHTML = `
      <div style="font-size:4rem;margin-bottom:16px">🔍</div>
      <h3 style="font-family:var(--font-display);font-size:1.4rem;font-weight:800;margin-bottom:8px">Nenhuma oferta encontrada</h3>
      <p style="color:var(--c-text-muted);font-size:.9rem">Tente ajustar seus filtros ou buscar por outro termo</p>
    `;
    grid.appendChild(empty);
    return;
  }

  state.filtered.forEach((product, idx) => {
    const card = createCard(product, idx);
    grid.appendChild(card);
  });
}

function createCard(p, idx) {
  const isFav = state.favorites.includes(p.id);
  const discount = p.discount_percentage || calcDiscount(p.price_current, p.price_old);
  const saving = p.price_old ? (p.price_old - p.price_current) : 0;
  const isHot = discount >= 30 || (p.tag && (p.tag.includes('quente') || p.tag.includes('imperdível')));
  const timeAgo = getTimeAgo(p.created_at);

  const card = document.createElement('div');
  card.className = `product-card${p.is_featured ? ' featured' : ''}${p.is_expired ? ' expired' : ''}`;
  card.style.animationDelay = `${idx * 0.04}s`;
  card.dataset.id = p.id;

  card.innerHTML = `
    <div class="card-img-wrap">
      <img
        src="${p.image_url || 'https://via.placeholder.com/400x400/1a1a22/666?text=Produto'}"
        alt="${escHtml(p.name)}"
        loading="lazy"
        onerror="this.src='https://via.placeholder.com/400x400/1a1a22/666?text=Sem+Imagem'"
      />
      <div class="card-badges">
        ${discount ? `<span class="badge badge-discount">-${discount}%</span>` : ''}
        ${isHot && !p.is_expired ? '<span class="badge badge-hot">🔥 Quente</span>' : ''}
        ${p.is_featured ? '<span class="badge badge-featured">⭐ Destaque</span>' : ''}
        ${p.is_manual ? '<span class="badge badge-manual">✍️ Manual</span>' : ''}
        ${p.is_expired ? '<span class="badge badge-expired">⏰ Expirado</span>' : ''}
      </div>
      <button class="card-fav${isFav ? ' active' : ''}" data-id="${p.id}" aria-label="Favoritar">
        ${isFav ? '❤️' : '🤍'}
      </button>
    </div>
    <div class="card-body">
      ${p.tag ? `<div class="card-tag">${escHtml(p.tag)}</div>` : ''}
      <div class="card-name">${escHtml(p.name)}</div>
      ${p.description ? `<div class="card-desc">${escHtml(p.description)}</div>` : ''}
      <div class="card-prices">
        <span class="price-current">R$ ${fmtPrice(p.price_current)}</span>
        ${p.price_old ? `<span class="price-old">R$ ${fmtPrice(p.price_old)}</span>` : ''}
        ${saving > 0 ? `<span class="price-saving">economia R$ ${fmtPrice(saving)}</span>` : ''}
      </div>
      <div class="card-stats">
        <span class="card-stat-item">🕐 ${timeAgo}</span>
        <span class="card-stat-item">👆 ${(p.click_count || 0).toLocaleString('pt-BR')} cliques</span>
        <button class="card-share-btn" data-id="${p.id}" style="color:var(--c-text-muted);font-size:.8rem;background:none;border:none;cursor:pointer;display:flex;align-items:center;gap:3px" title="Compartilhar">↗️</button>
      </div>
    </div>
    <div class="card-footer">
      <a href="${p.product_url || '#'}" target="_blank" rel="noopener"
         class="btn-offer" data-id="${p.id}"
         ${p.is_expired ? 'style="pointer-events:none"' : ''}
         onclick="handleOfferClick(event,'${p.id}')">
        ${p.is_expired ? '⏰ Oferta Expirada' : '🛒 Ver Oferta'}
      </a>
    </div>
  `;

  // Fav button
  card.querySelector('.card-fav').addEventListener('click', e => {
    e.stopPropagation();
    toggleFavorite(p.id, card);
  });

  // Share button
  card.querySelector('.card-share-btn').addEventListener('click', e => {
    e.stopPropagation();
    openShare(p);
  });

  return card;
}

function renderSkeletons(n) {
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < n; i++) {
    grid.innerHTML += `
      <div class="skeleton">
        <div class="skeleton-img"></div>
        <div class="skeleton-body">
          <div class="skeleton-line w-40"></div>
          <div class="skeleton-line w-80"></div>
          <div class="skeleton-line w-60"></div>
          <div class="skeleton-line tall"></div>
        </div>
        <div class="skeleton-btn"></div>
      </div>
    `;
  }
}

// ── Offer Click ───────────────────────────────────────────────
window.handleOfferClick = function(e, id) {
  if (!id) return;
  window.AchadinhosAPI.incrementClick(id).catch(() => {});
  // Update click count in state
  const p = state.allProducts.find(p => p.id === id);
  if (p) p.click_count = (p.click_count || 0) + 1;
};

// ── Favorites ─────────────────────────────────────────────────
function toggleFavorite(id, card) {
  const idx = state.favorites.indexOf(id);
  if (idx === -1) {
    state.favorites.push(id);
    showToast('❤️ Adicionado aos favoritos', 'success');
  } else {
    state.favorites.splice(idx, 1);
    showToast('💔 Removido dos favoritos', 'info');
  }
  localStorage.setItem('achadinhos_favs', JSON.stringify(state.favorites));
  updateFavBadge();
  renderFavPanel();

  // Update card button
  const btn = card.querySelector('.card-fav');
  if (btn) {
    const isNowFav = state.favorites.includes(id);
    btn.className = `card-fav${isNowFav ? ' active' : ''}`;
    btn.textContent = isNowFav ? '❤️' : '🤍';
    btn.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 250, easing: 'ease-out' });
  }
}

function updateFavBadge() {
  const n = state.favorites.length;
  if (favCountBadge) {
    favCountBadge.textContent = n > 9 ? '9+' : n;
    favCountBadge.classList.toggle('show', n > 0);
  }
}

function renderFavPanel() {
  if (!favList) return;
  const favProducts = state.allProducts.filter(p => state.favorites.includes(p.id));

  if (favProducts.length === 0) {
    favList.innerHTML = `
      <div class="fav-empty">
        <p>💔</p>
        <p>Nenhum favorito ainda</p>
        <p style="font-size:.78rem;margin-top:4px">Clique no ❤️ para salvar ofertas</p>
      </div>
    `;
    return;
  }

  favList.innerHTML = favProducts.map(p => `
    <div class="fav-item">
      <img src="${p.image_url}" alt="${escHtml(p.name)}"
           onerror="this.src='https://via.placeholder.com/52x52/222/666?text=?'">
      <div class="fav-item-info">
        <div class="fav-item-name" title="${escHtml(p.name)}">${escHtml(p.name)}</div>
        <div class="fav-item-price">R$ ${fmtPrice(p.price_current)}</div>
      </div>
      <button class="fav-item-remove" onclick="removeFavFromPanel('${p.id}')" title="Remover">✕</button>
    </div>
  `).join('');
}

window.removeFavFromPanel = function(id) {
  const idx = state.favorites.indexOf(id);
  if (idx !== -1) state.favorites.splice(idx, 1);
  localStorage.setItem('achadinhos_favs', JSON.stringify(state.favorites));
  updateFavBadge();
  renderFavPanel();
  // Re-render cards to update fav button
  renderProducts();
  showToast('💔 Removido dos favoritos', 'info');
};

function openFavPanel() {
  state.favPanelOpen = true;
  favPanel.classList.add('open');
  overlay.classList.add('show');
  renderFavPanel();
}

function closeFavPanel() {
  state.favPanelOpen = false;
  favPanel.classList.remove('open');
  overlay.classList.remove('show');
}

// ── Share ─────────────────────────────────────────────────────
function openShare(product) {
  state.shareTarget = product;
  if (shareModal) shareModal.classList.add('open');
}

window.shareProduct = function(platform) {
  const p = state.shareTarget;
  if (!p) return;

  const url  = p.product_url !== '#' ? p.product_url : window.location.href;
  const text = `🔥 Achei essa oferta incrível!\n${p.name}\nDe R$ ${fmtPrice(p.price_old)} por R$ ${fmtPrice(p.price_current)} (-${p.discount_percentage}%)\n${url}`;

  switch (platform) {
    case 'whatsapp':
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
      break;
    case 'telegram':
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, '_blank');
      break;
    case 'twitter':
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
      break;
    case 'copy':
      navigator.clipboard.writeText(text).then(() => showToast('📋 Link copiado!', 'success'));
      break;
  }
  if (shareModal) shareModal.classList.remove('open');
};

window.closeShare = function() {
  if (shareModal) shareModal.classList.remove('open');
};

// ── Toast Notifications ───────────────────────────────────────
function showToast(message, type = 'success', duration = 3500) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || '📢'}</span><span>${message}</span>`;
  notifContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ── Events ────────────────────────────────────────────────────
function bindEvents() {
  // Search
  if (searchInput) {
    let debounce;
    searchInput.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        state.searchQuery = searchInput.value;
        applyFilters();
      }, 280);
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') { searchInput.value = ''; state.searchQuery = ''; applyFilters(); }
    });
  }

  // Sort select
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      state.activeSort = sortSelect.value;
      applyFilters();
    });
  }

  // Category pills
  document.querySelectorAll('.cat-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      state.activeCategory = pill.dataset.cat || 'all';
      applyFilters();
    });
  });

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeSort = btn.dataset.sort || 'featured';
      if (sortSelect) sortSelect.value = state.activeSort;
      applyFilters();
    });
  });

  // Theme toggle
  const themeBtn = $('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // Fav panel
  const favBtn = $('fav-btn');
  if (favBtn) favBtn.addEventListener('click', () => state.favPanelOpen ? closeFavPanel() : openFavPanel());
  const favClose = $('fav-close');
  if (favClose) favClose.addEventListener('click', closeFavPanel);
  if (overlay) overlay.addEventListener('click', closeFavPanel);

  // Back to top
  window.addEventListener('scroll', () => {
    if (backTop) backTop.classList.toggle('show', window.scrollY > 600);
  }, { passive: true });
  if (backTop) backTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // Keyboard: ESC closes modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeShare();
      closeFavPanel();
    }
  });
}

// ── Hero Stats Animation ──────────────────────────────────────
function animateHeroStats() {
  document.querySelectorAll('.hero-stat strong[data-count]').forEach(el => {
    const target = parseFloat(el.dataset.count);
    const isFloat = el.dataset.float === 'true';
    let current = 0;
    const step = target / 60;
    const timer = setInterval(() => {
      current = Math.min(current + step, target);
      el.textContent = isFloat
        ? current.toFixed(1)
        : Math.floor(current).toLocaleString('pt-BR');
      if (current >= target) clearInterval(timer);
    }, 20);
  });
}

// ── Helpers ───────────────────────────────────────────────────
function fmtPrice(n) {
  if (n == null) return '0,00';
  return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcDiscount(current, old) {
  if (!old || old <= current) return 0;
  return Math.round((1 - current / old) * 100);
}

function getTimeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'agora';
  if (mins < 60)  return `${mins}min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
