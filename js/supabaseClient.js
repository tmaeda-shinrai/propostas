/* supabaseClient.js — cria o cliente Supabase a partir do config.js.
 * Expõe window.sb (cliente) e window.SUPA_CONFIGURED (booleano). */
(() => {
  'use strict';
  const cfg = window.APP_CONFIG || {};
  const ok =
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.startsWith('COLE_AQUI') &&
    !cfg.SUPABASE_ANON_KEY.startsWith('COLE_AQUI');

  window.SUPA_CONFIGURED = !!ok;

  if (!ok) {
    window.sb = null;
    console.warn('[Propostas] Supabase ainda não configurado — edite js/config.js.');
    return;
  }

  // `supabase` é o global vindo de vendor/supabase.js (build UMD)
  window.sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,      // mantém a sessão mesmo após fechar o app
      autoRefreshToken: true,
      detectSessionInUrl: true,  // necessário p/ confirmação de e-mail / magic redirects
    },
  });
})();
