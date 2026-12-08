import { supabase } from '../lib/supabase';
import { mensagem, erroPT, AVISO_BANCO } from '../lib/util';

const destinoSeguro = () => {
  const n = new URLSearchParams(location.search).get('next');
  return n && n.startsWith('/') && !n.startsWith('//') ? n : '/meus-atletas/';
};

export function iniciarLogin() {
  const f = document.getElementById('form-login') as HTMLFormElement;
  const st = f.querySelector('.status');
  if (!supabase) { mensagem(st, AVISO_BANCO, true); return; }
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    const { error } = await supabase!.auth.signInWithPassword({ email: String(d.get('email')).trim(), password: String(d.get('senha')) });
    if (error) mensagem(st, erroPT(error), true);
    else location.href = destinoSeguro();
  });
  document.getElementById('esqueci')?.addEventListener('click', async () => {
    const email = String(new FormData(f).get('email') ?? '').trim();
    if (!email) { mensagem(st, 'Digite seu e-mail no campo acima e clique de novo.', true); return; }
    const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/perfil/' });
    mensagem(st, error ? erroPT(error) : 'Enviamos um link para redefinir a senha. Verifique seu e-mail.', !!error);
  });
}

export function iniciarCadastro() {
  const f = document.getElementById('form-cadastro') as HTMLFormElement;
  const st = f.querySelector('.status');
  if (!supabase) { mensagem(st, AVISO_BANCO, true); return; }
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(f);
    if (String(d.get('senha')) !== String(d.get('senha2'))) { mensagem(st, 'As senhas não conferem.', true); return; }
    const { data, error } = await supabase!.auth.signUp({
      email: String(d.get('email')).trim(),
      password: String(d.get('senha')),
      options: { data: { full_name: String(d.get('nome')).trim() }, emailRedirectTo: location.origin + '/login/' },
    });
    if (error) { mensagem(st, erroPT(error), true); return; }
    if (data.session) location.href = '/meus-atletas/';
    else { mensagem(st, 'Conta criada. Enviamos um e-mail de confirmação: abra a mensagem e depois entre no site.'); f.reset(); }
  });
}
