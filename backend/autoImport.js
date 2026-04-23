/**
 * ACHADINHOS PRO - autoImport.js
 * Importacao automatica de promocoes via API publica do Mercado Livre
 *
 * Uso:
 *   node autoImport.js                  -> executa uma vez
 *   node autoImport.js --dry-run        -> simula sem salvar no Supabase
 *   node autoImport.js --query "tv 4k"  -> busca termo especifico
 *
 * Cron (exemplo - a cada 2h):
 *   0 a cada 2h (* /2) * * * cd /seu/projeto && node autoImport.js >> logs/import.log 2>&1
 */

'use strict';

// ── Dependências ─────────────────────────────────────────────
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

// ── Configuração ─────────────────────────────────────────────
const CONFIG = {
  supabaseUrl:  process.env.SUPABASE_URL  || 'https://sjykkfvttzuzbcvetdaw.supabase.co',
  supabaseKey:  process.env.SUPABASE_KEY  || process.env.SUPABASE_SERVICE_ROLE_KEY || '',

  // Termos de busca que serão rotacionados a cada execução
  searchTerms: [
    'smartphone oferta',
    'notebook promoção',
    'smart tv 4k desconto',
    'fone de ouvido bluetooth',
    'aspirador robô',
    'smartwatch',
    'monitor gamer',
    'kindle e-reader',
    'cafeteira',
    'console gamer',
  ],

  mercadolivre: {
    site:         'MLB',                                    // Brasil
    baseUrl:      'https://api.mercadolibre.com',
    maxPerTerm:   5,    // produtos por termo de busca
    totalMax:     20,   // limite absoluto por execução
    minDiscount:  10,   // desconto mínimo (%) para importar
condition: null,
minPrice: null,
maxPrice: null,
  },

  // Campos novos (opcionais — adicione a coluna no Supabase se quiser persistir)
  addSourceField: true,
  source:         'mercado_livre',
};

// ── Logger ────────────────────────────────────────────────────
const LOG_PREFIX = '[AutoImport]';
const log = {
  info:    (...a) => console.log  (`${ts()} ${LOG_PREFIX} ℹ️ `, ...a),
  success: (...a) => console.log  (`${ts()} ${LOG_PREFIX} ✅ `, ...a),
  warn:    (...a) => console.warn (`${ts()} ${LOG_PREFIX} ⚠️ `, ...a),
  error:   (...a) => console.error(`${ts()} ${LOG_PREFIX} ❌ `, ...a),
  debug:   (...a) => process.env.DEBUG && console.log(`${ts()} ${LOG_PREFIX} 🔍`, ...a),
};
function ts() { return new Date().toISOString().replace('T',' ').slice(0,19); }

// ── Supabase ──────────────────────────────────────────────────
let _supabase = null;
function getSupabase() {
  if (_supabase) return _supabase;
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseKey) {
    throw new Error('SUPABASE_URL e SUPABASE_KEY são obrigatórios. Configure no arquivo .env');
  }
  _supabase = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
  return _supabase;
}

// ════════════════════════════════════════════════════════════════
// 1. BUSCA — Mercado Livre API
// ════════════════════════════════════════════════════════════════

/**
 * Escolhe o termo de busca do dia de forma rotativa (baseado na data)
 * → Cada execução usa um termo diferente, garantindo variedade sem repetir no mesmo dia
 */
function pickSearchTerms(overrideQuery) {
  if (overrideQuery) return [overrideQuery];

  const dayIndex   = Math.floor(Date.now() / 86400000); // dia desde epoch
  const firstTerm  = CONFIG.searchTerms[dayIndex % CONFIG.searchTerms.length];

  // Pega 2 termos por execução para variar mais
  const secondTerm = CONFIG.searchTerms[(dayIndex + 1) % CONFIG.searchTerms.length];
  return [firstTerm, secondTerm];
}

/**
 * Busca produtos na API do Mercado Livre para um dado termo
 */
async function fetchFromMercadoLivre(query, limit = CONFIG.mercadolivre.maxPerTerm) {
  const { baseUrl, site } = CONFIG.mercadolivre;

  const params = new URLSearchParams({
    q: query,
    limit: 10
  });

  const url = `${baseUrl}/sites/${site}/search?${params}`;
  log.debug(`Fetching → ${url}`);

  // delay anti-bot
  await new Promise(r => setTimeout(r, 1500));

  let lastError;

  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
          'Accept': 'application/json',
          'Accept-Language': 'pt-BR',
          'Connection': 'keep-alive'
        },
        signal: AbortSignal.timeout(15000),
      });

      if (res.status === 403) {
        throw new Error('403 bloqueado');
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      return data.results || [];

    } catch (err) {
      lastError = err;
      log.warn(`Tentativa ${i + 1} falhou: ${err.message}`);

      // espera antes de tentar de novo
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  throw lastError;
}

// ════════════════════════════════════════════════════════════════
// 2. FILTRAR — Garante qualidade dos dados
// ════════════════════════════════════════════════════════════════

