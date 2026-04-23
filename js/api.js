/**
 * ACHADINHOS PRO — api.js
 * Supabase integration + Mock data fallback
 *
 * CONFIGURAÇÃO:
 * 1. Crie seu projeto em https://supabase.com
 * 2. Substitua SUPABASE_URL e SUPABASE_KEY abaixo
 * 3. Execute o SQL em /docs/schema.sql no Supabase SQL Editor
 */

// ── Supabase Config ──────────────────────────────────────────
const SUPABASE_URL = 'https://sjykkfvttzuzbcvetdaw.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqeWtrZnZ0dHp1emJjdmV0ZGF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3ODk1NzQsImV4cCI6MjA5MjM2NTU3NH0.33wlKIVB8gTMirfUV64hOxcSx9tSfOkykxh8wWkFI3k';

// Detecta se o Supabase foi configurado
const SUPABASE_CONFIGURED = !SUPABASE_URL.includes('SEU_PROJETO');

// Cliente Supabase via CDN (carregado no HTML)
let supabaseClient = null;

function getSupabase() {
  if (!SUPABASE_CONFIGURED) return null;
  if (!supabaseClient && window.supabase) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
  return supabaseClient;
}

// ── Mock Data ────────────────────────────────────────────────
const MOCK_PRODUCTS = [
  {
    id: '1', name: 'iPhone 15 Pro Max 256GB', is_manual: false, is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=400&h=400&fit=crop',
    product_url: '#', price_current: 5999.90, price_old: 8499.90,
    discount_percentage: 29, description: 'O iPhone mais avançado já criado com chip A17 Pro',
    tag: 'oferta quente', is_expired: false, click_count: 342, created_at: new Date(Date.now() - 2*3600000).toISOString()
  },
  {
    id: '2', name: 'Samsung 65" QLED 4K Smart TV', is_manual: false, is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=400&h=400&fit=crop',
    product_url: '#', price_current: 3299.00, price_old: 5999.00,
    discount_percentage: 45, description: 'TV QLED com resolução 4K e HDR10+',
    tag: 'imperdível', is_expired: false, click_count: 218, created_at: new Date(Date.now() - 1*3600000).toISOString()
  },
  {
    id: '3', name: 'MacBook Air M3 13" 16GB', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&h=400&fit=crop',
    product_url: '#', price_current: 7999.00, price_old: 10999.00,
    discount_percentage: 27, description: 'Notebook ultra fino com chip Apple M3',
    tag: 'oferta quente', is_expired: false, click_count: 189, created_at: new Date(Date.now() - 3*3600000).toISOString()
  },
  {
    id: '4', name: 'AirPods Pro 2ª Geração', is_manual: true, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=400&h=400&fit=crop',
    product_url: '#', price_current: 1299.00, price_old: 1999.00,
    discount_percentage: 35, description: 'Cancelamento ativo de ruído com chip H2',
    tag: 'promoção relâmpago', is_expired: false, click_count: 98, created_at: new Date(Date.now() - 30*60000).toISOString()
  },
  {
    id: '5', name: 'PlayStation 5 + 2 Controles', is_manual: false, is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=400&h=400&fit=crop',
    product_url: '#', price_current: 3799.00, price_old: 4999.00,
    discount_percentage: 24, description: 'Console de nova geração com SSD ultra rápido',
    tag: 'oferta quente', is_expired: false, click_count: 411, created_at: new Date(Date.now() - 4*3600000).toISOString()
  },
  {
    id: '6', name: 'Kindle Paperwhite 16GB', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1592659762303-90081d34b277?w=400&h=400&fit=crop',
    product_url: '#', price_current: 399.00, price_old: 599.00,
    discount_percentage: 33, description: 'E-reader com tela de 6,8" sem reflexo e IPX8',
    tag: '', is_expired: false, click_count: 67, created_at: new Date(Date.now() - 5*3600000).toISOString()
  },
  {
    id: '7', name: 'Robô Aspirador Xiaomi S10+', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400&h=400&fit=crop',
    product_url: '#', price_current: 1199.00, price_old: 2199.00,
    discount_percentage: 45, description: 'Aspiração e lavagem com mapeamento LiDAR',
    tag: 'imperdível', is_expired: false, click_count: 152, created_at: new Date(Date.now() - 6*3600000).toISOString()
  },
  {
    id: '8', name: 'Monitor LG 27" UltraWide 2K', is_manual: true, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=400&h=400&fit=crop',
    product_url: '#', price_current: 1599.00, price_old: 2499.00,
    discount_percentage: 36, description: 'Monitor IPS 2K 144Hz com HDR10',
    tag: '', is_expired: false, click_count: 88, created_at: new Date(Date.now() - 8*3600000).toISOString()
  },
  {
    id: '9', name: 'Cafeteira Nespresso Vertuo Pop', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1504630083234-14187a9df0f5?w=400&h=400&fit=crop',
    product_url: '#', price_current: 449.00, price_old: 799.00,
    discount_percentage: 44, description: 'Cafeteira com tecnologia Centrifusion e 5 tamanhos',
    tag: '', is_expired: false, click_count: 44, created_at: new Date(Date.now() - 10*3600000).toISOString()
  },
  {
    id: '10', name: 'Galaxy Watch 6 Classic 47mm', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=400&h=400&fit=crop',
    product_url: '#', price_current: 1799.00, price_old: 2799.00,
    discount_percentage: 36, description: 'Smartwatch premium com bisel giratório e ECG',
    tag: '', is_expired: false, click_count: 73, created_at: new Date(Date.now() - 12*3600000).toISOString()
  },
  {
    id: '11', name: 'Headphone Sony WH-1000XM5', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop',
    product_url: '#', price_current: 1699.00, price_old: 2799.00,
    discount_percentage: 39, description: 'O melhor cancelamento de ruído do mercado',
    tag: 'oferta quente', is_expired: false, click_count: 201, created_at: new Date(Date.now() - 15*3600000).toISOString()
  },
  {
    id: '12', name: 'Dyson V15 Detect Absolute', is_manual: false, is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop',
    product_url: '#', price_current: 3499.00, price_old: 5499.00,
    discount_percentage: 36, description: 'Aspirador sem fio com laser detector de poeira',
    tag: 'imperdível', is_expired: false, click_count: 117, created_at: new Date(Date.now() - 18*3600000).toISOString()
  }
];

