window.U = (() => {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

  const pegar = (obj, caminho) => caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

  const definir = (obj, caminho, valor) => {
    const partes = caminho.split('.');
    let o = obj;
    partes.slice(0, -1).forEach((k) => {
      if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
      o = o[k];
    });
    o[partes[partes.length - 1]] = valor;
  };

  const mesclar = (base, extra) => {
    const saida = Array.isArray(base) ? [...base] : { ...base };
    Object.keys(extra || {}).forEach((k) => {
      const b = base?.[k];
      const e = extra[k];
      if (b && e && typeof b === 'object' && typeof e === 'object' && !Array.isArray(b) && !Array.isArray(e)) saida[k] = mesclar(b, e);
      else if (e !== undefined) saida[k] = e;
    });
    return saida;
  };

  const atraso = (fn, ms = 800) => {
    let t;
    const f = (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
    f.agora = (...a) => {
      clearTimeout(t);
      return fn(...a);
    };
    return f;
  };

  const aviso = (msg, tipo = 'info') => {
    const caixa = $('#avisos');
    const el = document.createElement('div');
    el.className = `aviso aviso-${tipo}`;
    el.textContent = msg;
    caixa.appendChild(el);
    setTimeout(() => el.classList.add('saindo'), 3200);
    setTimeout(() => el.remove(), 3700);
  };

  const lerValor = (input) => {
    if (input.type === 'checkbox') return input.checked;
    if (input.type === 'number' || input.dataset.num !== undefined) {
      if (input.value === '') return 0;
      const n = Number(input.value);
      return Number.isFinite(n) ? n : 0;
    }
    return input.value;
  };

  const escreverValor = (input, valor) => {
    if (input.type === 'checkbox') input.checked = !!valor;
    else input.value = valor ?? '';
  };

  const vincular = (raiz, obj, aoMudar) => {
    $$('[data-k]', raiz).forEach((input) => {
      escreverValor(input, pegar(obj, input.dataset.k));
      const evento = input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(evento, () => {
        definir(obj, input.dataset.k, lerValor(input));
        aoMudar && aoMudar(input.dataset.k, input);
      });
    });
  };

  const opcoes = (lista, selecionado, vazio) =>
    (vazio ? `<option value="">${esc(vazio)}</option>` : '') +
    lista.map((o) => `<option value="${esc(o.id)}" ${o.id === selecionado ? 'selected' : ''}>${esc(o.nome)}</option>`).join('');

  const lista = (container, itens, config, aoMudar) => {
    const desenhar = () => {
      container.innerHTML = '';
      if (!itens.length) {
        const vazio = document.createElement('p');
        vazio.className = 'vazio';
        vazio.textContent = config.vazio || 'Nada adicionado ainda.';
        container.appendChild(vazio);
      }
      itens.forEach((item, i) => {
        const bloco = document.createElement('div');
        bloco.className = 'item-lista';
        bloco.innerHTML = `
          <div class="item-lista-topo">
            <span class="item-numero">${config.rotulo ? esc(config.rotulo) + ' ' : ''}${i + 1}</span>
            <div class="item-acoes">
              <button type="button" class="botao-icone" data-acao="subir" title="Mover para cima" ${i === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="botao-icone" data-acao="descer" title="Mover para baixo" ${i === itens.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="botao-icone perigo" data-acao="remover" title="Remover">✕</button>
            </div>
          </div>
          <div class="grade-campos">
            ${config.campos.map((c) => campoLista(c, item)).join('')}
          </div>`;
        $$('[data-c]', bloco).forEach((input) => {
          const c = config.campos.find((x) => x.k === input.dataset.c);
          if (c.tipo === 'chips') return;
          escreverValor(input, item[c.k]);
          const ev = input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input';
          input.addEventListener(ev, () => {
            item[c.k] = lerValor(input);
            aoMudar();
          });
        });
        $$('[data-imagem]', bloco).forEach((area) => {
          const k = area.dataset.imagem;
          const prev = $('.miniatura', area);
          const rem = $('[data-sem-imagem]', area);
          const arq = $('[data-arquivo]', area);
          const pintar = () => {
            prev.innerHTML = item[k] ? `<img src="${esc(item[k])}" alt="">` : '<span>Sem foto</span>';
            rem.hidden = !item[k];
          };
          pintar();
          arq.addEventListener('change', async () => {
            const f = arq.files[0];
            if (!f) return;
            try {
              aviso('Enviando imagem…');
              item[k] = await enviarImagem(f, config.pasta || 'item');
              pintar();
              aoMudar();
              aviso('Imagem salva!', 'sucesso');
            } catch (e) {
              aviso(App.traduzirErro(e), 'erro');
            }
            arq.value = '';
          });
          rem.addEventListener('click', () => {
            item[k] = '';
            pintar();
            aoMudar();
          });
        });
        $$('[data-chip]', bloco).forEach((chk) => {
          chk.addEventListener('change', () => {
            const k = chk.dataset.chip;
            const atual = new Set(item[k] || []);
            chk.checked ? atual.add(chk.value) : atual.delete(chk.value);
            item[k] = Array.from(atual);
            aoMudar();
          });
        });
        bloco.querySelector('[data-acao="remover"]').addEventListener('click', () => {
          if (!confirm('Remover este item?')) return;
          itens.splice(i, 1);
          desenhar();
          aoMudar();
        });
        bloco.querySelector('[data-acao="subir"]').addEventListener('click', () => {
          [itens[i - 1], itens[i]] = [itens[i], itens[i - 1]];
          desenhar();
          aoMudar();
        });
        bloco.querySelector('[data-acao="descer"]').addEventListener('click', () => {
          [itens[i + 1], itens[i]] = [itens[i], itens[i + 1]];
          desenhar();
          aoMudar();
        });
        container.appendChild(bloco);
      });
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'botao botao-secundario botao-add';
      add.textContent = `+ ${config.adicionar || 'Adicionar'}`;
      add.addEventListener('click', () => {
        const novo = {};
        config.campos.forEach((c) => (novo[c.k] = c.tipo === 'chips' ? [] : c.padrao ?? ''));
        itens.push(novo);
        desenhar();
        aoMudar();
        const ultimo = container.querySelectorAll('.item-lista');
        ultimo[ultimo.length - 1]?.querySelector('input, textarea, select')?.focus();
      });
      container.appendChild(add);
    };
    desenhar();
    return { redesenhar: desenhar };
  };

  const campoLista = (c, item) => {
    const largura = c.largo ? 'campo largo' : 'campo';
    if (c.tipo === 'textarea') return `<label class="${largura}"><span>${esc(c.label)}</span><textarea data-c="${c.k}" rows="${c.linhas || 3}" placeholder="${esc(c.dica || '')}"></textarea></label>`;
    if (c.tipo === 'select') return `<label class="${largura}"><span>${esc(c.label)}</span><select data-c="${c.k}">${opcoes(c.opcoes, item[c.k])}</select></label>`;
    if (c.tipo === 'number') return `<label class="${largura}"><span>${esc(c.label)}</span><input type="number" data-c="${c.k}" min="${c.min ?? ''}" max="${c.max ?? ''}"></label>`;
    if (c.tipo === 'imagem')
      return `<div class="${largura} campo-imagem" data-imagem="${c.k}"><span>${esc(c.label)}</span><div class="miniatura"></div><div class="retrato-acoes"><label class="botao botao-secundario pequeno">Enviar foto<input type="file" accept="image/*" data-arquivo="${c.k}" hidden></label><button type="button" class="botao botao-fantasma pequeno" data-sem-imagem="${c.k}">Remover</button></div></div>`;
    if (c.tipo === 'chips') {
      const ops = typeof c.opcoes === 'function' ? c.opcoes() : c.opcoes;
      const sel = new Set(item[c.k] || []);
      return `<div class="${largura}"><span>${esc(c.label)}</span><div class="chips">${
        ops.length
          ? ops.map((o) => `<label class="chip"><input type="checkbox" data-chip="${c.k}" value="${esc(o.id)}" ${sel.has(o.id) ? 'checked' : ''}><span>${esc(o.nome)}</span></label>`).join('')
          : `<em class="vazio">${esc(c.vazio || 'Nenhuma opção disponível.')}</em>`
      }</div></div>`;
    }
    return `<label class="${largura}"><span>${esc(c.label)}</span><input type="text" data-c="${c.k}" placeholder="${esc(c.dica || '')}"></label>`;
  };

  const enviarImagem = async (arquivo, pasta, limiteMb = 5) => {
    if (!arquivo) return null;
    if (!arquivo.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
    if (arquivo.size > limiteMb * 1024 * 1024) throw new Error(`A imagem deve ter no máximo ${limiteMb} MB.`);
    const extensao = (arquivo.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
    const caminho = `${App.usuario.id}/${pasta}-${Date.now()}.${extensao}`;
    const { error } = await App.sb.storage.from('imagens').upload(caminho, arquivo, { upsert: true, contentType: arquivo.type });
    if (error) throw error;
    return App.sb.storage.from('imagens').getPublicUrl(caminho).data.publicUrl;
  };

  const modal = (titulo, html, aoAbrir) => {
    const fundo = document.createElement('div');
    fundo.className = 'modal-fundo';
    fundo.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <header class="modal-topo"><h2>${esc(titulo)}</h2><button type="button" class="botao-icone" data-fechar aria-label="Fechar">✕</button></header>
      <div class="modal-corpo">${html}</div></div>`;
    const fechar = () => {
      fundo.remove();
      document.removeEventListener('keydown', tecla);
      fundo.dispatchEvent(new Event('fechado'));
    };
    const tecla = (e) => e.key === 'Escape' && fechar();
    fundo.addEventListener('click', (e) => e.target === fundo && fechar());
    fundo.querySelector('[data-fechar]').addEventListener('click', fechar);
    document.addEventListener('keydown', tecla);
    document.body.appendChild(fundo);
    aoAbrir && aoAbrir(fundo.querySelector('.modal-corpo'), fechar);
    fundo.fechar = fechar;
    return fundo;
  };

  const dataHora = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  const indicador = (el) => {
    let t;
    return (estado) => {
      if (!el) return;
      clearTimeout(t);
      el.dataset.estado = estado;
      el.textContent = { salvando: 'Salvando…', salvo: 'Tudo salvo', erro: 'Erro ao salvar', pendente: 'Alterações não salvas' }[estado] || '';
      if (estado === 'salvo') t = setTimeout(() => (el.textContent = 'Tudo salvo'), 1500);
    };
  };

  return { esc, $, $$, pegar, definir, mesclar, atraso, aviso, vincular, escreverValor, opcoes, lista, enviarImagem, modal, dataHora, indicador };
})();