/**
 * Valida e filtra os itens retornados pela API do ML
 */
function filterItems(items) {
  return items.filter(item => {
    // Precisa ter imagem
    if (!item.thumbnail) {
      log.debug(`Sem imagem: ${item.title}`);
      return false;
    }

    // Precisa ter link de compra
    if (!item.permalink) {
      log.debug(`Sem link: ${item.title}`);
      return false;
    }

    // Precisa ter preço
    if (!item.price || item.price <= 0) {
      log.debug(`Sem preço: ${item.title}`);
      return false;
    }

    // Precisa ter preço original para calcular desconto real
    if (!item.original_price || item.original_price <= item.price) {
      log.debug(`Sem desconto real: ${item.title}`);
      return false;
    }

    // Desconto mínimo
    const discount = calcDiscountPct(item.price, item.original_price);
    if (discount < CONFIG.mercadolivre.minDiscount) {
      log.debug(`Desconto insuficiente (${discount}%): ${item.title}`);
      return false;
    }

    // Ignora anúncios de catálogo sem loja definida
    if (item.catalog_listing && !item.seller?.id) return false;

    return true;
  });
}

function calcDiscountPct(current, original) {
  if (!original || original <= current) return 0;
  return Math.round((1 - current / original) * 100);
}

// ════════════════════════════════════════════════════════════════
// 3. MAPEAR — Converte para o schema do projeto
// ════════════════════════════════════════════════════════════════

/**
 * Transforma o item do ML no formato da tabela `products` do Supabase
 */
function mapToProduct(item) {
  const discount = calcDiscountPct(item.price, item.original_price);

  // Melhora qualidade da imagem (ML retorna thumbnail de 90px por padrão)
  const imageUrl = (item.thumbnail || '')
    .replace('-I.jpg', '-O.jpg')   // resolução maior
    .replace('-I.webp', '-O.webp')
    .replace('http://', 'https://');

  // Gera tag automática baseada no desconto
  const tag = discount >= 40 ? 'imperdível'
            : discount >= 30 ? 'oferta quente'
            : discount >= 20 ? 'promoção relâmpago'
            : '';

  // Trunca o nome se muito longo
  const name = (item.title || '').slice(0, 120);

  // Constrói a descrição a partir dos atributos disponíveis
  const descParts = [];
  if (item.attributes?.length) {
    const usefulAttrs = ['BRAND', 'MODEL', 'MEMORY_CAPACITY', 'PROCESSOR', 'SCREEN_SIZE'];
    item.attributes
      .filter(a => usefulAttrs.includes(a.id) && a.value_name)
      .slice(0, 3)
      .forEach(a => descParts.push(a.value_name));
  }
  const description = descParts.join(' · ') || null;

  const product = {
    name,
    product_url:         item.permalink,
    image_url:           imageUrl,
    price_current:       Number(item.price.toFixed(2)),
    price_old:           Number(item.original_price.toFixed(2)),
    discount_percentage: discount,
    description,
    tag,
    is_manual:           false,
    is_featured:         discount >= 40,   // destaque automático para descontos >= 40%
    is_expired:          false,
    click_count:         0,
  };

  // Campo opcional de origem
  if (CONFIG.addSourceField) {
    product.source = CONFIG.source;
  }

  return product;
}

// ════════════════════════════════════════════════════════════════
// 4. DEDUPLICAR — Evita inserir produtos já existentes
// ════════════════════════════════════════════════════════════════

/**
 * Busca os URLs já cadastrados no Supabase para evitar duplicatas
 */
await new Promise(r => setTimeout(r, 1200));

