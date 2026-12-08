import { supabase } from '../lib/supabase';
import { sessao, perfil } from '../lib/auth';
import { atletaAtivo } from '../lib/atleta';
import { mensagem, erroPT, enviarFoto, AVISO_BANCO } from '../lib/util';

const MAP_JOGO = { data: 'date', competicao: 'competition', adversario: 'opponent', resultado: 'result', minutos: 'minutes', gols: 'goals', assistencias: 'assists', nota: 'rating', obs: 'notes' };
const MAP_TREINO = { data: 'date', presenca: 'attendance', nota: 'rating', foco: 'focus', obs: 'notes' };
const MAP_FISICO = { data: 'date', velocidade: 'speed', resistencia: 'endurance', agilidade: 'agility', forca: 'strength', flexibilidade: 'flexibility', obs: 'notes' };

export async function iniciarPerfil() {
  const $ = (id: string) => document.getElementById(id) as any;
  const stPerfil = $('st-perfil'), stSenha = $('st-senha'), stBackup = $('st-backup');
  if (!supabase) { mensagem(stPerfil, AVISO_BANCO, true); return; }
  const s = await sessao();
  if (!s) return;
  const p = (await perfil()) ?? {};
  $('email-conta').textContent = s.user.email ?? '';
  $('full_name').value = p.full_name ?? '';
  $('avatar-img').src = p.avatar_url || '/atleta.svg';
  if (p.role) $('papel').textContent = { admin: 'Administrador', treinador: 'Treinador', responsavel: 'Responsável' }[p.role as string] ?? p.role;

  $('form-perfil').addEventListener('submit', async (e: Event) => {
    e.preventDefault();
    const { error } = await supabase!.from('profiles').update({ full_name: $('full_name').value.trim() || null }).eq('id', s.user.id);
    mensagem(stPerfil, error ? erroPT(error) : 'Dados salvos.', !!error);
    window.dispatchEvent(new Event('perfil-atualizado'));
  });

  $('avatar-file').addEventListener('change', async (e: Event) => {
    const arq = (e.target as HTMLInputElement).files?.[0];
    if (!arq) return;
    try {
      const url = await enviarFoto('avatars', s.user.id, arq);
      const { error } = await supabase!.from('profiles').update({ avatar_url: url }).eq('id', s.user.id);
      if (error) throw error;
      $('avatar-img').src = url;
      mensagem(stPerfil, 'Foto atualizada.');
      window.dispatchEvent(new Event('perfil-atualizado'));
    } catch (err) { mensagem(stPerfil, erroPT(err), true); }
  });

  $('form-senha').addEventListener('submit', async (e: Event) => {
    e.preventDefault();
    const nova = $('senha-nova').value;
    if (nova.length < 8) { mensagem(stSenha, 'A senha precisa ter ao menos 8 caracteres.', true); return; }
    const { error } = await supabase!.auth.updateUser({ password: nova });
    mensagem(stSenha, error ? erroPT(error) : 'Senha alterada.', !!error);
    if (!error) $('senha-nova').value = '';
  });

  // Exportar dados do atleta selecionado
  $('btn-exportar').addEventListener('click', async () => {
    const a = await atletaAtivo();
    if (!a) { mensagem(stBackup, 'Selecione um atleta primeiro.', true); return; }
    const q = (t: string) => supabase!.from(t).select('*').eq('athlete_id', a.id).order('date');
    const [j, t, f] = await Promise.all([q('games'), q('trainings'), q('physical_assessments')]);
    const blob = new Blob([JSON.stringify({ versao: 2, data: new Date().toISOString(), atleta: a, jogos: j.data, treinos: t.data, fisico: f.data }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `backup-${a.slug}-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    mensagem(stBackup, 'Backup baixado. Guarde o arquivo em local seguro.');
  });

  // Importar backup da versão antiga (HTML com localStorage) para o atleta selecionado
  $('importar-arquivo').addEventListener('change', async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const arq = input.files?.[0];
    input.value = '';
    if (!arq) return;
    const a = await atletaAtivo();
    if (!a) { mensagem(stBackup, 'Cadastre ou selecione um atleta antes de importar.', true); return; }
    try {
      const b = JSON.parse(await arq.text());
      const conv = (lista: any[], m: Record<string, string>) =>
        (lista ?? []).map((r) => {
          const o: any = { athlete_id: a.id };
          for (const [de, para] of Object.entries(m)) if (r[de] !== undefined && r[de] !== null && r[de] !== '') o[para] = r[de];
          return o;
        });
      const jogos = conv(b.jogos, MAP_JOGO).filter((r) => r.date && r.opponent && r.rating !== undefined);
      const treinos = conv(b.treinos, MAP_TREINO).filter((r) => r.date && r.attendance && r.rating !== undefined);
      const fisico = conv(b.fisico, MAP_FISICO).filter((r) => r.date);
      if (!confirm(`Importar ${jogos.length} jogos, ${treinos.length} treinos e ${fisico.length} avaliações para ${a.name}?`)) return;
      for (const [tab, dados] of [['games', jogos], ['trainings', treinos], ['physical_assessments', fisico]] as const) {
        if (!dados.length) continue;
        const { error } = await supabase!.from(tab).insert(dados);
        if (error) throw error;
      }
      mensagem(stBackup, 'Dados importados com sucesso.');
    } catch (err: any) { mensagem(stBackup, 'Arquivo inválido ou erro ao importar: ' + erroPT(err), true); }
  });
}
