/* app.js — lógica de interface do Controle de Propostas. */
window.App = (() => {
  'use strict';

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  const state = {
    propostas: [],
    filtro: 'todos',     // 'todos' | status
    busca: '',
    view: 'lista',       // 'lista' | 'kanban'
    editId: null,
    started: false,
    relDe: '',           // filtro de período (Relatórios) — por data_contato
    relAte: '',
  };

  /* ---------- Utilidades ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function fmtData(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  function fmtMoney(v) {
    return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const corStatus = s => Api.STATUS_COR[s] || 'var(--muted)';

  /* ---------- Toast e Modal ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }
  function confirmar(msg) {
    return new Promise(resolve => {
      const modal = $('#modal-confirm');
      $('#modal-msg').textContent = msg;
      modal.hidden = false;
      const close = val => { modal.hidden = true; ok.onclick = cancel.onclick = null; resolve(val); };
      const ok = $('#modal-ok'), cancel = $('#modal-cancel');
      ok.onclick = () => close(true);
      cancel.onclick = () => close(false);
    });
  }

  /* ---------- Navegação por abas ---------- */
  function activateTab(tab) {
    $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${tab}`));
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (tab === 'followups') renderFollowups();
    if (tab === 'relatorios') renderRelatorios();
    if (tab === 'dados') renderDados();
  }

  /* ====================================================================
     PROPOSTAS — lista, Kanban, filtros
     ==================================================================== */
  function buscaOK(p) {
    if (!state.busca) return true;
    const q = state.busca.toLowerCase();
    return `${p.negocio || ''} ${p.instagram || ''}`.toLowerCase().includes(q);
  }
  function filtradas() {
    return state.propostas.filter(p =>
      buscaOK(p) && (state.filtro === 'todos' || p.status === state.filtro)
    );
  }

  function renderChips() {
    const cont = $('#filtro-status');
    const total = state.propostas.length;
    const cont0 = s => state.propostas.filter(p => p.status === s).length;
    const chip = (val, lbl, n) =>
      `<button class="chip ${state.filtro === val ? 'active' : ''}" data-filtro="${esc(val)}">${esc(lbl)}<span class="chip-n">${n}</span></button>`;
    cont.innerHTML =
      chip('todos', 'Todos', total) +
      Api.STATUS.map(s => chip(s, s, cont0(s))).join('');
  }

  function followInfo(p) {
    if (!p.proximo_follow) return null;
    const d = p.proximo_follow.slice(0, 10), hoje = hojeISO();
    if (d < hoje) return { cls: 'atrasado', txt: `Follow-up atrasado: ${fmtData(d)}` };
    if (d === hoje) return { cls: 'hoje', txt: 'Follow-up hoje' };
    return { cls: '', txt: `Follow-up: ${fmtData(d)}` };
  }

  function propItemHTML(p) {
    const fi = followInfo(p);
    const meta = [];
    if (p.instagram) meta.push(esc(p.instagram));
    if (p.seguidores != null) meta.push(`${Number(p.seguidores).toLocaleString('pt-BR')} seg.`);
    if (Number(p.mrr) > 0) meta.push(`<span class="mrr">${fmtMoney(p.mrr)}</span>`);
    return `
      <div class="prop-item">
        <span class="prop-bar" style="background:${corStatus(p.status)}"></span>
        <div class="prop-main">
          <div class="prop-top">
            <span class="prop-nome">${esc(p.negocio)}</span>
            <span class="badge" style="background:${corStatus(p.status)}">${esc(p.status)}</span>
          </div>
          ${meta.length ? `<div class="prop-meta">${meta.join('<span>·</span>')}</div>` : ''}
          ${fi ? `<div class="prop-follow ${fi.cls}">${esc(fi.txt)}</div>` : ''}
        </div>
        <div class="prop-acoes">
          <button data-act="edit" data-id="${p.id}" title="Editar">✏️</button>
          <button data-act="del" data-id="${p.id}" title="Excluir">🗑️</button>
        </div>
      </div>`;
  }

  function renderLista() {
    const el = $('#lista-propostas');
    const regs = filtradas();
    el.innerHTML = regs.length
      ? regs.map(propItemHTML).join('')
      : `<p class="empty">${state.propostas.length ? 'Nenhuma proposta com esse filtro.' : 'Nenhuma proposta ainda. Toque em “+ Nova”.'}</p>`;
  }

  function renderKanban() {
    const el = $('#kanban');
    const visiveis = state.propostas.filter(buscaOK);
    el.innerHTML = Api.STATUS.map(s => {
      const cards = visiveis.filter(p => p.status === s);
      const idx = Api.STATUS.indexOf(s);
      const cardsHTML = cards.map(p => `
        <div class="kan-card">
          <div class="kc-nome">${esc(p.negocio)}</div>
          <div class="kc-sub">${p.instagram ? esc(p.instagram) + ' · ' : ''}${Number(p.mrr) > 0 ? `<span class="kc-mrr">${fmtMoney(p.mrr)}</span>` : '—'}</div>
          <div class="kan-actions">
            <button data-move="back" data-id="${p.id}" title="Etapa anterior" ${idx === 0 ? 'disabled' : ''}>◀</button>
            <button class="kc-edit" data-act="edit" data-id="${p.id}" title="Editar">✏️</button>
            <button data-move="fwd" data-id="${p.id}" title="Próxima etapa" ${idx === Api.STATUS.length - 1 ? 'disabled' : ''}>▶</button>
          </div>
        </div>`).join('') || '<p class="empty" style="padding:8px;font-size:.8rem">—</p>';
      return `
        <div class="kan-col">
          <div class="kan-head">
            <span class="kan-title"><span class="kan-dot" style="background:${corStatus(s)}"></span>${esc(s)}</span>
            <span class="kan-count">${cards.length}</span>
          </div>
          <div class="kan-cards">${cardsHTML}</div>
        </div>`;
    }).join('');
  }

  function renderPropostas() {
    renderChips();
    const kanban = state.view === 'kanban';
    $('#lista-propostas').hidden = kanban;
    $('#kanban').hidden = !kanban;
    $('#filtro-status').hidden = kanban;
    $('#panel-propostas').classList.toggle('kanban-mode', kanban);
    $('#btn-toggle-view').textContent = kanban ? '≡ Lista' : '▦ Kanban';
    if (kanban) renderKanban(); else renderLista();
  }

  async function moverStatus(id, dir) {
    const p = state.propostas.find(x => x.id === id);
    if (!p) return;
    const idx = Api.STATUS.indexOf(p.status);
    const novo = Api.STATUS[idx + (dir === 'fwd' ? 1 : -1)];
    if (!novo) return;
    try {
      await Api.setStatus(id, novo);
      p.status = novo;
      renderPropostas();
    } catch (err) { console.error(err); toast('Erro ao mover'); }
  }

  /* ====================================================================
     FORMULÁRIO (sheet)
     ==================================================================== */
  function preencherSelectStatus() {
    $('#p-status').innerHTML = Api.STATUS.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
  }
  function preencherDatalists() {
    const uniq = campo => [...new Set(state.propostas.map(p => p[campo]).filter(Boolean))].sort();
    const fill = (id, vals) => { $(id).innerHTML = vals.map(v => `<option value="${esc(v)}">`).join(''); };
    fill('#dl-usa', uniq('usa_hoje'));
    fill('#dl-origem', uniq('origem'));
    fill('#dl-canal', uniq('canal'));
  }

  function abrirForm(id) {
    state.editId = id || null;
    preencherDatalists();
    const p = id ? state.propostas.find(x => x.id === id) : null;
    $('#form-title').textContent = p ? 'Editar proposta' : 'Nova proposta';
    $('#p-id').value = p ? p.id : '';
    $('#p-negocio').value = p?.negocio || '';
    $('#p-instagram').value = p?.instagram || '';
    $('#p-seguidores').value = p?.seguidores ?? '';
    $('#p-whatsapp').value = p?.whatsapp || '';
    $('#p-usa').value = p?.usa_hoje || '';
    $('#p-origem').value = p?.origem || '';
    $('#p-canal').value = p?.canal || '';
    $('#p-status').value = p?.status || 'A contatar';
    $('#p-demo').checked = !!p?.demo_enviado;
    $('#p-data-contato').value = p?.data_contato?.slice(0, 10) || '';
    $('#p-proximo').value = p?.proximo_follow?.slice(0, 10) || '';
    $('#p-trial').value = p?.inicio_trial?.slice(0, 10) || '';
    $('#p-pagante').value = p?.virou_pagante?.slice(0, 10) || '';
    $('#p-mrr').value = (p && Number(p.mrr) > 0) ? p.mrr : '';
    $('#p-obs').value = p?.observacoes || '';
    $('#sheet').hidden = false;
    $('#p-negocio').focus();
  }
  function fecharForm() { $('#sheet').hidden = true; state.editId = null; }

  function lerForm() {
    return {
      negocio: $('#p-negocio').value,
      instagram: $('#p-instagram').value,
      seguidores: $('#p-seguidores').value,
      whatsapp: $('#p-whatsapp').value,
      usa_hoje: $('#p-usa').value,
      origem: $('#p-origem').value,
      canal: $('#p-canal').value,
      status: $('#p-status').value,
      demo_enviado: $('#p-demo').checked,
      data_contato: $('#p-data-contato').value,
      proximo_follow: $('#p-proximo').value,
      inicio_trial: $('#p-trial').value,
      virou_pagante: $('#p-pagante').value,
      mrr: $('#p-mrr').value,
      observacoes: $('#p-obs').value,
    };
  }

  async function onFormSubmit(e) {
    e.preventDefault();
    const dados = lerForm();
    if (!dados.negocio.trim()) { toast('Informe o nome do negócio'); return; }
    $('#btn-salvar').disabled = true;
    try {
      if (state.editId) {
        const row = await Api.update(state.editId, dados);
        const i = state.propostas.findIndex(x => x.id === state.editId);
        if (i >= 0) state.propostas[i] = row;
        toast('Proposta atualizada');
      } else {
        const row = await Api.add(dados);
        state.propostas.unshift(row);
        toast('Proposta adicionada');
      }
      fecharForm();
      renderPropostas();
    } catch (err) {
      console.error(err);
      toast('Erro ao salvar. Verifique a conexão.');
    } finally {
      $('#btn-salvar').disabled = false;
    }
  }

  async function excluirProposta(id) {
    if (!(await confirmar('Excluir esta proposta?'))) return;
    try {
      await Api.remove(id);
      state.propostas = state.propostas.filter(x => x.id !== id);
      toast('Proposta excluída');
      renderPropostas();
    } catch (err) { console.error(err); toast('Erro ao excluir'); }
  }

  /* ====================================================================
     FOLLOW-UPS
     ==================================================================== */
  function renderFollowups() {
    const el = $('#lista-followups');
    const hoje = hojeISO();
    const em7 = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
    const comFollow = state.propostas
      .filter(p => p.proximo_follow)
      .map(p => ({ ...p, _d: p.proximo_follow.slice(0, 10) }))
      .sort((a, b) => a._d.localeCompare(b._d));

    if (!comFollow.length) {
      el.innerHTML = '<p class="empty">Nenhum follow-up agendado. Defina “Próximo follow-up” em uma proposta.</p>';
      return;
    }

    const grupos = [
      { key: 'atrasados', titulo: 'Atrasados', cls: 'atrasados', test: d => d < hoje },
      { key: 'hoje', titulo: 'Hoje', cls: '', test: d => d === hoje },
      { key: 'sete', titulo: 'Próximos 7 dias', cls: '', test: d => d > hoje && d <= em7 },
      { key: 'depois', titulo: 'Depois', cls: '', test: d => d > em7 },
    ];
    let html = '';
    for (const g of grupos) {
      const itens = comFollow.filter(p => g.test(p._d));
      if (!itens.length) continue;
      html += `<div class="fu-grupo ${g.cls}">${g.titulo} (${itens.length})</div>`;
      html += itens.map(p => {
        const atrasado = p._d < hoje;
        return `
          <div class="fu-item ${atrasado ? 'atrasado' : ''}" data-id="${p.id}">
            <span class="prop-bar" style="background:${corStatus(p.status)}"></span>
            <div class="fu-main">
              <div class="fu-nome">${esc(p.negocio)}</div>
              <div class="fu-data ${atrasado ? 'atrasado' : ''}">${fmtData(p._d)} · ${esc(p.status)}</div>
            </div>
            <span class="badge" style="background:${corStatus(p.status)}">${esc(p.status)}</span>
          </div>`;
      }).join('');
    }
    el.innerHTML = html;
  }

  /* ====================================================================
     RELATÓRIOS
     ==================================================================== */
  // Propostas dentro do período selecionado (por Data 1º contato).
  // Sem período definido → todas. Com período → exclui as sem data de contato.
  function relFiltradas() {
    if (!state.relDe && !state.relAte) return state.propostas;
    return state.propostas.filter(p => {
      const d = p.data_contato ? p.data_contato.slice(0, 10) : null;
      if (!d) return false;
      if (state.relDe && d < state.relDe) return false;
      if (state.relAte && d > state.relAte) return false;
      return true;
    });
  }

  function marcarPreset(preset) {
    $$('.rel-presets .chip').forEach(c => c.classList.toggle('active', c.dataset.preset === preset));
  }

  function aplicarPreset(preset) {
    const hoje = new Date();
    if (preset === 'tudo') {
      state.relDe = ''; state.relAte = '';
    } else if (preset === 'mes') {
      const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      const fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
      state.relDe = isoLocal(ini); state.relAte = isoLocal(fim);
    } else if (preset === '30') {
      const ini = new Date(); ini.setDate(ini.getDate() - 29);
      state.relDe = isoLocal(ini); state.relAte = isoLocal(hoje);
    }
    $('#rel-de').value = state.relDe;
    $('#rel-ate').value = state.relAte;
    marcarPreset(preset);
    renderRelatorios();
  }
  function isoLocal(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

  function descricaoPeriodo() {
    if (state.relDe && state.relAte) return `${fmtData(state.relDe)} a ${fmtData(state.relAte)}`;
    if (state.relDe) return `a partir de ${fmtData(state.relDe)}`;
    if (state.relAte) return `até ${fmtData(state.relAte)}`;
    return 'todo o período';
  }

  function renderRelatorios() {
    const regs = relFiltradas();
    const semData = (state.relDe || state.relAte)
      ? state.propostas.filter(p => !p.data_contato).length : 0;
    $('#rel-periodo-info').textContent =
      `${regs.length} proposta(s) em ${descricaoPeriodo()}` +
      (semData ? ` · ${semData} sem data de contato (fora do filtro)` : '');

    const total = regs.length;
    const porStatus = s => regs.filter(p => p.status === s).length;
    const max = Math.max(1, ...Api.STATUS.map(porStatus));
    $('#rel-funil').innerHTML = total
      ? Api.STATUS.map(s => {
          const n = porStatus(s);
          return `
            <div class="rel-row">
              <span class="rel-dot" style="background:${corStatus(s)}"></span>
              <div class="rel-cell">
                <div class="rel-line"><span class="rel-nome">${esc(s)}</span><span class="rel-val">${n}</span></div>
                <div class="rel-bar-wrap"><div class="rel-bar-fill" style="width:${(n / max * 100).toFixed(1)}%;background:${corStatus(s)}"></div></div>
              </div>
            </div>`;
        }).join('')
      : '<p class="empty">Sem dados ainda.</p>';

    const pagantes = regs.filter(p => p.status === 'Pagante');
    const mrrAtivo = pagantes.reduce((s, p) => s + (Number(p.mrr) || 0), 0);
    const conv = total ? (pagantes.length / total * 100) : 0;
    $('#rel-indicadores').innerHTML = `
      <div class="stat-box"><div class="stat-num">${total}</div><div class="stat-lbl">Propostas</div></div>
      <div class="stat-box"><div class="stat-num">${pagantes.length}</div><div class="stat-lbl">Pagantes</div></div>
      <div class="stat-box"><div class="stat-num">${fmtMoney(mrrAtivo)}</div><div class="stat-lbl">MRR ativo</div></div>
      <div class="stat-box"><div class="stat-num">${conv.toFixed(0)}%</div><div class="stat-lbl">Conversão</div></div>`;
  }

  /* ====================================================================
     DADOS — backup / importar / stats
     ==================================================================== */
  function renderDados() {
    const total = state.propostas.length;
    const pagantes = state.propostas.filter(p => p.status === 'Pagante').length;
    const mrr = state.propostas.filter(p => p.status === 'Pagante').reduce((s, p) => s + (Number(p.mrr) || 0), 0);
    const followAtrasado = state.propostas.filter(p => p.proximo_follow && p.proximo_follow.slice(0, 10) < hojeISO()).length;
    $('#dados-stats').innerHTML = `
      <div class="stat-box"><div class="stat-num">${total}</div><div class="stat-lbl">Propostas</div></div>
      <div class="stat-box"><div class="stat-num">${pagantes}</div><div class="stat-lbl">Pagantes</div></div>
      <div class="stat-box"><div class="stat-num">${fmtMoney(mrr)}</div><div class="stat-lbl">MRR ativo</div></div>
      <div class="stat-box"><div class="stat-num">${followAtrasado}</div><div class="stat-lbl">Follow-ups atrasados</div></div>`;
  }

  function baixar(conteudo, nome, tipo) {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportarJSON() {
    if (!state.propostas.length) { toast('Nada para exportar'); return; }
    const payload = { app: 'propostas', versao: 1, exportado_em: new Date().toISOString(), propostas: state.propostas };
    baixar(JSON.stringify(payload, null, 2), `propostas-${hojeISO()}.json`, 'application/json');
    toast('Backup exportado');
  }

  async function importarJSON(file) {
    if (!file) return;
    try {
      const texto = await file.text();
      const dados = JSON.parse(texto);
      const linhas = Array.isArray(dados) ? dados : (dados.propostas || []);
      if (!linhas.length) { $('#import-info').textContent = 'Arquivo sem propostas.'; return; }
      if (!(await confirmar(`Importar ${linhas.length} proposta(s)? Elas serão adicionadas à sua conta.`))) {
        $('#file-import').value = ''; return;
      }
      const n = await Api.insertMany(linhas);
      await refreshAll();
      $('#import-info').textContent = `${n} proposta(s) importada(s).`;
      toast('Importação concluída');
    } catch (err) {
      console.error(err);
      $('#import-info').textContent = 'Arquivo inválido.';
      toast('Falha ao importar');
    } finally {
      $('#file-import').value = '';
    }
  }

  function exportarCSV() {
    const regs = relFiltradas();
    if (!regs.length) { toast('Nada para exportar'); return; }
    const head = ['Negócio', '@Instagram', 'Seguidores', 'WhatsApp/Tel', 'O que usa hoje', 'Origem',
      'Data 1º contato', 'Canal', 'Demo enviado', 'Status', 'Próximo follow-up', 'Início trial',
      'Virou pagante', 'MRR (R$)', 'Observações'];
    const linhas = regs.map(p => [
      p.negocio, p.instagram, p.seguidores, p.whatsapp, p.usa_hoje, p.origem,
      fmtData(p.data_contato), p.canal, p.demo_enviado ? 'Sim' : 'Não', p.status,
      fmtData(p.proximo_follow), fmtData(p.inicio_trial), fmtData(p.virou_pagante),
      (Number(p.mrr) || 0).toFixed(2).replace('.', ','), p.observacoes,
    ]);
    const csv = [head, ...linhas]
      .map(row => row.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');
    baixar('﻿' + csv, `propostas-${hojeISO()}.csv`, 'text/csv;charset=utf-8');
    toast('CSV exportado');
  }

  async function limparTudo() {
    if (!(await confirmar('Apagar TODAS as propostas? Esta ação não pode ser desfeita.'))) return;
    try {
      await Api.removeAll();
      state.propostas = [];
      toast('Tudo apagado');
      renderPropostas(); renderDados();
    } catch (err) { console.error(err); toast('Erro ao apagar'); }
  }

  /* ====================================================================
     CARGA / EVENTOS
     ==================================================================== */
  async function refreshAll() {
    try {
      state.propostas = await Api.list();
    } catch (err) {
      console.error(err);
      toast('Erro ao carregar dados');
      state.propostas = [];
    }
    renderPropostas();
  }

  function wire() {
    preencherSelectStatus();

    // navegação
    $('#app-nav').addEventListener('click', e => {
      const b = e.target.closest('.tab');
      if (b) activateTab(b.dataset.tab);
    });

    // toolbar
    $('#busca').addEventListener('input', e => { state.busca = e.target.value.trim(); renderPropostas(); });
    $('#btn-toggle-view').addEventListener('click', () => {
      state.view = state.view === 'lista' ? 'kanban' : 'lista';
      renderPropostas();
    });
    $('#btn-nova').addEventListener('click', () => abrirForm(null));
    $('#filtro-status').addEventListener('click', e => {
      const c = e.target.closest('.chip');
      if (!c) return;
      state.filtro = c.dataset.filtro;
      renderPropostas();
    });

    // lista
    $('#lista-propostas').addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      if (btn.dataset.act === 'edit') abrirForm(id);
      else excluirProposta(id);
    });

    // kanban
    $('#kanban').addEventListener('click', e => {
      const mv = e.target.closest('button[data-move]');
      if (mv) { moverStatus(Number(mv.dataset.id), mv.dataset.move); return; }
      const ed = e.target.closest('button[data-act="edit"]');
      if (ed) abrirForm(Number(ed.dataset.id));
    });

    // follow-ups
    $('#lista-followups').addEventListener('click', e => {
      const item = e.target.closest('.fu-item');
      if (item) abrirForm(Number(item.dataset.id));
    });

    // formulário
    $('#form-proposta').addEventListener('submit', onFormSubmit);
    $('#btn-cancelar').addEventListener('click', fecharForm);
    $('#btn-fechar-form').addEventListener('click', fecharForm);
    $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') fecharForm(); });

    // relatórios — filtro de período
    $('#rel-de').addEventListener('change', e => { state.relDe = e.target.value; marcarPreset(null); renderRelatorios(); });
    $('#rel-ate').addEventListener('change', e => { state.relAte = e.target.value; marcarPreset(null); renderRelatorios(); });
    $('.rel-presets').addEventListener('click', e => {
      const b = e.target.closest('button[data-preset]');
      if (b) aplicarPreset(b.dataset.preset);
    });

    // relatórios / dados
    $('#btn-export-csv').addEventListener('click', exportarCSV);
    $('#btn-export-json').addEventListener('click', exportarJSON);
    $('#file-import').addEventListener('change', e => importarJSON(e.target.files[0]));
    $('#btn-limpar').addEventListener('click', limparTudo);
    $('#btn-logout').addEventListener('click', () => document.dispatchEvent(new Event('app:logout')));
  }

  /* ---------- API pública (chamada por auth.js) ---------- */
  function start() {
    if (state.started) return;
    wire();
    state.started = true;
  }
  function onLogin(user) {
    $('#app-header').hidden = false;
    $('#conta-email').textContent = user?.email || '—';
    state.busca = ''; $('#busca').value = '';
    refreshAll();
  }

  // Service worker (PWA / offline do app shell) — registra em todo carregamento.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch(err => console.warn('SW falhou', err));
    });
  }

  return { start, onLogin };
})();
