import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { categoriaDoItem, CATEGORIAS } from './categoriasModelos';

/* ─────────────────────────────────────────────
   SUPABASE CONFIG (mesmo projeto do page.js)
───────────────────────────────────────────── */
const SUPA_URL = 'https://ujvaietlkqjwjfqtxoxn.supabase.co';
const SUPA_KEY = 'sb_publishable_vrT8lrS0PBmL0LGbuBQPrg_jGNtO6wW';

async function db(path, opts = {}) {
  const { prefer, ...rest } = opts;
  const res = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPA_KEY,
      Authorization: `Bearer ${SUPA_KEY}`,
      'Content-Type': 'application/json',
      Prefer: prefer || 'return=representation',
    },
    ...rest,
  });
  if (!res.ok) {
    const errText = await res.text();
    console.error('❌ SUPABASE RAW ERROR (PedidosNovos):', errText);
    throw new Error(errText);
  }
  const data = await res.text();
  return data ? JSON.parse(data) : [];
}

// O Supabase devolve no máximo 1000 linhas por consulta — esta função busca todas as páginas
async function dbAll(path) {
  const out = [];
  const page = 1000;
  for (let off = 0; ; off += page) {
    const sep = path.includes('?') ? '&' : '?';
    const rows = await db(`${path}${sep}limit=${page}&offset=${off}`);
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

// Transforma o erro bruto do Supabase em uma frase legível (código + mensagem + dica)
export function erroLegivel(err) {
  const raw = String(err?.message || err || '');
  try {
    const j = JSON.parse(raw);
    return [j.code, j.message, j.details, j.hint].filter(Boolean).join(' — ');
  } catch {
    return raw.slice(0, 300);
  }
}

const chunk = (arr, n) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};
const enc = encodeURIComponent;
const quoteIn = (list) => list.map(v => `"${String(v).replace(/"/g, '')}"`).join(',');

const pedidosApi = {
  getPedidos: () => dbAll('pedidos_novos?select=*&order=data_entrega.asc.nullslast,nr_pedido.asc'),
  getItens: (nr) => db(`pedidos_novos_itens?nr_pedido=eq.${enc(nr)}&order=posicao.asc`),
  getTodosItens: () => dbAll('pedidos_novos_itens?select=*&order=id.asc'),
  // Histórico de importações (tabela criada pelo arquivo pedidos_novos_importacoes.sql)
  getImportacoes: () => db('pedidos_novos_importacoes?select=*&order=created_at.desc&limit=15'),
  insertImportacao: (row) => db('pedidos_novos_importacoes', { method: 'POST', prefer: 'return=representation', body: JSON.stringify(row) }),
  insertPedidos: async (rows) => {
    for (const c of chunk(rows, 200)) {
      await db('pedidos_novos', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify(c) });
    }
  },
  insertItens: async (rows) => {
    for (const c of chunk(rows, 500)) {
      await db('pedidos_novos_itens', { method: 'POST', prefer: 'return=minimal', body: JSON.stringify(c) });
    }
  },
  updatePedido: (nr, row) => db(`pedidos_novos?nr_pedido=eq.${enc(nr)}`, {
    method: 'PATCH', prefer: 'return=minimal', body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
  }),
  updateClassificacaoMany: async (nrs, classificacao) => {
    for (const c of chunk(nrs, 100)) {
      await db(`pedidos_novos?nr_pedido=in.(${enc(quoteIn(c))})`, {
        method: 'PATCH', prefer: 'return=minimal',
        body: JSON.stringify({ classificacao, updated_at: new Date().toISOString() }),
      });
    }
  },
  deleteItensPorId: async (ids) => {
    for (const c of chunk(ids, 100)) {
      await db(`pedidos_novos_itens?id=in.(${c.join(',')})`, { method: 'DELETE', prefer: 'return=minimal' });
    }
  },
  deleteItens: (nr) => db(`pedidos_novos_itens?nr_pedido=eq.${enc(nr)}`, { method: 'DELETE', prefer: 'return=minimal' }),
  deletePedido: (nr) => db(`pedidos_novos?nr_pedido=eq.${enc(nr)}`, { method: 'DELETE', prefer: 'return=minimal' }),
  // Exclusão em lote: apaga os itens e depois os pedidos (funciona com ou sem "on delete cascade")
  deletePedidosMany: async (nrs) => {
    for (const c of chunk(nrs, 100)) {
      const filtro = `nr_pedido=in.(${enc(quoteIn(c))})`;
      await db(`pedidos_novos_itens?${filtro}`, { method: 'DELETE', prefer: 'return=minimal' });
      await db(`pedidos_novos?${filtro}`, { method: 'DELETE', prefer: 'return=minimal' });
    }
  },
};

/* ─────────────────────────────────────────────
   HELPERS DE LEITURA DA PLANILHA (exportados para teste)
───────────────────────────────────────────── */
const pad2 = (n) => String(n).padStart(2, '0');

