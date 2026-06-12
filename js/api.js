/* api.js — camada de dados sobre o Supabase (tabela public.propostas).
 * Funções finas e assíncronas; a UI (app.js) cuida de cache e agregações. */
const Api = (() => {
  'use strict';

  // Status na ordem do funil — usado em selects, Kanban e relatórios.
  const STATUS = [
    'A contatar',
    'Contatado',
    'Respondeu',
    'Em teste (trial)',
    'Pagante',
    'Sem interesse',
    'Sem resposta',
  ];

  // Cor de cada etapa (badges / Kanban / barras).
  const STATUS_COR = {
    'A contatar':       '#64748b',
    'Contatado':        '#2563eb',
    'Respondeu':        '#0891b2',
    'Em teste (trial)': '#f59e0b',
    'Pagante':          '#16a34a',
    'Sem interesse':    '#dc2626',
    'Sem resposta':     '#a855f7',
  };

  // Colunas editáveis (o que enviamos em insert/update).
  const CAMPOS = [
    'negocio', 'instagram', 'seguidores', 'whatsapp', 'usa_hoje', 'origem',
    'data_contato', 'canal', 'demo_enviado', 'status', 'proximo_follow',
    'inicio_trial', 'virou_pagante', 'mrr', 'observacoes',
  ];

  const TABLE = 'propostas';
  const sb = () => window.sb;

  // Normaliza o objeto vindo do formulário para o formato do Postgres.
  function normalizar(p) {
    const out = {};
    for (const k of CAMPOS) out[k] = p[k];
    out.negocio = (p.negocio || '').trim();
    out.instagram = txt(p.instagram);
    out.whatsapp = txt(p.whatsapp);
    out.usa_hoje = txt(p.usa_hoje);
    out.origem = txt(p.origem);
    out.canal = txt(p.canal);
    out.observacoes = txt(p.observacoes);
    out.status = STATUS.includes(p.status) ? p.status : 'A contatar';
    out.demo_enviado = !!p.demo_enviado;
    out.seguidores = numInt(p.seguidores);
    out.mrr = numFloat(p.mrr);
    out.data_contato = data(p.data_contato);
    out.proximo_follow = data(p.proximo_follow);
    out.inicio_trial = data(p.inicio_trial);
    out.virou_pagante = data(p.virou_pagante);
    return out;
  }
  const txt = v => { const s = (v ?? '').toString().trim(); return s ? s : null; };
  const data = v => (v ? v : null);
  const numInt = v => (v === '' || v == null ? null : (Number.isFinite(+v) ? Math.trunc(+v) : null));
  const numFloat = v => (v === '' || v == null ? 0 : (Number.isFinite(+v) ? +v : 0));

  /* ---------- Leitura ---------- */
  async function list() {
    const { data: rows, error } = await sb()
      .from(TABLE).select('*')
      .order('atualizado_em', { ascending: false });
    if (error) throw error;
    return rows || [];
  }
  async function get(id) {
    const { data: row, error } = await sb()
      .from(TABLE).select('*').eq('id', id).single();
    if (error) throw error;
    return row;
  }

  /* ---------- Escrita ---------- */
  async function add(p) {
    const { data: row, error } = await sb()
      .from(TABLE).insert(normalizar(p)).select().single();
    if (error) throw error;
    return row;
  }
  async function update(id, p) {
    const { data: row, error } = await sb()
      .from(TABLE).update(normalizar(p)).eq('id', id).select().single();
    if (error) throw error;
    return row;
  }
  async function setStatus(id, status) {
    const novo = STATUS.includes(status) ? status : 'A contatar';
    const { error } = await sb().from(TABLE).update({ status: novo }).eq('id', id);
    if (error) throw error;
  }
  async function remove(id) {
    const { error } = await sb().from(TABLE).delete().eq('id', id);
    if (error) throw error;
  }
  async function removeAll() {
    // RLS garante que só apaga as do próprio usuário; filtro id>0 cobre todas.
    const { error } = await sb().from(TABLE).delete().gt('id', 0);
    if (error) throw error;
  }

  /* ---------- Backup ---------- */
  // Insere várias linhas (import). Remove campos gerados pelo banco.
  async function insertMany(rows) {
    if (!rows.length) return 0;
    const limpos = rows.map(r => {
      const o = normalizar(r);
      return o;
    });
    const { error } = await sb().from(TABLE).insert(limpos);
    if (error) throw error;
    return limpos.length;
  }

  return {
    STATUS, STATUS_COR, CAMPOS,
    list, get, add, update, setStatus, remove, removeAll, insertMany,
  };
})();
