// Envio dos formulários de contato/patrocínio/convite via Formspree (AJAX) + página de agradecimento.
export function iniciarFormularios() {
  document.querySelectorAll<HTMLFormElement>('form[data-formspree]').forEach((f) => {
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const st = f.querySelector('.status') as HTMLElement;
      const btn = f.querySelector('button[type=submit]') as HTMLButtonElement;
      if (f.action.includes('SEU_ID_FORMSPREE')) {
        st.textContent = 'Configure o ID do Formspree (PUBLIC_FORMSPREE_ID) para enviar mensagens.';
        st.className = 'status erro';
        return;
      }
      btn.disabled = true;
      st.textContent = 'Enviando…';
      st.className = 'status';
      try {
        const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } });
        if (r.ok) { location.href = '/obrigado/'; return; }
        const j = await r.json().catch(() => null);
        throw new Error(j?.errors?.map((x: any) => x.message).join(', ') || 'falha no envio');
      } catch (err: any) {
        st.textContent = `Não foi possível enviar (${err.message}). Tente de novo ou fale pelo WhatsApp.`;
        st.className = 'status erro';
        btn.disabled = false;
      }
    });
  });
}