async function fetchExistingUrls() {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('products')
    .select('product_url')
    .not('product_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(2000); // últimos 2000 produtos

  if (error) throw new Error(`Erro ao buscar URLs existentes: ${error.message}`);

  return new Set((data || []).map(p => p.product_url));
}

/**
 * Remove produtos cujo URL já existe no banco
 */
function deduplicateProducts(products, existingUrls) {
  return products.filter(p => !existingUrls.has(p.product_url));
}

// ════════════════════════════════════════════════════════════════
// 5. SALVAR — Insere no Supabase
// ════════════════════════════════════════════════════════════════

/**
 * Insere os produtos no Supabase em batch
 */
async function saveProducts(products) {
  if (products.length === 0) return 0;

  const sb = getSupabase();
  const { data, error } = await sb
    .from('products')
    .insert(products)
    .select('id, name, discount_percentage');

  if (error) throw new Error(`Erro ao salvar produtos: ${error.message}`);

  return data?.length || 0;
}

// ════════════════════════════════════════════════════════════════
// 6. STATS — Resumo da execução
// ════════════════════════════════════════════════════════════════

function printSummary(stats) {
  console.log('\n' + '═'.repeat(55));
  console.log('  ACHADINHOS PRO — Resumo da Importação');
  console.log('═'.repeat(55));
  console.log(`  📅 Data/Hora:      ${ts()}`);
  console.log(`  🔍 Termos buscados: ${stats.terms.join(', ')}`);
  console.log(`  📦 Itens da API:   ${stats.fetched}`);
  console.log(`  ✅ Após filtros:   ${stats.filtered}`);
  console.log(`  ♻️  Duplicatas:     ${stats.duplicates}`);
  console.log(`  💾 Salvos:         ${stats.saved}`);
  if (stats.errors.length) {
    console.log(`  ❌ Erros:          ${stats.errors.length}`);
    stats.errors.forEach(e => console.log(`     → ${e}`));
  }
  console.log('═'.repeat(55) + '\n');
}

// ════════════════════════════════════════════════════════════════
// 7. FLUXO PRINCIPAL
// ════════════════════════════════════════════════════════════════

async function main() {
  const args    = process.argv.slice(2);
  const dryRun  = args.includes('--dry-run');
  const qIdx    = args.indexOf('--query');
  const customQ = qIdx !== -1 ? args[qIdx + 1] : null;

  if (dryRun) log.warn('Modo DRY RUN ativo — nenhum dado será salvo no Supabase');

  const stats = {
    terms:      [],
    fetched:    0,
    filtered:   0,
    duplicates: 0,
    saved:      0,
    errors:     [],
  };

  log.info('Iniciando importação automática...');

  // ── 1. Definir termos de busca
  const terms = pickSearchTerms(customQ);
  stats.terms = terms;
  log.info(`Termos selecionados: ${terms.join(', ')}`);

  // ── 2. Buscar na API do ML (um termo por vez para não estressar a API)
  let allRawItems = [];
  for (const term of terms) {
    try {
      log.info(`Buscando: "${term}"...`);
      const items = await fetchFromMercadoLivre(term);
      log.info(`  → ${items.length} itens retornados pela API`);
      allRawItems.push(...items);

      // Pequena pausa entre requisições para ser um bom cidadão da API
      if (terms.indexOf(term) < terms.length - 1) {
        await sleep(1000);
      }
    } catch (err) {
      const msg = `Falha ao buscar "${term}": ${err.message}`;
      stats.errors.push(msg);
      log.error(msg);
    }
  }

  stats.fetched = allRawItems.length;

  if (allRawItems.length === 0) {
    log.warn('Nenhum item retornado pela API. Abortando.');
    printSummary(stats);
    process.exit(0);
  }

  // ── 3. Filtrar itens inválidos / sem desconto
  const validItems = filterItems(allRawItems);
  log.info(`${validItems.length} itens passaram pelos filtros (de ${allRawItems.length})`);

  // ── 4. Mapear para o schema do projeto
  let products = validItems.map(mapToProduct);

  // Remove duplicatas dentro do próprio batch (mesmo URL)
  const seenUrls = new Set();
  products = products.filter(p => {
    if (seenUrls.has(p.product_url)) return false;
    seenUrls.add(p.product_url);
    return true;
  });

  // Limita ao total máximo por execução
  products = products.slice(0, CONFIG.mercadolivre.totalMax);
  stats.filtered = products.length;

  // ── 5. Verificar duplicatas no banco (apenas se não for dry run)
  let newProducts = products;
  if (!dryRun) {
    try {
      log.info('Verificando duplicatas no Supabase...');
      const existingUrls = await fetchExistingUrls();
      newProducts = deduplicateProducts(products, existingUrls);
      stats.duplicates = products.length - newProducts.length;
      log.info(`${stats.duplicates} duplicatas removidas, ${newProducts.length} produtos novos`);
    } catch (err) {
      const msg = `Erro ao verificar duplicatas: ${err.message}`;
      stats.errors.push(msg);
      log.error(msg);
      log.warn('Continuando sem deduplicação para evitar inserções perdidas...');
      newProducts = products;
    }
  }

  // ── 6. Preview dos produtos (sempre exibe)
  if (newProducts.length > 0) {
    log.info('Produtos prontos para inserção:');
    newProducts.forEach((p, i) => {
      console.log(`  ${i + 1}. [${p.discount_percentage}% OFF] ${p.name.slice(0, 60)}...`);
      console.log(`       R$ ${p.price_current} (era R$ ${p.price_old})${p.is_featured ? ' ⭐' : ''}`);
    });
  } else {
    log.info('Nenhum produto novo para inserir.');
    printSummary(stats);
    return;
  }

  // ── 7. Salvar no Supabase
  if (!dryRun) {
    try {
      log.info(`Salvando ${newProducts.length} produtos no Supabase...`);
      stats.saved = await saveProducts(newProducts);
      log.success(`${stats.saved} produtos importados com sucesso!`);
    } catch (err) {
      const msg = `Erro ao salvar: ${err.message}`;
      stats.errors.push(msg);
      log.error(msg);
    }
  } else {
    log.info(`[DRY RUN] ${newProducts.length} produtos seriam inseridos.`);
    stats.saved = 0;
  }

  printSummary(stats);
  process.exit(stats.errors.length > 0 ? 1 : 0);
}

// ── Utilitários
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ── Entry point
main().catch(err => {
  log.error('Erro fatal:', err.message);
  process.exit(1);
});