export function keyOf(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parseDate(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (v instanceof Date) {
    if (isNaN(v)) return null;
    // +12h evita voltar um dia por causa de fuso horário
    const d = new Date(v.getTime() + 12 * 3600 * 1000);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return null;
    const d = new Date(Math.round((v - 25569) * 86400000) + 12 * 3600 * 1000);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (m) {
    let [, d, mo, y] = m; d = +d; mo = +mo; y = +y;
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
    return `${y}-${pad2(mo)}-${pad2(d)}`;
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (t.getUTCFullYear() !== +m[1] || t.getUTCMonth() !== +m[2] - 1 || t.getUTCDate() !== +m[3]) return null;
    return `${m[1]}-${m[2]}-${m[3]}`;
  }
  return null;
}

export function parseNum(v) {
  if (typeof v === 'number') return isNaN(v) ? 0 : v;
  let s = String(v ?? '').replace(/\s/g, '').replace(/^R\$/i, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return isNaN(n) ? 0 : n;
}

export function parseClass(v) {
  const s = keyOf(v);
  if (!s) return null;
  if (s === 'p' || s.startsWith('pad')) return 'padrao';
  if (s === 'd' || s.startsWith('dif') || s.startsWith('esp')) return 'diferente';
  if (s.startsWith('aclass')) return 'a_classificar';
  return null;
}

function hashStr(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

const round = (n, d) => { const f = 10 ** d; return Math.round((n + Number.EPSILON) * f) / f; };

function detectCols(headers) {
  const K = headers.map(keyOf);
  const find = (fn) => K.findIndex(k => k && fn(k));
  const pesoLiq = find(k => k.includes('peso') && k.includes('liq'));
  return {
    nr: find(k => k.startsWith('nrpedido') || k === 'pedido' || k === 'numeropedido' || k === 'npedido'),
    entrega: find(k => k.includes('entrega')),
    dataPedido: find(k => k.includes('datapedido') && !k.includes('entrega')),
    cliente: find(k => k.includes('razao') || k.includes('cliente')),
    desc: find(k => k.includes('descri')),
    codigo: find(k => k === 'codigo' || k === 'cod' || k === 'codproduto'),
    qtde: find(k => k === 'qtde' || k === 'qtd' || k === 'quantidade'),
    valor: find(k => k === 'vrtotal' || k === 'valortotal' || k === 'vrtot'),
    peso: pesoLiq >= 0 ? pesoLiq : find(k => k.includes('peso')),
    classif: find(k => k.includes('classific')),
    obs: find(k => k.includes('observ')),
  };
}

/* Recebe a planilha como matriz (linhas x colunas) e devolve os pedidos agrupados por Nr.Pedido */
export function agruparPlanilha(matriz) {
  let hIdx = -1;
  for (let i = 0; i < Math.min(matriz.length, 15); i++) {
    const achou = (matriz[i] || []).some(c => {
      const k = keyOf(c);
      return k.startsWith('nrpedido') || k === 'pedido' || k === 'numeropedido' || k === 'npedido';
    });
    if (achou) { hIdx = i; break; }
  }
  if (hIdx < 0) return { erro: 'Não encontrei a coluna "Nr.Pedido" na planilha. Confira os cabeçalhos.' };

  const headers = (matriz[hIdx] || []).map(c => String(c ?? '').trim());
  const cols = detectCols(headers);
  if (cols.desc < 0) return { erro: 'Não encontrei a coluna "Descrição" na planilha. Confira os cabeçalhos.' };

  const mapa = new Map();
  let semNumero = 0;

  for (let r = hIdx + 1; r < matriz.length; r++) {
    const row = matriz[r] || [];
    if (!row.some(c => String(c ?? '').trim() !== '')) continue;
    const get = (i) => (i >= 0 ? row[i] : '');

    const nrRaw = get(cols.nr);
    const nr = typeof nrRaw === 'number' ? String(Math.trunc(nrRaw)) : String(nrRaw ?? '').trim();
    if (!nr) { semNumero++; continue; }

    if (!mapa.has(nr)) {
      mapa.set(nr, { nr, cliente: '', data_pedido: null, data_entrega: null, classificacao: null, observacao: null, itens: [] });
    }
    const g = mapa.get(nr);

    const cliente = String(get(cols.cliente) ?? '').trim();
    if (!g.cliente && cliente) g.cliente = cliente;
    if (!g.data_pedido) g.data_pedido = parseDate(get(cols.dataPedido));
    if (!g.data_entrega) g.data_entrega = parseDate(get(cols.entrega));
    if (g.classificacao === null && cols.classif >= 0) g.classificacao = parseClass(get(cols.classif));
    if (g.observacao === null && cols.obs >= 0) {
      const o = String(get(cols.obs) ?? '').trim();
      if (o) g.observacao = o;
    }

    const descricao = String(get(cols.desc) ?? '').trim();
    let codigo = cols.codigo >= 0 ? String(get(cols.codigo) ?? '').trim() : '';
    if (!codigo) codigo = (descricao.match(/^\s*(\d+)\s*[-–—]/) || [])[1] || '';

    g.itens.push({
      posicao: g.itens.length,
      codigo,
      descricao,
      qtde: parseNum(get(cols.qtde)),
      valor: parseNum(get(cols.valor)),
      peso: parseNum(get(cols.peso)),
    });
  }

  const grupos = Array.from(mapa.values()).map(g => {
    const qtde_total = round(g.itens.reduce((s, i) => s + i.qtde, 0), 3);
    const valor_total = round(g.itens.reduce((s, i) => s + i.valor, 0), 2);
    const peso_total = round(g.itens.reduce((s, i) => s + i.peso, 0), 3);
    // assinatura nova ignora o valor (só código, descrição, qtde e peso); a antiga fica só para compatibilidade
    const sig = g.itens.map(i => `${i.codigo}|${i.descricao}|${i.qtde}|${i.peso}`).sort().join(';');
    const sigLegado = g.itens.map(i => `${i.codigo}|${i.descricao}|${i.qtde}|${i.valor}|${i.peso}`).sort().join(';');
    return { ...g, qtde_total, valor_total, peso_total, linhas: g.itens.length, assinatura: hashStr(sig), assinaturaLegado: hashStr(sigLegado) };
  });

  return { grupos, semNumero, temClassificacao: cols.classif >= 0, temObs: cols.obs >= 0 };
}

/* Compara um pedido da planilha com o que já está no sistema */
export function compararPedido(g, ex) {
  const changes = [];
  const patch = {};

  if (g.cliente && g.cliente.trim() !== (ex.cliente || '').trim()) {
    changes.push({ campo: 'Cliente', de: ex.cliente || '—', para: g.cliente }); patch.cliente = g.cliente;
  }
  if (g.data_pedido && g.data_pedido !== ex.data_pedido) {
    changes.push({ campo: 'Data pedido', de: fmtDate(ex.data_pedido), para: fmtDate(g.data_pedido) }); patch.data_pedido = g.data_pedido;
  }
  if (g.data_entrega && g.data_entrega !== ex.data_entrega) {
    changes.push({ campo: 'Entrega', de: fmtDate(ex.data_entrega), para: fmtDate(g.data_entrega) }); patch.data_entrega = g.data_entrega;
  }
  const itensMudaram = ex.assinatura !== g.assinatura && ex.assinatura !== g.assinaturaLegado;
  if (itensMudaram) {
    changes.push({
      campo: 'Itens',
      de: `${ex.linhas ?? '?'} item(ns), qtde ${fmtNum(ex.qtde_total)}`,
      para: `${g.linhas} item(ns), qtde ${fmtNum(g.qtde_total)}`,
    });
    patch.assinatura = g.assinatura; patch.linhas = g.linhas;
    patch.qtde_total = g.qtde_total; patch.valor_total = g.valor_total; patch.peso_total = g.peso_total;
  }
  if (g.observacao !== null && g.observacao !== (ex.observacao || '')) {
    changes.push({ campo: 'Observação', de: ex.observacao || '—', para: g.observacao }); patch.observacao = g.observacao;
  }
  return { changes, patch, itensMudaram };
}

/* ─────────────────────────────────────────────
   FORMATAÇÃO
───────────────────────────────────────────── */
function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y.slice(2)}`;
}
function fmtDateFull(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
function fmtMoney(n) {
  return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
function fmtNum(n) {
  return Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}
// Busca: minúsculas e sem acento (mantém espaços e símbolos, para achar datas como 25/11)
function normBusca(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
function itemBate(i, termos) {
  const alvo = normBusca(`${i.codigo || ''} ${i.descricao || ''}`);
  return termos.some(t => alvo.includes(t));
}
const fmtDataHora = (iso) => {
  try { return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); } catch { return ''; }
};

// Lista de itens: quantidade em destaque + descrição completa (itens que batem com a busca ficam destacados)
function ListaItens({ itens, termos = [] }) {
  if (!itens || !itens.length) return <span className="text-slate-300">sem itens</span>;
  return (
    <ul className="space-y-1.5">
      {itens.map((i, idx) => (
        <li key={i.id ?? idx} className={`flex gap-2 leading-snug ${termos.length && itemBate(i, termos) ? 'bg-yellow-100 rounded px-1 -mx-1' : ''}`}>
          <span className="shrink-0 min-w-[2.75rem] text-right font-bold text-slate-900">{fmtNum(i.qtde)}×</span>
          <span className="text-slate-700">
            {i.descricao}{' '}
            {(() => { const c = CATEGORIAS[categoriaDoItem(i)]; return (
              <span className={`inline-block align-middle px-1.5 py-0.5 rounded border text-[10px] font-bold ${c.cls}`}>{c.label}</span>
            ); })()}
          </span>
        </li>
      ))}
    </ul>
  );
}

const todayISO = () => new Date().toISOString().split('T')[0];

function diasPara(iso) {
  if (!iso) return null;
  const a = new Date(`${iso}T12:00:00`);
  const b = new Date(`${todayISO()}T12:00:00`);
  return Math.round((a - b) / 86400000);
}

// Ordem em que as categorias aparecem nos filtros e nas etiquetas do pedido
const ORDEM_CATS = ['carga', 'comum', 'especial', 'compras', 'nao_classificado'];

const COLUNAS_PLANILHA = [
  'Nr.Pedido', 'Data Entrega Pedido', 'Data Pedido', 'Razao Fantasia Cliente',
  'Descrição', 'Qtde', 'Vr.Total', 'Peso Liq', 'Categoria', 'Observação',
];

const msgStyles = {
  error:   'bg-rose-50 text-rose-700 border-rose-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

/* ─────────────────────────────────────────────
   EDITAR PEDIDO (cabeçalho + itens)
───────────────────────────────────────────── */
const inputCls = 'w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400';
const labelCls = 'block text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5';

function EditarPedido({ p, onCancelar, onSalvo, onErro }) {
  const [form, setForm] = useState({
    cliente: p.cliente || '',
    data_pedido: p.data_pedido || '',
    data_entrega: p.data_entrega || '',
    observacao: p.observacao || '',
  });
  const [itens, setItens] = useState(null);
  const [idsAntigos, setIdsAntigos] = useState([]);
  const [erroItens, setErroItens] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelado = false;
    pedidosApi.getItens(p.nr_pedido)
      .then(r => {
        if (cancelado) return;
        setIdsAntigos(r.map(i => i.id));
        setItens(r.map(i => ({
          codigo: i.codigo || '', descricao: i.descricao || '',
          qtde: String(i.qtde ?? 0), valor: String(i.valor ?? 0), peso: String(i.peso ?? 0),
        })));
      })
      .catch(() => { if (!cancelado) setErroItens(true); });
    return () => { cancelado = true; };
  }, [p.nr_pedido]);

  const setCampo = (k, v) => setForm(prev => ({ ...prev, [k]: v }));
  const setItem = (idx, k, v) => setItens(prev => prev.map((it, i) => i === idx ? { ...it, [k]: v } : it));
  const addItem = () => setItens(prev => [...prev, { codigo: '', descricao: '', qtde: '1', valor: '0', peso: '0' }]);
  const removeItem = (idx) => setItens(prev => prev.filter((_, i) => i !== idx));

  const salvar = async () => {
    if (itens === null) return;
    const limpos = itens
      .filter(i => i.descricao.trim() || i.codigo.trim())
      .map((i, idx) => ({
        posicao: idx,
        codigo: i.codigo.trim() || (i.descricao.match(/^\s*(\d+)\s*[-–—]/) || [])[1] || '',
        descricao: i.descricao.trim(),
        qtde: parseNum(i.qtde),
        valor: parseNum(i.valor),
        peso: parseNum(i.peso),
      }));
    const sig = limpos.map(i => `${i.codigo}|${i.descricao}|${i.qtde}|${i.peso}`).sort().join(';');
    const assinatura = hashStr(sig);
    const patch = {
      cliente: form.cliente.trim() || null,
      data_pedido: form.data_pedido || null,
      data_entrega: form.data_entrega || null,
      observacao: form.observacao.trim() || null,
      qtde_total: round(limpos.reduce((s, i) => s + i.qtde, 0), 3),
      valor_total: round(limpos.reduce((s, i) => s + i.valor, 0), 2),
      peso_total: round(limpos.reduce((s, i) => s + i.peso, 0), 3),
      linhas: limpos.length,
      assinatura,
    };
    setSaving(true);
    try {
      await pedidosApi.updatePedido(p.nr_pedido, patch);
      if (assinatura !== p.assinatura) {
        // insere os itens novos primeiro e só depois apaga os antigos (nunca fica sem itens se der erro)
        if (limpos.length) await pedidosApi.insertItens(limpos.map(i => ({ nr_pedido: p.nr_pedido, ...i })));
        if (idsAntigos.length) await pedidosApi.deleteItensPorId(idsAntigos);
      }
      onSalvo(patch);
    } catch (err) {
      console.error('Erro ao editar pedido:', err);
      onErro(`Erro ao salvar a edição: ${erroLegivel(err)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-orange-50/40 border-t border-orange-200 px-4 py-4 space-y-4">
      <div className="text-xs font-bold text-orange-700">Editando o pedido {p.nr_pedido}</div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sm:col-span-2">
          <label className={labelCls}>Cliente</label>
          <input className={inputCls} value={form.cliente} onChange={e => setCampo('cliente', e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Data do pedido</label>
          <input type="date" className={inputCls} value={form.data_pedido} onChange={e => setCampo('data_pedido', e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Data de entrega</label>
          <input type="date" className={inputCls} value={form.data_entrega} onChange={e => setCampo('data_entrega', e.target.value)} />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <label className={labelCls}>Observação</label>
          <input className={inputCls} value={form.observacao} onChange={e => setCampo('observacao', e.target.value)} placeholder="Opcional" />
        </div>
      </div>

      <div>
        <label className={labelCls}>Itens do pedido</label>
        {erroItens && <p className="text-sm text-rose-600 font-semibold">Não consegui carregar os itens. Feche e tente de novo.</p>}
        {itens === null && !erroItens && <p className="text-sm text-slate-400">Carregando itens...</p>}
        {itens && (
          <div className="space-y-2">
            <div className="hidden md:grid grid-cols-[70px_1fr_90px_100px_36px] gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 px-1">
              <span>Código</span><span>Descrição</span><span>Qtde</span><span>Peso líq.</span><span></span>
            </div>
            {itens.map((it, idx) => (
              <div key={idx} className="grid grid-cols-2 md:grid-cols-[70px_1fr_90px_100px_36px] gap-2 items-center bg-white border border-slate-200 rounded-lg p-2">
                <input className={inputCls} placeholder="Cód." value={it.codigo} onChange={e => setItem(idx, 'codigo', e.target.value)} />
                <input className={`${inputCls} col-span-2 md:col-span-1`} placeholder="Descrição completa" value={it.descricao} onChange={e => setItem(idx, 'descricao', e.target.value)} />
                <input className={inputCls} inputMode="decimal" placeholder="Qtde" value={it.qtde} onChange={e => setItem(idx, 'qtde', e.target.value)} />
                <input className={inputCls} inputMode="decimal" placeholder="Peso" value={it.peso} onChange={e => setItem(idx, 'peso', e.target.value)} />
                <button type="button" onClick={() => removeItem(idx)} title="Remover item"
                  className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300 transition">✕</button>
              </div>
            ))}
            <button type="button" onClick={addItem}
              className="w-full py-2 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:border-orange-400 hover:text-orange-600 hover:bg-orange-50 transition text-xs font-semibold">
              + Adicionar item
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button onClick={onCancelar} disabled={saving}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">Cancelar</button>
        <button onClick={salvar} disabled={saving || itens === null}
          className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-40 disabled:cursor-not-allowed">
          {saving ? 'Salvando...' : '💾 Salvar alterações'}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   RESUMO DAS IMPORTAÇÕES (o que entrou em cada planilha)
───────────────────────────────────────────── */
function ResumoImportacao({ resumo, historico, ehMaisRecente, indisponivel, onSelecionar, onVoltar }) {
  const [detalhes, setDetalhes] = useState(false);
  const [verHistorico, setVerHistorico] = useState(false);

  const aviso = indisponivel && (
    <div className="px-4 py-3 rounded-xl text-xs font-semibold border bg-amber-50 text-amber-700 border-amber-200">
      O histórico de importações ainda não está ativo no Supabase. Rode o arquivo pedidos_novos_importacoes.sql no SQL Editor.
      A importação continua funcionando normalmente.
    </div>
  );
  if (!resumo) return aviso || null;

  const det = resumo.detalhes || {};
  const novos = det.novos || [];
  const alterados = det.alterados || [];
  const removidos = det.removidos || [];
  const cats = resumo.por_categoria || {};

  return (
    <div className="space-y-3">
      {aviso}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              📊 {ehMaisRecente ? 'Resumo da última importação' : `Resumo da importação de ${fmtDataHora(resumo.created_at)}`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{fmtDataHora(resumo.created_at)} — {resumo.arquivo || 'planilha'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!ehMaisRecente && (
              <button onClick={onVoltar} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition">
                ← Voltar ao mais recente
              </button>
            )}
            {historico.length > 1 && (
              <button onClick={() => setVerHistorico(v => !v)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
                🕘 Histórico ({historico.length})
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <div className="text-3xl font-extrabold text-emerald-600 leading-none">{fmtNum(resumo.carrinhos_novos)}</div>
            <div className="text-xs text-slate-500 mt-1">carrinhos entraram em {resumo.novos} pedido(s) novo(s)</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ORDEM_CATS.map(k => Number(cats[k]) > 0 && (
              <span key={k} className={`px-2 py-1 rounded border text-[11px] font-bold ${CATEGORIAS[k].cls}`}>{CATEGORIAS[k].label}: {fmtNum(cats[k])}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold ml-auto">
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">{resumo.alterados} alterado(s)</span>
            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
              {resumo.removidos} saiu(ram){Number(resumo.carrinhos_removidos) > 0 ? ` · ${fmtNum(resumo.carrinhos_removidos)} carrinhos` : ''}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">{resumo.iguais} sem mudança</span>
          </div>
        </div>

        {(novos.length > 0 || alterados.length > 0 || removidos.length > 0) && (
          <button onClick={() => setDetalhes(v => !v)} className="text-xs text-slate-500 hover:text-slate-800 underline">
            {detalhes ? 'Ocultar detalhes' : 'Ver detalhes (pedidos que entraram, mudaram e saíram)'}
          </button>
        )}

        {detalhes && (
          <div className="space-y-4">
            {novos.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-emerald-700 mb-2">Entraram</h4>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-400 text-left">
                      <tr>
                        <th className="p-2 font-semibold">Pedido / Cliente</th>
                        <th className="p-2 font-semibold">Entrega</th>
                        <th className="p-2 font-semibold text-right">Carrinhos</th>
                        <th className="p-2 font-semibold">Categorias</th>
                      </tr>
                    </thead>
                    <tbody>
                      {novos.map(n => (
                        <tr key={n.nr} className="border-t border-slate-100 text-slate-700 align-top">
                          <td className="p-2"><span className="font-bold text-slate-900">{n.nr}</span> <span className="text-slate-600">— {n.cliente || '—'}</span></td>
                          <td className="p-2 whitespace-nowrap font-semibold text-slate-900">{fmtDate(n.entrega)}</td>
                          <td className="p-2 text-right font-bold text-slate-900">{fmtNum(n.carrinhos)}</td>
                          <td className="p-2">
                            <div className="flex flex-wrap gap-1">
                              {ORDEM_CATS.map(k => Number(n.cats?.[k]) > 0 && (
                                <span key={k} className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${CATEGORIAS[k].cls}`}>{CATEGORIAS[k].label}: {fmtNum(n.cats[k])}</span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {alterados.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-amber-700 mb-2">Alterados</h4>
                <ul className="text-xs text-slate-700 space-y-1">
                  {alterados.map(a => (
                    <li key={a.nr}><span className="font-bold text-slate-900">{a.nr}</span> — {a.cliente || '—'} <span className="text-amber-700">({(a.mudancas || []).join(', ')})</span></li>
                  ))}
                </ul>
              </div>
            )}
            {removidos.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-widest text-rose-700 mb-2">Saíram da planilha</h4>
                <ul className="text-xs text-slate-700 space-y-1">
                  {removidos.map(r => (
                    <li key={r.nr}><span className="font-bold text-slate-900">{r.nr}</span> — {r.cliente || '—'}{Number(r.carrinhos) > 0 ? <span className="text-slate-400"> · {fmtNum(r.carrinhos)} carrinhos</span> : null}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {verHistorico && (
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Importações anteriores</h4>
            <div className="space-y-1">
              {historico.map(h => (
                <button key={h.id} onClick={() => onSelecionar(h)}
                  className={`w-full flex flex-wrap items-center gap-x-4 gap-y-1 text-left text-xs px-3 py-2 rounded-lg border transition ${h.id === resumo.id ? 'bg-orange-50 border-orange-200' : 'bg-white border-slate-200 hover:bg-slate-50'}`}>
                  <span className="font-bold text-slate-800 w-28">{fmtDataHora(h.created_at)}</span>
                  <span className="text-slate-500 truncate max-w-[220px]">{h.arquivo || 'planilha'}</span>
                  <span className="font-semibold text-emerald-700">+{h.novos} pedido(s) · {fmtNum(h.carrinhos_novos)} carrinhos</span>
                  <span className="text-amber-700">{h.alterados} alterado(s)</span>
                  <span className="text-rose-700">{h.removidos} saiu(ram)</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   COMPONENTE PRINCIPAL
───────────────────────────────────────────── */
export default function PedidosNovos() {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [marcados, setMarcados] = useState(new Set());
  const [filtro, setFiltro] = useState('todos');
  const [busca, setBusca] = useState('');
  const [ocultarConferidos, setOcultarConferidos] = useState(false);
  const [itensPorPedido, setItensPorPedido] = useState({});
  const [editando, setEditando] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [historicoIndisponivel, setHistoricoIndisponivel] = useState(false);
  const [resumoLocal, setResumoLocal] = useState(null);
  const [resumoSel, setResumoSel] = useState(null);
  const fileRef = useRef(null);

  const load = useCallback(async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const [lista, todosItens] = await Promise.all([pedidosApi.getPedidos(), pedidosApi.getTodosItens()]);
      const mapa = {};
      todosItens.forEach(i => {
        if (!mapa[i.nr_pedido]) mapa[i.nr_pedido] = [];
        mapa[i.nr_pedido].push(i);
      });
      Object.values(mapa).forEach(arr => arr.sort((x, y) => x.posicao - y.posicao));
      setPedidos(lista);
      setItensPorPedido(mapa);
    } catch (err) {
      const t = String(err.message || '');
      if (t.includes('PGRST205') || t.includes('Could not find the table') || t.includes('does not exist')) {
        setMsg({ text: 'As tabelas de Pedidos Novos ainda não existem no Supabase. Rode o arquivo pedidos_novos.sql no SQL Editor.', type: 'error' });
      } else {
        setMsg({ text: `Erro ao carregar os pedidos: ${erroLegivel(err)}`, type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const carregarHistorico = useCallback(async () => {
    try {
      setHistorico(await pedidosApi.getImportacoes());
      setHistoricoIndisponivel(false);
    } catch (err) {
      console.warn('Histórico de importações indisponível:', err);
      setHistoricoIndisponivel(true);
    }
  }, []);

  useEffect(() => { carregarHistorico(); }, [carregarHistorico]);

  /* ── Categorias (automáticas, pelos itens de cada pedido) ── */
  const catsPorPedido = useMemo(() => {
    const m = {};
    pedidos.forEach(p => {
      const set = new Set((itensPorPedido[p.nr_pedido] || []).map(categoriaDoItem));
      m[p.nr_pedido] = ORDEM_CATS.filter(k => set.has(k));
    });
    return m;
  }, [pedidos, itensPorPedido]);

  const contagem = useMemo(() => {
    const c = { total: pedidos.length };
    ORDEM_CATS.forEach(k => { c[k] = 0; });
    pedidos.forEach(p => (catsPorPedido[p.nr_pedido] || []).forEach(k => { c[k]++; }));
    return c;
  }, [pedidos, catsPorPedido]);

  // Índice de busca: tudo o que existe no pedido (número, cliente, observação, datas, código, descrição, qtde, categoria)
  const indiceBusca = useMemo(() => {
    const m = {};
    pedidos.forEach(p => {
      const cab = normBusca([
        p.nr_pedido, p.cliente, p.observacao,
        fmtDateFull(p.data_entrega), fmtDateFull(p.data_pedido), p.data_entrega, p.data_pedido,
      ].filter(Boolean).join(' '));
      const itens = (itensPorPedido[p.nr_pedido] || []).map(i => {
        const cat = categoriaDoItem(i);
        return { cat, txt: normBusca(`${i.codigo || ''} ${i.descricao || ''} ${fmtNum(i.qtde)} ${CATEGORIAS[cat].label}`) };
      });
      m[p.nr_pedido] = { cab, itens };
    });
    return m;
  }, [pedidos, itensPorPedido]);

  // Cada palavra digitada precisa aparecer em algum lugar do pedido (ex.: "carrinho 80l carga 25/11")
  const termos = useMemo(() => normBusca(busca).split(/\s+/).filter(Boolean), [busca]);

  const filtrados = useMemo(() => {
    return pedidos.filter(p => {
      if (filtro !== 'todos' && !(catsPorPedido[p.nr_pedido] || []).includes(filtro)) return false;
      if (ocultarConferidos && p.conferido) return false;
      if (termos.length) {
        const idx = indiceBusca[p.nr_pedido];
        if (!idx) return false;
        // com filtro de categoria ativo, só procura nos itens daquela categoria (os que aparecem na tela)
        const texto = `${idx.cab} ${idx.itens.filter(i => filtro === 'todos' || i.cat === filtro).map(i => i.txt).join(' ')}`;
        if (!termos.every(t => texto.includes(t))) return false;
      }
      return true;
    });
  }, [pedidos, filtro, termos, ocultarConferidos, catsPorPedido, indiceBusca]);

  // Itens que aparecem na tela: com filtro ativo, só os da categoria escolhida
  const itensVisiveis = useCallback((nr) => {
    const arr = itensPorPedido[nr] || [];
    return filtro === 'todos' ? arr : arr.filter(i => categoriaDoItem(i) === filtro);
  }, [itensPorPedido, filtro]);

  // Total de carrinhos (soma das quantidades) da lista que está na tela
  const totais = useMemo(() => {
    const porCat = {};
    ORDEM_CATS.forEach(k => { porCat[k] = 0; });
    let total = 0;
    filtrados.forEach(p => {
      (itensPorPedido[p.nr_pedido] || []).forEach(i => {
        const k = categoriaDoItem(i);
        if (filtro !== 'todos' && k !== filtro) return;
        const q = Number(i.qtde || 0);
        total += q;
        porCat[k] = (porCat[k] || 0) + q;
      });
    });
    return { total, porCat };
  }, [filtrados, itensPorPedido, filtro]);

  /* ── Importar planilha ── */
  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setMsg(null);
    setPreview(null);
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const matriz = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });

      if (!matriz.length) {
        setMsg({ text: 'A planilha está vazia.', type: 'error' });
        return;
      }
      const res = agruparPlanilha(matriz);
      if (res.erro) { setMsg({ text: res.erro, type: 'error' }); return; }
      if (!res.grupos.length) { setMsg({ text: 'Nenhum pedido válido encontrado na planilha.', type: 'warning' }); return; }

      // Garante que a lista do sistema está atualizada antes de comparar
      const atuais = await pedidosApi.getPedidos();
      setPedidos(atuais);
      const porNr = new Map(atuais.map(p => [p.nr_pedido, p]));

      const novos = [];
      const alterados = [];
      let iguais = 0;
      res.grupos.forEach(g => {
        const ex = porNr.get(g.nr);
        if (!ex) { novos.push(g); return; }
        const cmp = compararPedido(g, ex);
        if (cmp.changes.length) alterados.push({ g, ex, ...cmp });
        else iguais++;
      });

      // A planilha é a fonte mais atualizada: o que está no sistema e NÃO está mais nela já foi feito.
      const nrsPlanilha = new Set(res.grupos.map(g => String(g.nr).trim()));
      const removidos = atuais.filter(p => !nrsPlanilha.has(String(p.nr_pedido).trim()));
      // Trava de segurança: se sairia mais da metade do sistema, a planilha provavelmente
      // veio incompleta/filtrada — então os removidos NÃO vêm marcados (precisa marcar de propósito).
      const perigo = removidos.length > 0 && removidos.length / Math.max(atuais.length, 1) > 0.5;

      setPreview({ novos, alterados, iguais, removidos, perigo, semNumero: res.semNumero, arquivo: file.name });
      // novos já vêm marcados; alterados você escolhe; removidos vêm marcados (exceto se "perigo")
      setMarcados(new Set([...novos.map(n => n.nr), ...(perigo ? [] : removidos.map(r => r.nr_pedido))]));
    } catch (err) {
      console.error('Erro ao importar planilha:', err);
      setMsg({ text: 'Erro ao ler a planilha. Verifique se é um arquivo .xlsx, .xls ou .csv válido.', type: 'error' });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const toggleMarcado = (nr) => setMarcados(prev => {
    const n = new Set(prev);
    n.has(nr) ? n.delete(nr) : n.add(nr);
    return n;
  });

  const toRow = (g) => ({
    nr_pedido: g.nr,
    cliente: g.cliente || null,
    data_pedido: g.data_pedido,
    data_entrega: g.data_entrega,
    qtde_total: g.qtde_total,
    valor_total: g.valor_total,
    peso_total: g.peso_total,
    linhas: g.linhas,
    assinatura: g.assinatura,
    classificacao: g.classificacao || 'a_classificar',
    observacao: g.observacao || null,
  });
  const toItens = (g) => g.itens.map(i => ({ nr_pedido: g.nr, ...i }));

  const handleConfirmar = async () => {
    if (!preview) return;
    const novos = preview.novos.filter(n => marcados.has(n.nr));
    const alterados = preview.alterados.filter(a => marcados.has(a.g.nr));
    const removidos = (preview.removidos || []).filter(p => marcados.has(p.nr_pedido));
    if (!novos.length && !alterados.length && !removidos.length) {
      setMsg({ text: 'Nada marcado para gravar.', type: 'warning' });
      return;
    }
    if (removidos.length && !confirm(`Excluir ${removidos.length} pedido(s) que não estão mais na planilha (junto com os itens, classificação e observações deles)?\n\nEssa ação não pode ser desfeita.`)) return;
    setSaving(true);
    try {
      if (novos.length) {
        await pedidosApi.insertPedidos(novos.map(toRow));
        await pedidosApi.insertItens(novos.flatMap(toItens));
      }
      for (const a of alterados) {
        await pedidosApi.updatePedido(a.g.nr, a.patch);
        if (a.itensMudaram) {
          await pedidosApi.deleteItens(a.g.nr);
          await pedidosApi.insertItens(toItens(a.g));
        }
      }
      if (removidos.length) await pedidosApi.deletePedidosMany(removidos.map(p => p.nr_pedido));

      // Resumo desta importação: fica salvo para você consultar depois
      const somaQtde = (itens) => itens.reduce((s, i) => s + Number(i.qtde || 0), 0);
      const catsDe = (itens) => {
        const c = {};
        itens.forEach(i => { const k = categoriaDoItem(i); c[k] = round((c[k] || 0) + Number(i.qtde || 0), 2); });
        return c;
      };
      const resumo = {
        arquivo: preview.arquivo,
        novos: novos.length,
        alterados: alterados.length,
        removidos: removidos.length,
        iguais: preview.iguais,
        carrinhos_novos: round(somaQtde(novos.flatMap(g => g.itens)), 2),
        carrinhos_removidos: round(removidos.reduce((s, p) => s + somaQtde(itensPorPedido[p.nr_pedido] || []), 0), 2),
        por_categoria: catsDe(novos.flatMap(g => g.itens)),
        detalhes: {
          novos: novos.map(g => ({ nr: g.nr, cliente: g.cliente || null, entrega: g.data_entrega, carrinhos: round(somaQtde(g.itens), 2), cats: catsDe(g.itens) })),
          alterados: alterados.map(a => ({ nr: a.g.nr, cliente: a.ex.cliente || a.g.cliente || null, mudancas: a.changes.map(c => c.campo) })),
          removidos: removidos.map(p => ({ nr: p.nr_pedido, cliente: p.cliente || null, carrinhos: round(somaQtde(itensPorPedido[p.nr_pedido] || []), 2) })),
        },
      };
      let salvo = null;
      try {
        const r = await pedidosApi.insertImportacao(resumo);
        salvo = Array.isArray(r) ? r[0] : null;
        setHistoricoIndisponivel(false);
      } catch (e) {
        console.warn('Resumo da importação não foi gravado no histórico:', e);
        setHistoricoIndisponivel(true);
      }
      setResumoSel(null);
      setResumoLocal({ ...resumo, id: salvo?.id ?? 'local', created_at: salvo?.created_at || new Date().toISOString() });

      setPreview(null);
      setMarcados(new Set());
      await load();
      carregarHistorico();
      setMsg({ text: `Importação concluída: ${novos.length} pedido(s) novo(s) adicionado(s), ${alterados.length} atualizado(s) e ${removidos.length} excluído(s) (não estavam mais na planilha).`, type: 'success' });
    } catch (err) {
      console.error('Erro ao gravar pedidos:', err);
      setMsg({ text: `Erro ao gravar: ${erroLegivel(err)}. Alguns pedidos podem já ter sido salvos — importe a planilha de novo para conferir (o sistema não duplica).`, type: 'error' });
      await load();
    } finally {
      setSaving(false);
    }
  };

  /* ── Classificação, conferido, observação, exclusão ── */
  const patchLocal = (nr, campos) => setPedidos(prev => prev.map(p => p.nr_pedido === nr ? { ...p, ...campos } : p));

  const toggleConferido = async (p) => {
    patchLocal(p.nr_pedido, { conferido: !p.conferido });
    try { await pedidosApi.updatePedido(p.nr_pedido, { conferido: !p.conferido }); }
    catch { setMsg({ text: 'Erro ao salvar.', type: 'error' }); load(); }
  };

  const excluir = async (p) => {
    if (!confirm(`Excluir o pedido ${p.nr_pedido} (${p.cliente || 'sem cliente'}) com ${p.linhas || 0} item(ns)?\n\nEssa ação não pode ser desfeita.`)) return;
    try {
      await pedidosApi.deletePedido(p.nr_pedido);
      setPedidos(prev => prev.filter(x => x.nr_pedido !== p.nr_pedido));
      if (editando === p.nr_pedido) setEditando(null);
      setMsg({ text: `Pedido ${p.nr_pedido} excluído.`, type: 'success' });
    } catch { setMsg({ text: 'Erro ao excluir o pedido.', type: 'error' }); }
  };

  /* ── Exportar planilhas ── */
  const handleExportModelo = async () => {
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.aoa_to_sheet([COLUNAS_PLANILHA]);
      ws['!cols'] = [12, 20, 14, 32, 50, 8, 12, 10, 16, 36].map(w => ({ wch: w }));
      const info = XLSX.utils.aoa_to_sheet([
        ['Como preencher'],
        ['Uma linha por item do pedido. Pedidos com mais de um item repetem o Nr.Pedido, o cliente e as datas.'],
        ['Datas no formato dd/mm/aaaa. Valores numéricos em Qtde, Vr.Total e Peso Liq.'],
        ['Categoria: coluna só de conferência na exportação. O sistema classifica sozinho (Carga, Comum, Especial ou Compras) pelo código/nome do item.'],
        ['Pedidos que já existem no sistema não são duplicados: o sistema mostra o que mudou antes de gravar.'],
      ]);
      info['!cols'] = [{ wch: 110 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Pedidos');
      XLSX.utils.book_append_sheet(wb, info, 'Instruções');
      XLSX.writeFile(wb, 'modelo-pedidos-novos.xlsx');
    } catch (err) {
      console.error(err);
      setMsg({ text: 'Erro ao gerar o modelo.', type: 'error' });
    }
  };

  const handleExportPedidos = async () => {
    if (!filtrados.length) {
      setMsg({ text: 'Não há pedidos na lista atual para exportar.', type: 'warning' });
      return;
    }
    try {
      const XLSX = await import('xlsx');
      const todos = await pedidosApi.getTodosItens();
      const porPedido = new Map();
      todos.forEach(i => {
        if (!porPedido.has(i.nr_pedido)) porPedido.set(i.nr_pedido, []);
        porPedido.get(i.nr_pedido).push(i);
      });
      const linhas = [COLUNAS_PLANILHA];
      filtrados.forEach(p => {
        // com filtro ativo, exporta só os itens da categoria escolhida
        const itens = (porPedido.get(p.nr_pedido) || [])
          .filter(i => filtro === 'todos' || categoriaDoItem(i) === filtro)
          .sort((a, b) => a.posicao - b.posicao);
        const base = [p.nr_pedido, fmtDateFull(p.data_entrega), fmtDateFull(p.data_pedido), p.cliente || ''];
        if (!itens.length) {
          linhas.push([...base, '', '', '', '', '', p.observacao || '']);
        } else {
          itens.forEach(i => linhas.push([...base, i.descricao || '', Number(i.qtde), Number(i.valor), Number(i.peso), CATEGORIAS[categoriaDoItem(i)].label, p.observacao || '']));
        }
      });
      const ws = XLSX.utils.aoa_to_sheet(linhas);
      ws['!cols'] = [12, 20, 14, 32, 50, 8, 12, 10, 16, 36].map(w => ({ wch: w }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Pedidos');
      XLSX.writeFile(wb, `pedidos-novos${filtro !== 'todos' ? `_${filtro}` : ''}_${todayISO()}.xlsx`);
    } catch (err) {
      console.error(err);
      setMsg({ text: 'Erro ao exportar os pedidos.', type: 'error' });
    }
  };

  /* ─────────────────────────────────────────── */
  const resumoAtual = resumoSel || resumoLocal || historico[0] || null;

  const filtroBtn = (id, label, n) => (
    <button key={id} onClick={() => setFiltro(id)}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${filtro === id ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
      {label} <span className={filtro === id ? 'text-orange-100' : 'text-slate-400'}>{n}</span>
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Pedidos Novos — Carrinhos</h2>
            <p className="text-xs text-slate-500 mt-0.5 max-w-xl">
              Importe a planilha do PCP: o sistema agrupa por Nr.Pedido, mostra o que é novo ou mudou e só grava depois que você confirmar. Cada item é classificado sozinho (Carga, Comum, Especial ou Compras) pelo código ou nome.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={handleExportModelo}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
              📄 Modelo vazio
            </button>
            <button onClick={handleExportPedidos} disabled={loading || !filtrados.length}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition disabled:opacity-50">
              📤 Exportar lista ({filtrados.length})
            </button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileImport} />
            <button onClick={() => fileRef.current?.click()} disabled={importing || loading}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-orange-600 text-white hover:bg-orange-700 transition disabled:opacity-50">
              {importing ? 'Lendo planilha...' : '📥 Importar planilha'}
            </button>
          </div>
        </div>

        {msg && (
          <div className={`px-4 py-3 rounded-xl text-sm font-semibold border ${msgStyles[msg.type] || msgStyles.success}`}>
            {msg.text}
          </div>
        )}
      </div>

      {/* Resumo das importações */}
      <ResumoImportacao
        resumo={resumoAtual}
        historico={historico}
        ehMaisRecente={!resumoSel}
        indisponivel={historicoIndisponivel}
        onSelecionar={(h) => setResumoSel(historico[0] && h.id === historico[0].id ? null : h)}
        onVoltar={() => setResumoSel(null)} />

      {/* Prévia da importação */}
      {preview && (
        <div className="bg-white rounded-2xl border-2 border-orange-300 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-800">Prévia da importação</h3>
              <p className="text-xs text-slate-500 mt-0.5">{preview.arquivo} — nada foi gravado ainda.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">{preview.novos.length} novo(s)</span>
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">{preview.alterados.length} alterado(s)</span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">{preview.iguais} já existente(s), iguais</span>
              {preview.removidos.length > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">{preview.removidos.length} saiu(ram) da planilha</span>
              )}
              {preview.semNumero > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">{preview.semNumero} linha(s) sem Nr.Pedido ignorada(s)</span>
              )}
            </div>
          </div>

          {preview.novos.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-widest text-emerald-700">Novos — serão adicionados</h4>
                <button className="text-xs text-slate-500 hover:text-slate-800 underline"
                  onClick={() => {
                    const todosMarcados = preview.novos.every(n => marcados.has(n.nr));
                    setMarcados(prev => {
                      const n = new Set(prev);
                      preview.novos.forEach(x => todosMarcados ? n.delete(x.nr) : n.add(x.nr));
                      return n;
                    });
                  }}>
                  marcar/desmarcar todos
                </button>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-400 text-left">
                    <tr>
                      <th className="p-2 w-8"></th>
                      <th className="p-2 font-semibold">Pedido / Cliente</th>
                      <th className="p-2 font-semibold">Datas</th>
                      <th className="p-2 font-semibold min-w-[280px]">Itens (qtde × descrição)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.novos.map(n => (
                      <tr key={n.nr} className="border-t border-slate-100 text-slate-700 align-top">
                        <td className="p-2"><input type="checkbox" checked={marcados.has(n.nr)} onChange={() => toggleMarcado(n.nr)} /></td>
                        <td className="p-2">
                          <div className="font-bold text-slate-900">{n.nr}</div>
                          <div className="text-slate-600">{n.cliente || '—'}</div>
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <div className="text-slate-500">Pedido: <span className="font-semibold text-slate-700">{fmtDate(n.data_pedido)}</span></div>
                          <div className="text-slate-500">Entrega: <span className="font-bold text-slate-900">{fmtDate(n.data_entrega)}</span></div>
                        </td>
                        <td className="p-2"><ListaItens itens={n.itens} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {preview.alterados.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-widest text-amber-700 mb-2">
                Já existem, mas mudaram — marque os que quer atualizar
              </h4>
              <div className="space-y-2">
                {preview.alterados.map(a => (
                  <label key={a.g.nr} className="flex items-start gap-3 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-50">
                    <input type="checkbox" className="mt-1" checked={marcados.has(a.g.nr)} onChange={() => toggleMarcado(a.g.nr)} />
                    <div className="text-xs text-slate-700 space-y-1">
                      <div className="font-bold">{a.g.nr} <span className="font-normal text-slate-500">— {a.ex.cliente || a.g.cliente}</span></div>
                      {a.changes.map((c, idx) => (
                        <div key={idx}>
                          <span className="font-semibold">{c.campo}:</span>{' '}
                          <span className="text-slate-400 line-through">{c.de}</span>{' → '}
                          <span className="text-amber-700 font-semibold">{c.para}</span>
                        </div>
                      ))}
                      {a.itensMudaram && (
                        <div className="pt-1">
                          <div className="font-semibold mb-1">Itens na planilha:</div>
                          <ListaItens itens={a.g.itens} />
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {preview.removidos.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-widest text-rose-700">
                  Não estão mais na planilha — serão excluídos
                </h4>
                <button className="text-xs text-slate-500 hover:text-slate-800 underline"
                  onClick={() => {
                    const todos = preview.removidos.every(r => marcados.has(r.nr_pedido));
                    setMarcados(prev => {
                      const n = new Set(prev);
                      preview.removidos.forEach(x => todos ? n.delete(x.nr_pedido) : n.add(x.nr_pedido));
                      return n;
                    });
                  }}>
                  marcar/desmarcar todos
                </button>
              </div>
              {preview.perigo && (
                <div className="mb-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  ⚠️ Sairiam {preview.removidos.length} de {pedidos.length} pedidos do sistema. Confira se a planilha está completa
                  (sem filtro). Por segurança, eles vieram desmarcados.
                </div>
              )}
              <div className="overflow-x-auto border border-rose-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-rose-50 text-rose-400 text-left">
                    <tr>
                      <th className="p-2 w-8"></th>
                      <th className="p-2 font-semibold">Pedido / Cliente</th>
                      <th className="p-2 font-semibold">Entrega</th>
                      <th className="p-2 font-semibold min-w-[280px]">Itens (qtde × descrição)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.removidos.map(r => (
                      <tr key={r.nr_pedido} className="border-t border-slate-100 text-slate-700 align-top">
                        <td className="p-2"><input type="checkbox" checked={marcados.has(r.nr_pedido)} onChange={() => toggleMarcado(r.nr_pedido)} /></td>
                        <td className="p-2">
                          <div className="font-bold text-slate-900">{r.nr_pedido}</div>
                          <div className="text-slate-600">{r.cliente || '—'}</div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {r.conferido && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">conferido</span>}
                            {r.observacao && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">tem observação</span>}
                          </div>
                        </td>
                        <td className="p-2 whitespace-nowrap font-semibold text-slate-900">{fmtDate(r.data_entrega)}</td>
                        <td className="p-2"><ListaItens itens={itensPorPedido[r.nr_pedido]} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {preview.novos.length === 0 && preview.alterados.length === 0 && preview.removidos.length === 0 && (
            <p className="text-sm text-slate-500">Tudo o que está na planilha já existe no sistema, sem alterações.</p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button onClick={() => { setPreview(null); setMarcados(new Set()); }} disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">
              Cancelar
            </button>
            <button onClick={handleConfirmar} disabled={saving || marcados.size === 0}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-40 disabled:cursor-not-allowed">
              {saving ? 'Gravando...' : `✅ Confirmar (${marcados.size})`}
            </button>
          </div>
        </div>
      )}

      {/* Lista */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {filtroBtn('todos', 'Todos', contagem.total)}
            {ORDEM_CATS.map(k => filtroBtn(k, CATEGORIAS[k].label, contagem[k]))}
            <label className="flex items-center gap-1.5 text-xs text-slate-500 ml-auto cursor-pointer">
              <input type="checkbox" checked={ocultarConferidos} onChange={e => setOcultarConferidos(e.target.checked)} />
              ocultar conferidos
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <input type="text" placeholder="Buscar em tudo: pedido, cliente, item, código, data, observação..." value={busca} onChange={e => setBusca(e.target.value)}
                className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
              {busca && (
                <button type="button" onClick={() => setBusca('')} title="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition">✕</button>
              )}
            </div>
            {termos.length > 0 && (
              <span className="text-xs text-slate-500 whitespace-nowrap">{filtrados.length} de {pedidos.length} pedido(s)</span>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Carregando pedidos...</div>
        ) : filtrados.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            {pedidos.length === 0 ? 'Nenhum pedido ainda. Importe a planilha do PCP para começar.' : (termos.length ? 'Nada encontrado para essa busca.' : 'Nenhum pedido neste filtro.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-400 text-left">
                <tr>
                  <th className="p-3 font-semibold">Pedido / Cliente</th>
                  <th className="p-3 font-semibold">Datas</th>
                  <th className="p-3 font-semibold min-w-[320px]">Itens (qtde × descrição)</th>
                  <th className="p-3 font-semibold">Categorias</th>
                  <th className="p-3 font-semibold text-center">Conferido</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(p => {
                  const dias = diasPara(p.data_entrega);
                  const prazo = dias === null ? null
                    : dias < 0 ? { t: `atrasado ${-dias}d`, c: 'bg-rose-50 text-rose-700 border-rose-200' }
                    : dias <= 7 ? { t: dias === 0 ? 'entrega hoje' : `entrega em ${dias}d`, c: 'bg-amber-50 text-amber-700 border-amber-200' }
                    : null;
                  const itensMostrar = itensVisiveis(p.nr_pedido);
                  const totalItens = (itensPorPedido[p.nr_pedido] || []).length;
                  const pesoMostrar = itensMostrar.reduce((s, i) => s + Number(i.peso || 0), 0);
                  const catsMostrar = filtro === 'todos' ? (catsPorPedido[p.nr_pedido] || []) : [filtro];
                  return (
                    <React.Fragment key={p.nr_pedido}>
                      <tr className={`border-t border-slate-100 text-slate-700 align-top ${p.conferido ? 'opacity-60' : ''}`}>
                        <td className="p-3 min-w-[170px]">
                          <div className="font-bold text-sm text-slate-900">{p.nr_pedido}</div>
                          <div className="text-slate-600">{p.cliente || '—'}</div>
                          {p.observacao && (
                            <div className="mt-1.5 inline-block text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">📝 {p.observacao}</div>
                          )}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="text-slate-500">Pedido: <span className="font-semibold text-slate-700">{fmtDate(p.data_pedido)}</span></div>
                          <div className="mt-1 text-slate-500">Entrega: <span className="font-bold text-slate-900">{fmtDate(p.data_entrega)}</span></div>
                          {prazo && <span className={`mt-1.5 inline-block px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${prazo.c}`}>{prazo.t}</span>}
                        </td>
                        <td className="p-3">
                          <ListaItens itens={itensMostrar} termos={termos} />
                          <div className="mt-1.5 text-[11px] text-slate-400">
                            {filtro === 'todos'
                              ? <>{p.linhas} item(ns) · peso total {fmtNum(p.peso_total)}</>
                              : <>{itensMostrar.length} de {totalItens} item(ns) · peso {fmtNum(pesoMostrar)} (filtro: {CATEGORIAS[filtro].label})</>}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {catsMostrar.map(k => (
                              <span key={k} className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${CATEGORIAS[k].cls}`}>{CATEGORIAS[k].label}</span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 text-center"><input type="checkbox" checked={!!p.conferido} onChange={() => toggleConferido(p)} /></td>
                        <td className="p-3 whitespace-nowrap text-right">
                          <div className="inline-flex flex-col gap-1.5">
                            <button onClick={() => setEditando(editando === p.nr_pedido ? null : p.nr_pedido)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition">
                              ✏️ Editar
                            </button>
                            <button onClick={() => excluir(p)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition">
                              🗑️ Excluir
                            </button>
                          </div>
                        </td>
                      </tr>
                      {editando === p.nr_pedido && (
                        <tr><td colSpan={6} className="p-0">
                          <EditarPedido p={p}
                            onCancelar={() => setEditando(null)}
                            onErro={(t) => setMsg({ text: t, type: 'error' })}
                            onSalvo={(patch) => {
                              patchLocal(p.nr_pedido, patch);
                              setEditando(null);
                              setMsg({ text: `Pedido ${p.nr_pedido} atualizado.`, type: 'success' });
                              load(true);
                            }} />
                        </td></tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rodapé: total de carrinhos */}
        {!loading && filtrados.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 rounded-b-2xl px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="font-bold text-slate-800 text-sm">
              Total de carrinhos{filtro !== 'todos' ? ` (${CATEGORIAS[filtro].label})` : ''}:{' '}
              <span className="text-orange-600 text-base">{fmtNum(totais.total)}</span>
            </div>
            {filtro === 'todos' && ORDEM_CATS.map(k => totais.porCat[k] > 0 && (
              <span key={k} className={`px-2 py-1 rounded border text-[11px] font-bold ${CATEGORIAS[k].cls}`}>
                {CATEGORIAS[k].label}: {fmtNum(totais.porCat[k])}
              </span>
            ))}
            <span className="text-slate-400 ml-auto">em {filtrados.length} pedido(s)</span>
          </div>
        )}
      </div>
    </div>
  );
}
