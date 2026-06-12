/* auth.js — autenticação por e-mail/senha (Supabase Auth).
 * Controla a troca entre a tela de login e o app. */
(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);

  let modo = 'login';   // 'login' | 'signup'
  let appIniciado = false;

  function mostrarErro(msg) {
    const el = $('#login-error');
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function setBusy(busy) {
    $('#btn-login').disabled = busy;
    $('#btn-login').textContent = busy
      ? 'Aguarde…'
      : (modo === 'login' ? 'Entrar' : 'Criar conta');
  }

  function aplicarModo() {
    mostrarErro('');
    $('#login-title').textContent = modo === 'login' ? 'Entrar' : 'Criar conta';
    $('#btn-login').textContent = modo === 'login' ? 'Entrar' : 'Criar conta';
    $('#login-switch-text').innerHTML = modo === 'login'
      ? 'Não tem conta? <button type="button" id="btn-switch-mode" class="linklike">Criar conta</button>'
      : 'Já tem conta? <button type="button" id="btn-switch-mode" class="linklike">Entrar</button>';
    $('#btn-switch-mode').addEventListener('click', () => {
      modo = modo === 'login' ? 'signup' : 'login';
      aplicarModo();
    });
  }

  async function onSubmit(e) {
    e.preventDefault();
    mostrarErro('');
    const email = $('#login-email').value.trim();
    const senha = $('#login-senha').value;
    if (!email || !senha) { mostrarErro('Preencha e-mail e senha.'); return; }
    if (modo === 'signup' && senha.length < 6) {
      mostrarErro('A senha deve ter ao menos 6 caracteres.'); return;
    }
    setBusy(true);
    try {
      if (modo === 'login') {
        const { error } = await window.sb.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        // onAuthStateChange cuida de mostrar o app
      } else {
        const { data, error } = await window.sb.auth.signUp({ email, password: senha });
        if (error) throw error;
        if (data.session) {
          // login automático (confirmação de e-mail desativada)
        } else {
          mostrarErro('');
          $('#login-info').hidden = false;
          $('#login-info').textContent =
            'Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.';
          modo = 'login';
          aplicarModo();
        }
      }
    } catch (err) {
      mostrarErro(traduzErro(err));
    } finally {
      setBusy(false);
    }
  }

  function traduzErro(err) {
    const m = String(err?.message || err || '').toLowerCase();
    if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
    if (m.includes('already registered')) return 'Este e-mail já está cadastrado. Faça login.';
    if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
    if (m.includes('rate limit')) return 'Muitas tentativas. Aguarde um momento.';
    if (m.includes('password')) return 'Senha inválida (mínimo 6 caracteres).';
    return err?.message || 'Não foi possível concluir. Tente novamente.';
  }

  async function logout() {
    await window.sb.auth.signOut();
  }

  function mostrarLogin() {
    $('#loading').hidden = true;
    $('#screen-login').hidden = false;
    $('#app').hidden = true;
    $('#app-nav').hidden = true;
    $('#login-senha').value = '';
  }

  async function mostrarApp(user) {
    $('#loading').hidden = true;
    $('#screen-login').hidden = true;
    $('#app').hidden = false;
    $('#app-nav').hidden = false;
    if (!appIniciado) { App.start(); appIniciado = true; }
    App.onLogin(user);
  }

  function init() {
    // sem credenciais: instrui a configurar
    if (!window.SUPA_CONFIGURED) {
      $('#loading').hidden = true;
      $('#screen-login').hidden = false;
      $('#form-login').hidden = true;
      $('#login-switch-text').hidden = true;
      $('#login-info').hidden = false;
      $('#login-info').classList.add('warn');
      $('#login-info').innerHTML =
        'Supabase ainda não configurado. Edite <code>js/config.js</code> com a URL e a chave anon do seu projeto (veja o README).';
      return;
    }

    aplicarModo();
    $('#form-login').addEventListener('submit', onSubmit);
    document.addEventListener('app:logout', logout);

    window.sb.auth.onAuthStateChange((_event, session) => {
      $('#login-info').hidden = true;
      if (session?.user) mostrarApp(session.user);
      else mostrarLogin();
    });

    // estado inicial
    window.sb.auth.getSession().then(({ data }) => {
      if (data.session?.user) mostrarApp(data.session.user);
      else mostrarLogin();
    });
  }

  window.Auth = { init, logout };
  document.addEventListener('DOMContentLoaded', init);
})();
