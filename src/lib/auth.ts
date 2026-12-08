import { supabase } from './supabase';
import { esc } from './util';

export async function sessao() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function perfil(): Promise<any | null> {
  const s = await sessao();
  if (!s || !supabase) return null;
  const { data } = await supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
  return data;
}

// Marca <html data-auth="in|out" data-role="admin|treinador|responsavel"> e monta o menu de conta.
export async function iniciarSessao() {
  const html = document.documentElement;
  const area = document.getElementById('auth-area');

  const aplicar = async () => {
    const s = await sessao();
    const p = s ? await perfil() : null;
    html.dataset.role = p?.role ?? '';
    html.dataset.auth = s ? 'in' : 'out';
    if (area) {
      if (!s) {
        area.innerHTML = '<a class="btn btn-mini btn-claro" href="/login/">Entrar</a><a class="btn btn-mini" href="/cadastro/">Cadastrar</a>';
      } else {
        const nome = (p?.full_name || s.user.email || 'Minha conta') as string;
        area.innerHTML =
          `<a class="conta" href="/perfil/"><img src="${esc(p?.avatar_url || '/atleta.svg')}" alt="" width="32" height="32"><span>${esc(nome.split(' ')[0])}</span></a>` +
          `<a class="btn btn-mini btn-claro" href="/meus-atletas/">Meus atletas</a>` +
          (p?.role === 'admin' ? `<a class="btn btn-mini" href="/admin/">Admin</a>` : '') +
          `<button type="button" class="btn btn-mini btn-claro" id="sair">Sair</button>`;
        document.getElementById('sair')?.addEventListener('click', async () => {
          await supabase!.auth.signOut();
          location.href = '/';
        });
      }
    }
    window.dispatchEvent(new Event('sessao-pronta'));
  };

  if (!supabase) {
    html.dataset.auth = 'out';
    html.dataset.role = '';
    if (area) area.innerHTML = '<a class="btn btn-mini btn-claro" href="/login/">Entrar</a><a class="btn btn-mini" href="/cadastro/">Cadastrar</a>';
    window.dispatchEvent(new Event('sessao-pronta'));
    return;
  }
  await aplicar();
  supabase.auth.onAuthStateChange((evento) => {
    // Não chamar o Supabase dentro do callback (risco de deadlock): adia para o próximo ciclo.
    if (['SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED'].includes(evento)) setTimeout(aplicar, 0);
  });
  window.addEventListener('perfil-atualizado', aplicar);
}

// Executa fn uma única vez, assim que a sessão for de administrador (mesmo se já estiver resolvida).
export function quandoAdmin(fn: () => void) {
  let feito = false;
  const rodar = () => {
    if (feito || document.documentElement.dataset.role !== 'admin') return;
    feito = true;
    fn();
  };
  rodar();
  window.addEventListener('sessao-pronta', rodar);
}
