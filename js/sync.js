window.Sync = (() => {
  const clonar = (v) => JSON.parse(JSON.stringify(v));

  const ehObjeto = (v) => v && typeof v === 'object' && !Array.isArray(v);

  const diff = (a, b) => {
    const saida = {};
    let tem = false;
    Object.keys(b || {}).forEach((k) => {
      const va = a?.[k];
      const vb = b[k];
      if (ehObjeto(vb) && ehObjeto(va)) {
        const sub = diff(va, vb);
        if (sub) {
          saida[k] = sub;
          tem = true;
        }
      } else if (JSON.stringify(va) !== JSON.stringify(vb)) {
        saida[k] = vb;
        tem = true;
      }
    });
    return tem ? saida : null;
  };

  const semConflito = (patch, local) => {
    const saida = {};
    let tem = false;
    Object.keys(patch).forEach((k) => {
      if (local && Object.prototype.hasOwnProperty.call(local, k)) {
        if (ehObjeto(patch[k]) && ehObjeto(local[k])) {
          const sub = semConflito(patch[k], local[k]);
          if (sub) {
            saida[k] = sub;
            tem = true;
          }
        }
        return;
      }
      saida[k] = patch[k];
      tem = true;
    });
    return tem ? saida : null;
  };

  const aplicar = (alvo, patch, prefixo = '', caminhos = []) => {
    Object.keys(patch).forEach((k) => {
      const v = patch[k];
      const caminho = prefixo ? `${prefixo}.${k}` : k;
      if (ehObjeto(v) && ehObjeto(alvo[k])) aplicar(alvo[k], v, caminho, caminhos);
      else if (Array.isArray(v) && Array.isArray(alvo[k])) {
        alvo[k].splice(0, alvo[k].length, ...clonar(v));
        caminhos.push(caminho);
      } else {
        alvo[k] = clonar(v);
        caminhos.push(caminho);
      }
    });
    return caminhos;
  };

  const criar = (reg, opcoes = {}) => {
    const marcar = opcoes.marcar || (() => {});
    let ui = null;
    let semRpc = false;
    let fila = Promise.resolve();
    let fechado = false;
    reg.base = clonar(reg.dados);

    const pendente = () => diff(reg.base, reg.dados);

    const enviar = async () => {
      const patch = pendente();
      if (!patch) return marcar('salvo');
      marcar('salvando');
      let erro = null;
      if (!semRpc) {
        const r = await App.sb.rpc('atualizar_ficha', { p_id: reg.id, p_patch: patch });
        erro = r.error;
        if (erro && (erro.code === 'PGRST202' || /could not find the function/i.test(erro.message || ''))) {
          semRpc = true;
          erro = null;
        }
      }
      if (semRpc) {
        const r = await App.sb.from('fichas').update({ dados: reg.dados }).eq('id', reg.id);
        erro = r.error;
        if (!erro) reg.base = clonar(reg.dados);
      } else if (!erro) {
        reg.base = U.mesclar(reg.base, patch);
      }
      if (erro) {
        marcar('erro');
        U.aviso('Não foi possível salvar: ' + App.traduzirErro(erro), 'erro');
      } else marcar(pendente() ? 'pendente' : 'salvo');
    };

    const salvar = U.atraso(() => {
      fila = fila.then(enviar).catch(() => marcar('erro'));
      return fila;
    }, 700);

    const remoto = (novo) => {
      if (!novo || fechado) return;
      const recebido = U.mesclar(Ficha.padrao(), novo);
      const deles = diff(reg.base, recebido);
      const locais = pendente();
      reg.base = clonar(recebido);
      if (!deles) return;
      const aceitos = semConflito(deles, locais);
      if (!aceitos) return;
      const caminhos = aplicar(reg.dados, aceitos);
      if (caminhos.length && ui) ui(caminhos);
      if (caminhos.length) opcoes.aoReceber && opcoes.aoReceber(caminhos);
    };

    const canal = App.sb
      .channel(`ficha-${reg.id}-${Date.now()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fichas', filter: `id=eq.${reg.id}` }, (p) => remoto(p.new?.dados))
      .subscribe();

    return {
      mudou() {
        marcar('pendente');
        salvar();
      },
      agora() {
        salvar.agora();
        return fila;
      },
      tela(fn) {
        ui = fn;
      },
      fechar() {
        salvar.agora();
        return fila.then(() => {
          fechado = true;
          App.sb.removeChannel(canal);
        });
      }
    };
  };

  return { criar, diff, aplicar };
})();