// ── API Functions ────────────────────────────────────────────

/**
 * Busca todos os produtos (Supabase ou mock)
 */
async function fetchProducts() {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('products')
      .select('*')
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }
  // Fallback mock
  return [...MOCK_PRODUCTS];
}

/**
 * Adiciona produto (admin)
 */
async function addProduct(product) {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('products')
      .insert([{ ...product, is_manual: true }])
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  // Mock fallback
  const newProduct = {
    ...product,
    id: Date.now().toString(),
    is_manual: true,
    click_count: 0,
    is_expired: false,
    created_at: new Date().toISOString()
  };
  MOCK_PRODUCTS.unshift(newProduct);
  return newProduct;
}

/**
 * Atualiza produto (admin)
 */
async function updateProduct(id, updates) {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from('products')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  // Mock fallback
  const idx = MOCK_PRODUCTS.findIndex(p => p.id === id);
  if (idx !== -1) {
    MOCK_PRODUCTS[idx] = { ...MOCK_PRODUCTS[idx], ...updates };
    return MOCK_PRODUCTS[idx];
  }
  throw new Error('Produto não encontrado');
}

/**
 * Deleta produto (admin)
 */
async function deleteProduct(id) {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from('products').delete().eq('id', id);
    if (error) throw error;
    return true;
  }
  // Mock fallback
  const idx = MOCK_PRODUCTS.findIndex(p => p.id === id);
  if (idx !== -1) { MOCK_PRODUCTS.splice(idx, 1); return true; }
  throw new Error('Produto não encontrado');
}

/**
 * Incrementa contador de cliques
 */
async function incrementClick(id) {
  const sb = getSupabase();
  if (sb) {
    await sb.rpc('increment_click', { product_id: id });
    return;
  }
  const p = MOCK_PRODUCTS.find(p => p.id === id);
  if (p) p.click_count = (p.click_count || 0) + 1;
}

/**
 * Login admin
 */
async function loginAdmin(email, password) {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }
  // Mock: aceita qualquer credencial para demonstração
  if (email && password.length >= 4) {
    return { user: { email, id: 'mock-admin' } };
  }
  throw new Error('Credenciais inválidas');
}

/**
 * Logout admin
 */
async function logoutAdmin() {
  const sb = getSupabase();
  if (sb) {
    await sb.auth.signOut();
    return;
  }
  return;
}

/**
 * Verifica sessão atual
 */
async function getSession() {
  const sb = getSupabase();
  if (sb) {
    const { data } = await sb.auth.getSession();
    return data.session;
  }
  return sessionStorage.getItem('admin_logged') ? { user: { email: 'admin@demo.com' } } : null;
}

// Exporta para uso global
window.AchadinhosAPI = {
  fetchProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  incrementClick,
  loginAdmin,
  logoutAdmin,
  getSession,
  SUPABASE_CONFIGURED,
  getMockProducts: () => MOCK_PRODUCTS
};
