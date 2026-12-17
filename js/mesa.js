window.Mesa = (() => {
  const { esc, $, $$ } = U;

  const ACOES = Regras.acoes
    .map((a) => ({ id: a.id, nome: a.nome, icone: a.icone, pa: a.pa }))
    .concat([{ id: 'outra', nome: 'Outra', icone: '✎', pa: 0 }]);

  const TAMANHOS = [
    { v: 0.5, n: 'Pequeno (½ casa)' },
    { v: 1, n: 'Médio (1×1)' },
    { v: 2, n: 'Grande (2×2)' },
    { v: 3, n: 'Enorme (3×3)' },
    { v: 4, n: 'Colossal (4×4)' }
  ];

  const CORES = ['#b59d79', '#c0646a', '#8fae7a', '#6f9bc4', '#d8c28a', '#a77bc4', '#d98f5a', '#e8dec7'];

  const TIPOS = [
    { id: 'jogador', nome: 'Jogador' },
    { id: 'ameaca', nome: 'Ameaça' },
    { id: 'npc', nome: 'NPC' },
    { id: 'objeto', nome: 'Objeto' }
  ];

  const CENARIO_PADRAO = {
    imagem: '',
    largura: 1800,
    altura: 1200,
    celula: 60,
    grade: true,
    corGrade: '#e8dec7',
    opacidade: 0.28,
    dx: 0,
    dy: 0,
    metros: 1.5,
    unidade: 'm',
    encaixe: true
  };

  const FORMAS = {
    4: { p: '50,6 95,88 5,88', i: '<polyline points="50,6 50,88 5,88 50,50 95,88" class="aresta"/>' },
    8: { p: '50,3 93,50 50,97 7,50', i: '<polyline points="7,50 93,50 50,3 50,97" class="aresta"/>' },
    10: { p: '50,3 92,38 50,97 8,38', i: '<polyline points="8,38 50,52 92,38 50,3 50,97 50,52" class="aresta"/>' },
    12: { p: '50,4 96,38 78,93 22,93 4,38', i: '<polygon points="50,26 74,43 65,72 35,72 26,43" class="aresta"/>' },
    20: { p: '50,3 92,27 92,73 50,97 8,73 8,27', i: '<polygon points="50,24 76,68 24,68" class="aresta"/><polyline points="50,3 50,24 8,27 24,68 8,73 50,97 76,68 92,73 92,27 50,24" class="aresta"/>' },
    outro: { p: '50,4 90,22 96,66 64,96 28,92 6,58 14,20', i: '' }
  };

  const matrizCubo = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };

  const matiz = (id) => {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return CORES[h % CORES.length];
  };

  const limitar = (fn, ms) => {
    let ultimo = 0;
    return (...a) => {
      const agora = Date.now();
      if (agora - ultimo >= ms) {
        ultimo = agora;
        fn(...a);
      }
    };
  };

  const formatar = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');

  const hexParaRgba = (hex, a) => {
    const h = (hex || '#e8dec7').replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  };

  const dadosDaLinha = (l) => {
    const d = l.detalhe || {};
    const saida = [];
    if (d.tipo === 'livre' && Array.isArray(d.partes)) {
      d.partes.forEach((p) => {
        const m = /d(\d+)/i.exec(p.texto || '');
        if (m && Array.isArray(p.valores)) p.valores.forEach((v) => saida.push({ lados: Number(m[1]), valor: v }));
      });
    } else if (d.tipo === 'combate' && Array.isArray(d.dados)) {
      d.dados.forEach((v) => saida.push({ lados: 20, valor: v }));
    } else if (d.tipo === 'conhecimento') {
      if (d.dado) saida.push({ lados: 20, valor: d.dado });
      if (d.forcado) saida.push({ lados: 4, valor: d.forcado });
    }
    return saida.slice(0, 12);
  };

  const render = async (container) => {
    const mestre = App.ehMestre();
    const sb = App.sb;
    const eu = App.usuario.id;
    const reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let mesa = null;
    let mesas = [];
    let cen = { ...CENARIO_PADRAO };
    const tokens = new Map();
    const els = new Map();
    const reguas = new Map();
    const temporizadoresRegua = new Map();
    const animados = new Set();
    let historico = [];
    let feed = [];
    let sel = null;
    let agindo = null;
    let acaoSel = null;
    let ferr = 'mover';
    let cam = { x: 0, y: 0, z: 1 };
    let arrasto = null;
    let pan = null;
    let reguaLocal = null;
    let pinca = null;
    const ponteiros = new Map();
    let mudo = false;
    try {
      mudo = localStorage.getItem('oblivio-mesa-mudo') === '1';
    } catch (e) {}
    let ctxAudio = null;
    let timerDados = null;
    let canal = null;
    let encerrado = false;

    container.innerHTML = `
      <div class="mesa" id="m-raiz">
        <div class="mesa-palco" id="m-wrap">
          <div class="mesa-cena" id="m-cena">
            <div class="mesa-mapa" id="m-mapa">
              <img class="mesa-fundo" id="m-fundo" alt="" hidden draggable="false">
              <div class="mesa-grade" id="m-grade"></div>
              <div class="mesa-tokens" id="m-tokens"></div>
              <svg class="mesa-reguas" id="m-reguas" xmlns="http://www.w3.org/2000/svg"></svg>
              <div class="mesa-pings" id="m-pings"></div>
            </div>
          </div>
          <div class="mesa-vinheta"></div>
          <div class="mesa-barra" id="m-barra" role="toolbar" aria-label="Ferramentas da mesa">
            <button type="button" class="ferr ativo" data-ferr="mover" title="Mover (V)"><span>✥</span><small>Mover</small></button>
            <button type="button" class="ferr" data-ferr="regua" title="Régua de distância (R)"><span>⟷</span><small>Régua</small></button>
            <button type="button" class="ferr" data-ferr="ping" title="Chamar atenção (P ou Alt+clique)"><span>◎</span><small>Ping</small></button>
            <i class="sep"></i>
            <button type="button" class="ferr" data-acao="mais" title="Aproximar"><span>＋</span></button>
            <button type="button" class="ferr" data-acao="menos" title="Afastar"><span>−</span></button>
            <button type="button" class="ferr" data-acao="ajustar" title="Ajustar à tela"><span>⤢</span></button>
            <i class="sep"></i>
            <button type="button" class="ferr" data-acao="grade" title="Mostrar/ocultar grade"><span>▦</span></button>
            <button type="button" class="ferr" data-acao="encaixe" title="Encaixar na grade"><span>⌗</span></button>
            <button type="button" class="ferr" data-acao="som" title="Som dos dados"><span id="m-som">♪</span></button>
          </div>
          <div class="mesa-dica" id="m-dica"></div>
          <div class="mesa-dados3d" id="m-dados" aria-live="polite"></div>
          <button type="button" class="mesa-gaveta-btn" id="m-gaveta" aria-label="Abrir painel">☰ Painel</button>
        </div>
        <aside class="mesa-lateral" id="m-lateral">
          <nav class="mesa-abas" id="m-abas"></nav>
          <div class="mesa-abas-corpo" id="m-corpo"></div>
        </aside>
      </div>
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <defs>
          <linearGradient id="gDado" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#9a3a41"/>
            <stop offset="0.55" stop-color="#642025"/>
            <stop offset="1" stop-color="#3b1013"/>
          </linearGradient>
        </defs>
      </svg>`;

    const raiz = $('#m-raiz', container);
    const wrap = $('#m-wrap', container);
    const cena = $('#m-cena', container);
    const mapa = $('#m-mapa', container);
    const fundo = $('#m-fundo', container);
    const grade = $('#m-grade', container);
    const caixaTokens = $('#m-tokens', container);
    const svgReguas = $('#m-reguas', container);
    const caixaPings = $('#m-pings', container);
    const caixaDados = $('#m-dados', container);
    const dica = $('#m-dica', container);
    const abas = $('#m-abas', container);
    const corpo = $('#m-corpo', container);

    const ajustarAltura = () => {
      const topo = $('.topo');
      container.style.height = `${Math.max(420, window.innerHeight - (topo ? topo.offsetHeight : 66))}px`;
    };
    ajustarAltura();
    window.addEventListener('resize', ajustarAltura);

    const aplicarCam = () => {
      cena.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})`;
      wrap.style.setProperty('--z', cam.z);
    };

    const paraMapa = (cx, cy) => {
      const r = wrap.getBoundingClientRect();
      return { x: (cx - r.left - cam.x) / cam.z, y: (cy - r.top - cam.y) / cam.z };
    };

    const zoomEm = (cx, cy, nz) => {
      const z = Math.min(4, Math.max(0.12, nz));
      const r = wrap.getBoundingClientRect();
      const mx = (cx - r.left - cam.x) / cam.z;
      const my = (cy - r.top - cam.y) / cam.z;
      cam.x = cx - r.left - mx * z;
      cam.y = cy - r.top - my * z;
      cam.z = z;
      aplicarCam();
    };

    const ajustar = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const z = Math.min(4, Math.max(0.12, Math.min(w / cen.largura, h / cen.altura) * 0.94));
      cam = { z, x: (w - cen.largura * z) / 2, y: (h - cen.altura * z) / 2 };
      aplicarCam();
    };

    const textoDica = () => {
      const d = {
        mover: mestre ? 'Arraste os tokens. Arraste o fundo para andar pelo mapa. Roda do mouse ou pinça para o zoom.' : 'Arraste o seu token. Arraste o fundo para andar pelo mapa. Roda do mouse ou pinça para o zoom.',
        regua: 'Clique e arraste para medir. Todos veem a sua régua.',
        ping: 'Clique no mapa para chamar a atenção de todos.'
      };
      dica.textContent = d[ferr];
      dica.classList.remove('some');
      void dica.offsetWidth;
      dica.classList.add('some');
    };

    const escolherFerramenta = (f) => {
      ferr = f;
      $$('[data-ferr]', container).forEach((b) => b.classList.toggle('ativo', b.dataset.ferr === f));
      wrap.dataset.ferr = f;
      textoDica();
    };

    const encaixarCentro = (p) => {
      if (!cen.encaixe) return p;
      const c = cen.celula;
      return { x: Math.floor((p.x - cen.dx) / c) * c + cen.dx + c / 2, y: Math.floor((p.y - cen.dy) / c) * c + cen.dy + c / 2 };
    };

    const aplicarCenario = () => {
      mapa.style.width = `${cen.largura}px`;
      mapa.style.height = `${cen.altura}px`;
      if (cen.imagem) {
        if (fundo.getAttribute('src') !== cen.imagem) fundo.src = cen.imagem;
        fundo.hidden = false;
        mapa.classList.add('com-imagem');
      } else {
        fundo.hidden = true;
        fundo.removeAttribute('src');
        mapa.classList.remove('com-imagem');
      }
      grade.hidden = !cen.grade;
      grade.style.setProperty('--grade-cor', hexParaRgba(cen.corGrade, cen.opacidade));
      grade.style.backgroundSize = `${cen.celula}px ${cen.celula}px`;
      grade.style.backgroundPosition = `${cen.dx}px ${cen.dy}px`;
      $('[data-acao="encaixe"]', container).classList.toggle('ativo', !!cen.encaixe);
      $('[data-acao="grade"]', container).classList.toggle('ativo', !!cen.grade);
      tokens.forEach(pintarToken);
    };

    const urlCss = (u) => `url("${String(u).replace(/"/g, '%22')}")`;

    function pintarToken(t) {
      if (!mestre && t.escondido) {
        remover(t.id);
        return;
      }
      let el = els.get(t.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'token';
        el.dataset.id = t.id;
        caixaTokens.appendChild(el);
        els.set(t.id, el);
      }
      const px = cen.celula * (Number(t.tamanho) || 1);
      el.style.width = `${px}px`;
      el.style.height = `${px}px`;
      el.style.fontSize = `${Math.round(px * 0.45)}px`;
      el.style.left = `${t.x}px`;
      el.style.top = `${t.y}px`;
      el.style.setProperty('--cor', t.cor || '#b59d79');
      el.classList.toggle('escondido', !!t.escondido);
      el.classList.toggle('sel', sel === t.id);
      el.classList.toggle('meu', t.dono === eu);
      el.classList.toggle('pode', podeMover(t));
      const a = t.acao;
      el.innerHTML = `
        <div class="token-disco">${t.imagem ? '' : esc((t.nome || '?').trim().charAt(0).toUpperCase())}</div>
        <span class="token-nome">${esc(t.nome || 'Sem nome')}</span>
        ${t.escondido ? '<span class="token-olho" title="Oculto aos jogadores">⊘</span>' : ''}
        ${a ? `<div class="token-bolha"><b>${esc(a.icone || '')}</b> <span>${esc(a.nome || '')}${a.alvo ? ` <i>→ ${esc(a.alvo)}</i>` : ''}</span>${a.nota ? `<small>${esc(a.nota)}</small>` : ''}</div>` : ''}`;
      if (t.imagem) $('.token-disco', el).style.backgroundImage = urlCss(t.imagem);
    }

    function remover(id) {
      const el = els.get(id);
      if (el) el.remove();
      els.delete(id);
    }

    function podeMover(t) {
      return mestre || t.dono === eu;
    }

    const podeAgir = (t) => mestre || t.dono === eu;

    const selecionar = (id) => {
      sel = id;
      els.forEach((el, k) => el.classList.toggle('sel', k === id));
      if (id && tokens.has(id) && podeAgir(tokens.get(id))) {
        agindo = id;
        atualizarAcoes();
      }
      atualizarPersonagens();
    };

    const enviar = (evento, payload) => {
      if (!canal || !mesa) return;
      try {
        canal.send({ type: 'broadcast', event: evento, payload: { ...payload, mesa: mesa.id, de: eu } });
      } catch (e) {}
    };

    const persistirToken = async (t, patch) => {
      const { error } = await sb.from('mesa_tokens').update(patch).eq('id', t.id);
      if (error) U.aviso(App.traduzirErro(error), 'erro');
    };

    const centroDe = (t) => {
      const px = cen.celula * (Number(t.tamanho) || 1);
      return { x: t.x + px / 2, y: t.y + px / 2 };
    };

    const desenharReguas = () => {
      svgReguas.setAttribute('viewBox', `0 0 ${cen.largura} ${cen.altura}`);
      svgReguas.setAttribute('width', cen.largura);
      svgReguas.setAttribute('height', cen.altura);
      svgReguas.innerHTML = Array.from(reguas.values())
        .map((r) => {
          const dist = Math.hypot(r.b.x - r.a.x, r.b.y - r.a.y);
          const casas = dist / cen.celula;
          const texto = `${formatar(casas)} ${casas === 1 ? 'casa' : 'casas'}${cen.metros ? ` · ${formatar(casas * cen.metros)} ${esc(cen.unidade || 'm')}` : ''}`;
          const mx = (r.a.x + r.b.x) / 2;
          const my = (r.a.y + r.b.y) / 2;
          return `<g class="regua" style="--c:${esc(r.cor)}">
            <line class="regua-sombra" x1="${r.a.x}" y1="${r.a.y}" x2="${r.b.x}" y2="${r.b.y}"/>
            <line class="regua-linha" x1="${r.a.x}" y1="${r.a.y}" x2="${r.b.x}" y2="${r.b.y}"/>
            <circle class="regua-ponta" cx="${r.a.x}" cy="${r.a.y}" r="7"/>
            <circle class="regua-ponta" cx="${r.b.x}" cy="${r.b.y}" r="7"/>
            <text class="regua-texto" x="${mx}" y="${my}" dy="-0.9em" text-anchor="middle">${texto}</text>
            ${r.nome ? `<text class="regua-autor" x="${mx}" y="${my}" dy="0.4em" text-anchor="middle">${esc(r.nome)}</text>` : ''}
          </g>`;
        })
        .join('');
    };

    const agendarSumirRegua = (id) => {
      clearTimeout(temporizadoresRegua.get(id));
      temporizadoresRegua.set(
        id,
        setTimeout(() => {
          reguas.delete(id);
          desenharReguas();
        }, 5000)
      );
    };

    const ping = (p, cor) => {
      const el = document.createElement('div');
      el.className = 'ping';
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      el.style.setProperty('--c', cor || '#d8c28a');
      el.innerHTML = '<i></i><i></i><i></i>';
      caixaPings.appendChild(el);
      setTimeout(() => el.remove(), 1700);
    };

    const nomeCurto = () => App.perfil.nome || App.perfil.usuario;
    const minhaCor = '#d8c28a';

    const limitarMover = limitar((t) => enviar('mover', { id: t.id, x: t.x, y: t.y }), 45);
    const limitarRegua = limitar(() => enviar('regua', { a: reguaLocal.a, b: reguaLocal.b, nome: nomeCurto(), cor: minhaCor }), 45);

    wrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.mesa-barra, .d3-total, .mesa-gaveta-btn')) return;
      if (e.button === 2) return;
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch (err) {}
      ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ponteiros.size === 2) {
        const [a, b] = Array.from(ponteiros.values());
        pinca = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.z };
        arrasto = null;
        pan = null;
        reguaLocal = null;
        return;
      }
      const p = paraMapa(e.clientX, e.clientY);
      if (e.altKey || (ferr === 'ping' && e.button === 0)) {
        ping(p, minhaCor);
        enviar('ping', { x: p.x, y: p.y, cor: minhaCor });
        return;
      }
      const tokEl = e.target.closest('.token');
      const tok = tokEl ? tokens.get(tokEl.dataset.id) : null;
      if (e.button === 1) {
        pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
        return;
      }
      if (ferr === 'regua') {
        const a = tok ? centroDe(tok) : encaixarCentro(p);
        reguaLocal = { a, b: a };
        reguas.set(eu, { a, b: a, cor: minhaCor, nome: nomeCurto() });
        clearTimeout(temporizadoresRegua.get(eu));
        desenharReguas();
        return;
      }
      if (tok) {
        selecionar(tok.id);
        if (podeMover(tok)) {
          arrasto = { id: tok.id, ox: p.x - tok.x, oy: p.y - tok.y, moveu: false, el: els.get(tok.id) };
          arrasto.el.classList.add('arrastando');
        }
        return;
      }
      selecionar(null);
      pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
      wrap.classList.add('panning');
    });

    wrap.addEventListener('pointermove', (e) => {
      if (ponteiros.has(e.pointerId)) ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinca && ponteiros.size >= 2) {
        const [a, b] = Array.from(ponteiros.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        zoomEm((a.x + b.x) / 2, (a.y + b.y) / 2, pinca.z0 * (d / pinca.d0));
        return;
      }
      if (arrasto) {
        const t = tokens.get(arrasto.id);
        const p = paraMapa(e.clientX, e.clientY);
        t.x = p.x - arrasto.ox;
        t.y = p.y - arrasto.oy;
        arrasto.moveu = true;
        arrasto.el.style.left = `${t.x}px`;
        arrasto.el.style.top = `${t.y}px`;
        limitarMover(t);
        return;
      }
      if (reguaLocal) {
        const p = paraMapa(e.clientX, e.clientY);
        reguaLocal.b = encaixarCentro(p);
        reguas.set(eu, { a: reguaLocal.a, b: reguaLocal.b, cor: minhaCor, nome: nomeCurto() });
        desenharReguas();
        limitarRegua();
        return;
      }
      if (pan) {
        cam.x = pan.cx + (e.clientX - pan.x);
        cam.y = pan.cy + (e.clientY - pan.y);
        aplicarCam();
      }
    });

    const soltar = (e) => {
      ponteiros.delete(e.pointerId);
      if (ponteiros.size < 2) pinca = null;
      if (arrasto) {
        const t = tokens.get(arrasto.id);
        arrasto.el.classList.remove('arrastando');
        if (arrasto.moveu) {
          if (cen.encaixe) {
            const px = cen.celula * (Number(t.tamanho) || 1);
            const passo = Math.min(cen.celula, px);
            t.x = Math.round((t.x - cen.dx) / passo) * passo + cen.dx;
            t.y = Math.round((t.y - cen.dy) / passo) * passo + cen.dy;
          }
          t.x = Math.round(t.x * 10) / 10;
          t.y = Math.round(t.y * 10) / 10;
          arrasto.el.style.left = `${t.x}px`;
          arrasto.el.style.top = `${t.y}px`;
          enviar('mover', { id: t.id, x: t.x, y: t.y });
          persistirToken(t, { x: t.x, y: t.y });
        }
        arrasto = null;
      }
      if (reguaLocal) {
        enviar('regua', { a: reguaLocal.a, b: reguaLocal.b, nome: nomeCurto(), cor: minhaCor, fim: true });
        agendarSumirRegua(eu);
        reguaLocal = null;
      }
      pan = null;
      wrap.classList.remove('panning');
    };
    wrap.addEventListener('pointerup', soltar);
    wrap.addEventListener('pointercancel', soltar);
    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    wrap.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        zoomEm(e.clientX, e.clientY, cam.z * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
      },
      { passive: false }
    );

    const teclas = (e) => {
      if (!document.body.contains(raiz)) return;
      if (/^(input|textarea|select)$/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'v') escolherFerramenta('mover');
      else if (k === 'r') escolherFerramenta('regua');
      else if (k === 'p') escolherFerramenta('ping');
      else if (k === 'escape') {
        escolherFerramenta('mover');
        selecionar(null);
      }
    };
    document.addEventListener('keydown', teclas);

    $('#m-barra', container).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ferr) return escolherFerramenta(b.dataset.ferr);
      const r = wrap.getBoundingClientRect();
      const a = b.dataset.acao;
      if (a === 'mais') zoomEm(r.left + r.width / 2, r.top + r.height / 2, cam.z * 1.25);
      else if (a === 'menos') zoomEm(r.left + r.width / 2, r.top + r.height / 2, cam.z / 1.25);
      else if (a === 'ajustar') ajustar();
      else if (a === 'grade') {
        cen.grade = !cen.grade;
        aplicarCenario();
        if (mestre) salvarCenario();
        sincronizarCampos();
      } else if (a === 'encaixe') {
        cen.encaixe = !cen.encaixe;
        aplicarCenario();
        if (mestre) salvarCenario();
        sincronizarCampos();
      } else if (a === 'som') {
        mudo = !mudo;
        try {
          localStorage.setItem('oblivio-mesa-mudo', mudo ? '1' : '0');
        } catch (err) {}
        $('#m-som', container).textContent = mudo ? '⊘' : '♪';
      }
    });
    $('#m-som', container).textContent = mudo ? '⊘' : '♪';

    $('#m-gaveta', container).addEventListener('click', () => raiz.classList.toggle('gaveta-aberta'));

    const clack = () => {
      if (mudo) return;
      try {
        ctxAudio = ctxAudio || new (window.AudioContext || window.webkitAudioContext)();
        if (ctxAudio.state === 'suspended') ctxAudio.resume();
        const n = Math.floor(ctxAudio.sampleRate * 0.07);
        const buf = ctxAudio.createBuffer(1, n, ctxAudio.sampleRate);
        const dados = buf.getChannelData(0);
        for (let i = 0; i < n; i++) dados[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
        const src = ctxAudio.createBufferSource();
        src.buffer = buf;
        const f = ctxAudio.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 700 + Math.random() * 1100;
        const g = ctxAudio.createGain();
        g.gain.value = 0.45;
        src.connect(f);
        f.connect(g);
        g.connect(ctxAudio.destination);
        src.start();
      } catch (e) {}
    };

    const htmlDado = (lados) => {
      if (lados === 6) return `<div class="giro"><div class="cubo">${[1, 2, 3, 4, 5, 6].map((n) => `<i class="face f${n}">${n}</i>`).join('')}</div></div>`;
      const f = FORMAS[lados] || FORMAS.outro;
      return `<div class="giro"><svg viewBox="0 0 100 100" class="forma"><polygon class="corpo" points="${f.p}"/>${f.i}</svg><b class="num">${lados}</b></div><span class="rotulo-lados">d${lados}</span>`;
    };

    const animarRolagem = (linha) => {
      clearTimeout(timerDados);
      caixaDados.getAnimations?.().forEach((a) => a.cancel());
      const lista = dadosDaLinha(linha);
      caixaDados.innerHTML = `<div class="d3-palco"></div><div class="d3-total" hidden>
        <span class="d3-quem">${esc(linha.autor_nome || 'Alguém')}${linha.secreta ? ' <em>(oculta)</em>' : ''}</span>
        <span class="d3-titulo">${esc(linha.titulo || '')}</span>
        <b class="d3-valor">${linha.total != null ? linha.total : ''}</b>
        <span class="d3-detalhe">${esc(linha.resultado || '')}</span></div>`;
      const palco = $('.d3-palco', caixaDados);
      const banner = $('.d3-total', caixaDados);
      caixaDados.classList.add('ativo');
      const W = wrap.clientWidth;
      const H = wrap.clientHeight;
      let maisLongo = 0;
      const intervalos = [];

      lista.forEach((d, i) => {
        const el = document.createElement('div');
        el.className = `d3 d${d.lados}`;
        el.innerHTML = htmlDado(d.lados);
        palco.appendChild(el);
        const lado = Math.random() < 0.5 ? -1 : 1;
        const sx = lado * (W * 0.55 + Math.random() * 140);
        const sy = -(H * 0.45) - Math.random() * 80;
        const dur = reduzido ? 450 : 1450 + Math.random() * 400 + i * 40;
        maisLongo = Math.max(maisLongo, dur);
        el.animate(
          [
            { transform: `translate(${sx}px, ${sy}px) scale(1.8)`, offset: 0, easing: 'cubic-bezier(.35,0,.75,1)' },
            { transform: `translate(${sx * 0.36}px, 0px) scale(1)`, offset: 0.42, easing: 'cubic-bezier(.2,.6,.4,1)' },
            { transform: `translate(${sx * 0.22}px, -78px) scale(1.05)`, offset: 0.56, easing: 'cubic-bezier(.6,0,.9,.6)' },
            { transform: `translate(${sx * 0.1}px, 0px) scale(1)`, offset: 0.7, easing: 'cubic-bezier(.2,.6,.4,1)' },
            { transform: `translate(${sx * 0.04}px, -22px) scale(1)`, offset: 0.82, easing: 'cubic-bezier(.6,0,.9,.6)' },
            { transform: 'translate(0px, 0px) scale(1)', offset: 1 }
          ],
          { duration: dur, fill: 'forwards', delay: i * 70 }
        );
        const alvo = $('.giro', el);
        if (d.lados === 6) {
          const [fx, fy] = matrizCubo[Math.min(6, Math.max(1, d.valor))];
          $('.cubo', el).animate(
            [
              { transform: `rotateX(${fx + 720}deg) rotateY(${fy + 1080}deg)` },
              { transform: `rotateX(${fx}deg) rotateY(${fy}deg)` }
            ],
            { duration: dur, fill: 'forwards', delay: i * 70, easing: 'cubic-bezier(.2,.7,.3,1)' }
          );
          alvo.style.transform = 'rotateX(-18deg) rotateY(-24deg)';
        } else {
          const turnos = lado > 0 ? -1 : 1;
          alvo.animate(
            [
              { transform: `rotateX(${turnos * 540}deg) rotateY(${turnos * 720}deg) rotateZ(${turnos * 270}deg)` },
              { transform: 'rotateX(0deg) rotateY(0deg) rotateZ(0deg)' }
            ],
            { duration: dur, fill: 'forwards', delay: i * 70, easing: 'cubic-bezier(.2,.7,.3,1)' }
          );
          const num = $('.num', el);
          const t = setInterval(() => (num.textContent = 1 + Math.floor(Math.random() * d.lados)), 70);
          intervalos.push(t);
          setTimeout(() => {
            clearInterval(t);
            num.textContent = d.valor;
          }, dur + i * 70);
        }
        [0.42, 0.7, 0.95].forEach((f) => setTimeout(clack, dur * f + i * 70));
        setTimeout(() => {
          el.classList.add('pousou');
          if (d.lados === 20 && d.valor === 20) el.classList.add('crit');
          if (d.lados === 20 && d.valor === 1) el.classList.add('falha');
        }, dur + i * 70);
      });

      const espera = lista.length ? maisLongo + lista.length * 70 + 150 : 0;
      setTimeout(() => {
        banner.hidden = false;
        banner.classList.add('surgir');
      }, espera);
      timerDados = setTimeout(() => {
        intervalos.forEach(clearInterval);
        caixaDados.classList.add('apagando');
        setTimeout(() => {
          caixaDados.classList.remove('ativo', 'apagando');
          caixaDados.innerHTML = '';
        }, 700);
      }, espera + 5200);
    };

    const nomeDoAutor = () => (mestre ? 'Quem Narra' : Dados.nomeAutor());

    const lerTokensDoMapa = async () => {
      tokens.clear();
      els.forEach((el) => el.remove());
      els.clear();
      const { data } = await sb.from('mesa_tokens').select('*').eq('mesa_id', mesa.id);
      (data || []).forEach((t) => {
        if (!mestre && t.escondido) return;
        tokens.set(t.id, { ...t, x: Number(t.x), y: Number(t.y), tamanho: Number(t.tamanho) });
      });
      tokens.forEach(pintarToken);
    };

    const lerFeed = async () => {
      const { data } = await sb.from('mesa_acoes').select('*').eq('mesa_id', mesa.id).order('criado_em', { ascending: false }).limit(30);
      feed = data || [];
      atualizarFeed();
    };

    const abrirMesa = async (m) => {
      mesa = m;
      if (mestre) {
        try {
          sessionStorage.setItem('oblivio-mesa-ultima', m.id);
        } catch (e) {}
      }
      cen = { ...CENARIO_PADRAO, ...(m.cenario || {}) };
      sel = null;
      agindo = null;
      reguas.clear();
      desenharReguas();
      aplicarCenario();
      await lerTokensDoMapa();
      await lerFeed();
      const meu = Array.from(tokens.values()).find((t) => t.dono === eu);
      agindo = meu ? meu.id : null;
      ajustar();
      montarAbas();
      textoDica();
    };

    const montarVazio = () => {
      mesa = null;
      tokens.clear();
      els.forEach((el) => el.remove());
      els.clear();
      cen = { ...CENARIO_PADRAO };
      aplicarCenario();
      ajustar();
      abas.innerHTML = '';
      corpo.innerHTML = `<div class="vazio-mesa"><div class="vazio-mesa-icone">♞</div><h3>Nenhuma mesa aberta</h3><p>Quando quem narra abrir uma cena, ela aparece aqui sozinha.</p></div>`;
      dica.textContent = 'Aguardando a mestre abrir a mesa…';
    };

    const salvarCenario = U.atraso(async () => {
      if (!mesa) return;
      const { error } = await sb.from('mesas').update({ cenario: cen }).eq('id', mesa.id);
      if (error) U.aviso(App.traduzirErro(error), 'erro');
      else mesa.cenario = { ...cen };
    }, 500);

    let abaAtual = 'acoes';
    const definicaoAbas = () => {
      const a = [
        { id: 'acoes', nome: 'Ações', icone: '⚔︎' },
        { id: 'dados', nome: 'Dados', icone: '⚄' },
        { id: 'pers', nome: mestre ? 'Tokens' : 'Personagens', icone: '♞' }
      ];
      if (mestre) a.push({ id: 'cenario', nome: 'Cenário', icone: '◈' });
      return a;
    };

    const montarAbas = () => {
      abas.innerHTML = definicaoAbas()
        .map((a) => `<button type="button" class="mesa-aba ${a.id === abaAtual ? 'ativa' : ''}" data-aba="${a.id}"><span>${a.icone}</span>${a.nome}</button>`)
        .join('');
      corpo.innerHTML = `
        <section class="mesa-sec" data-sec="acoes" ${abaAtual === 'acoes' ? '' : 'hidden'}></section>
        <section class="mesa-sec" data-sec="dados" ${abaAtual === 'dados' ? '' : 'hidden'}></section>
        <section class="mesa-sec" data-sec="pers" ${abaAtual === 'pers' ? '' : 'hidden'}></section>
        ${mestre ? `<section class="mesa-sec" data-sec="cenario" ${abaAtual === 'cenario' ? '' : 'hidden'}></section>` : ''}`;
      montarAcoes();
      montarDados();
      montarPersonagens();
      if (mestre) montarCenario();
    };

    abas.addEventListener('click', (e) => {
      const b = e.target.closest('[data-aba]');
      if (!b) return;
      abaAtual = b.dataset.aba;
      $$('.mesa-aba', abas).forEach((x) => x.classList.toggle('ativa', x === b));
      $$('.mesa-sec', corpo).forEach((s) => (s.hidden = s.dataset.sec !== abaAtual));
    });

    const sec = (id) => $(`[data-sec="${id}"]`, corpo);

    const tokensAgiveis = () => Array.from(tokens.values()).filter(podeAgir);

    function montarAcoes() {
      const s = sec('acoes');
      s.innerHTML = `
        <div class="bloco">
          ${mestre ? '' : '<div class="pa-linha" id="ac-pa"></div>'}
          <label class="campo"><span>Quem age</span><select id="ac-quem"></select></label>
          <div class="acoes-grade" id="ac-grade">${ACOES.map((a) => `<button type="button" class="acao-chip" data-ac="${a.id}"><b>${a.icone}</b><span>${a.nome}</span>${a.pa ? `<small>${a.pa} PA</small>` : ''}</button>`).join('')}</div>
          <div class="grade-campos">
            <label class="campo"><span>Alvo (opcional)</span><select id="ac-alvo"></select></label>
            <label class="campo"><span>Detalhe (opcional)</span><input type="text" id="ac-nota" maxlength="80" placeholder="Ex.: corre até a porta"></label>
          </div>
          <div class="linha-botoes">
            <button type="button" class="botao" id="ac-declarar">Declarar ação</button>
            <button type="button" class="botao botao-fantasma" id="ac-limpar">Limpar</button>
            ${mestre ? '<button type="button" class="botao botao-secundario" id="ac-rodada">Nova rodada</button>' : ''}
          </div>
        </div>
        <h4 class="mesa-subtitulo">Registro de ações</h4>
        <ul class="feed" id="ac-feed"></ul>`;
      $('#ac-grade', s).addEventListener('click', (e) => {
        const b = e.target.closest('[data-ac]');
        if (!b) return;
        acaoSel = b.dataset.ac;
        $$('.acao-chip', s).forEach((x) => x.classList.toggle('ativa', x === b));
      });
      $('#ac-quem', s).addEventListener('change', (e) => {
        agindo = e.target.value || null;
        if (agindo) selecionar(agindo);
      });
      $('#ac-declarar', s).addEventListener('click', declarar);
      $('#ac-limpar', s).addEventListener('click', limparAcao);
      $('#ac-rodada', s)?.addEventListener('click', novaRodada);
      atualizarAcoes();
      atualizarFeed();
      desenharPA();
    }

    function desenharPA() {
      const box = $('#ac-pa', corpo);
      if (!box) return;
      const t = Acoes.estadoTurno();
      box.innerHTML = `<div class="pa-pips">${Array.from({ length: Regras.PA_POR_TURNO }, (_, i) => `<i class="${i < t.pa ? 'cheio' : ''}"></i>`).join('')}</div><b>${t.pa}/${Regras.PA_POR_TURNO} PA</b><button type="button" class="botao botao-fantasma pequeno" id="ac-novo-turno">↻ Novo turno</button>`;
      $('#ac-novo-turno', box).addEventListener('click', () => Acoes.novoTurno());
    }

    function atualizarAcoes() {
      const s = sec('acoes');
      if (!s) return;
      const meus = tokensAgiveis();
      if (!meus.find((t) => t.id === agindo)) agindo = meus[0] ? meus[0].id : null;
      const quem = $('#ac-quem', s);
      if (!quem) return;
      quem.innerHTML = meus.length ? meus.map((t) => `<option value="${t.id}" ${t.id === agindo ? 'selected' : ''}>${esc(t.nome || 'Sem nome')}</option>`).join('') : '<option value="">Você ainda não tem token</option>';
      const alvo = $('#ac-alvo', s);
      const atual = alvo.value;
      alvo.innerHTML = `<option value="">—</option>` + Array.from(tokens.values()).filter((t) => t.id !== agindo).map((t) => `<option value="${esc(t.nome)}">${esc(t.nome || 'Sem nome')}</option>`).join('');
      alvo.value = atual;
    }

    async function declarar() {
      const s = sec('acoes');
      const t = tokens.get(agindo);
      if (!t) return U.aviso(mestre ? 'Adicione ou selecione um token primeiro.' : 'Adicione o seu personagem na aba Personagens primeiro.');
      if (!acaoSel) return U.aviso('Escolha uma ação.');
      const a = ACOES.find((x) => x.id === acaoSel);
      if (a.pa) {
        const g = Acoes.tentar(a.id, a.pa);
        if (!g.ok) return U.aviso(g.msg, 'erro');
      }
      const nota = $('#ac-nota', s).value.trim();
      const alvo = $('#ac-alvo', s).value;
      const acao = { id: a.id, nome: a.id === 'outra' && nota ? nota : a.nome, icone: a.icone, alvo, nota: a.id === 'outra' ? '' : nota, em: Date.now() };
      t.acao = acao;
      pintarToken(t);
      const reg = { mesa_id: mesa.id, autor: eu, autor_nome: nomeDoAutor(), token_nome: t.nome, acao: acao.nome, icone: a.icone, alvo, nota: acao.nota };
      const [r1, r2] = await Promise.all([sb.from('mesa_tokens').update({ acao }).eq('id', t.id), sb.from('mesa_acoes').insert(reg).select().single()]);
      if (r1.error) return U.aviso(App.traduzirErro(r1.error), 'erro');
      if (r2.data) adicionarFeed(r2.data);
      $('#ac-nota', s).value = '';
    }

    async function limparAcao() {
      const t = tokens.get(agindo);
      if (!t) return;
      t.acao = null;
      pintarToken(t);
      persistirToken(t, { acao: null });
    }

    async function novaRodada() {
      if (!mesa) return;
      tokens.forEach((t) => {
        t.acao = null;
        pintarToken(t);
      });
      const { error } = await sb.from('mesa_tokens').update({ acao: null }).eq('mesa_id', mesa.id);
      if (error) U.aviso(App.traduzirErro(error), 'erro');
      else U.aviso('Nova rodada: as ações foram limpas.', 'sucesso');
    }

    const htmlFeed = (x) => `<li class="feed-item"><b>${esc(x.icone || '')} ${esc(x.token_nome || x.autor_nome || '')}</b> <span>${esc(x.acao || '')}${x.alvo ? ` <i>→ ${esc(x.alvo)}</i>` : ''}${x.nota ? ` — “${esc(x.nota)}”` : ''}</span><time>${U.dataHora(x.criado_em)}</time></li>`;

    function atualizarFeed() {
      const ul = $('#ac-feed', corpo);
      if (!ul) return;
      ul.innerHTML = feed.length ? feed.map(htmlFeed).join('') : '<li class="vazio">Nenhuma ação declarada ainda.</li>';
    }

    function adicionarFeed(x) {
      if (feed.find((f) => f.id === x.id)) return;
      feed.unshift(x);
      feed = feed.slice(0, 30);
      atualizarFeed();
    }

    function montarDados() {
      const s = sec('dados');
      s.innerHTML = `
        <div class="bloco">
          ${mestre ? `<label class="interruptor"><input type="checkbox" id="md-aparecer" ${Dados.aparecer() ? 'checked' : ''}><span><b>Aparecer na mesa</b> — desligado: só você vê seus dados rolando.</span></label>` : ''}
          <div class="botoes-dados">${[4, 6, 8, 10, 12, 20].map((l) => `<button type="button" class="dado-botao" data-dado="${l}"><span>d${l}</span></button>`).join('')}</div>
          <div class="expressao-linha">
            <input type="text" id="md-expr" placeholder="Ex.: 2d6+1d4+3" aria-label="Expressão de dados">
            <button type="button" class="botao botao-fantasma pequeno" id="md-limpar">Limpar</button>
            <button type="button" class="botao botao-rolar" id="md-rolar">⚄ Rolar</button>
          </div>
          <p class="dica">Clique nos dados para montar a rolagem. Todos na mesa veem os dados rolando.</p>
        </div>
        <h4 class="mesa-subtitulo">Últimas rolagens</h4>
        <ul class="feed" id="md-hist"></ul>`;
      const expr = $('#md-expr', s);
      $('#md-aparecer', s)?.addEventListener('change', (e) => Dados.definirAparecer(e.target.checked));
      $$('[data-dado]', s).forEach((b) =>
        b.addEventListener('click', () => {
          const lados = b.dataset.dado;
          const termos = expr.value.replace(/\s+/g, '');
          const re = new RegExp(`(^|\\+)(\\d*)d${lados}(?=$|\\+)`);
          if (re.test(termos)) expr.value = termos.replace(re, (m, pre, q) => `${pre}${(Number(q) || 1) + 1}d${lados}`);
          else expr.value = termos ? `${termos}+1d${lados}` : `1d${lados}`;
        })
      );
      $('#md-limpar', s).addEventListener('click', () => (expr.value = ''));
      const rolar = async () => {
        if (!expr.value.trim()) return U.aviso('Escolha algum dado primeiro.');
        let r;
        try {
          r = Dados.rolarExpressao(expr.value);
        } catch (e) {
          return U.aviso(e.message, 'erro');
        }
        const resumo = r.partes.map((p) => (p.valores.length ? `[${p.valores.join(', ')}]` : p.texto)).join(' ');
        const linha = {
          id: `local-${Date.now()}`,
          autor: eu,
          autor_nome: Dados.nomeAutor(),
          titulo: r.expressao,
          resultado: resumo,
          total: r.total,
          detalhe: { tipo: 'livre', partes: r.partes },
          secreta: mestre && !Dados.aparecer(),
          criado_em: new Date().toISOString()
        };
        animarRolagem(linha);
        registrarHistorico(linha);
        Dados.registrar(linha.titulo, linha.resultado, linha.total, linha.detalhe);
      };
      $('#md-rolar', s).addEventListener('click', rolar);
      expr.addEventListener('keydown', (e) => e.key === 'Enter' && rolar());
      atualizarHistorico();
    }

    const htmlRolagem = (x) => `<li class="feed-item ${x.secreta ? 'secreta' : ''}"><b>${esc(x.autor_nome || 'Alguém')}</b> <span>${esc(x.titulo || '')} = <strong>${x.total != null ? x.total : ''}</strong>${x.secreta ? ' <em>(oculta)</em>' : ''}</span><time>${U.dataHora(x.criado_em)}</time></li>`;

    function atualizarHistorico() {
      const ul = $('#md-hist', corpo);
      if (ul) ul.innerHTML = historico.length ? historico.map(htmlRolagem).join('') : '<li class="vazio">Nenhuma rolagem ainda.</li>';
    }

    function registrarHistorico(l) {
      historico.unshift(l);
      historico = historico.slice(0, 12);
      atualizarHistorico();
    }

    function montarPersonagens() {
      const s = sec('pers');
      s.innerHTML = `
        <div class="bloco">
          <button type="button" class="botao" id="pe-novo">+ ${mestre ? 'Adicionar token' : 'Adicionar meu personagem'}</button>
        </div>
        <ul class="lista-tokens" id="pe-lista"></ul>`;
      $('#pe-novo', s).addEventListener('click', () => editarToken(null));
      $('#pe-lista', s).addEventListener('click', (e) => {
        const b = e.target.closest('[data-pe]');
        if (!b) return;
        const t = tokens.get(b.closest('li').dataset.id);
        if (!t) return;
        const a = b.dataset.pe;
        if (a === 'ver') focarToken(t);
        else if (a === 'editar') editarToken(t);
        else if (a === 'ocultar') alternarOculto(t);
        else if (a === 'apagar') apagarToken(t);
      });
      atualizarPersonagens();
    }

    function atualizarPersonagens() {
      const ul = $('#pe-lista', corpo);
      if (!ul) return;
      const lista = Array.from(tokens.values());
      ul.innerHTML = lista.length
        ? lista
            .map((t) => {
              const meu = podeAgir(t);
              return `<li data-id="${t.id}" class="${sel === t.id ? 'sel' : ''} ${t.escondido ? 'escondido' : ''}">
                <span class="avatar" style="--cor:${esc(t.cor)};${t.imagem ? `background-image:${urlCss(t.imagem)}` : ''}">${t.imagem ? '' : esc((t.nome || '?').charAt(0).toUpperCase())}</span>
                <span class="info"><b>${esc(t.nome || 'Sem nome')}</b><small>${esc((TIPOS.find((x) => x.id === t.tipo) || {}).nome || '')}${t.escondido ? ' · oculto' : ''}${t.acao ? ` · ${esc(t.acao.icone || '')} ${esc(t.acao.nome || '')}` : ''}</small></span>
                <span class="mini-acoes">
                  <button type="button" class="botao-icone" data-pe="ver" title="Centralizar no mapa">◎</button>
                  ${meu ? '<button type="button" class="botao-icone" data-pe="editar" title="Editar">✎</button>' : ''}
                  ${mestre ? `<button type="button" class="botao-icone" data-pe="ocultar" title="${t.escondido ? 'Revelar' : 'Ocultar dos jogadores'}">${t.escondido ? '◉' : '⊘'}</button>` : ''}
                  ${meu ? '<button type="button" class="botao-icone perigo" data-pe="apagar" title="Remover">✕</button>' : ''}
                </span></li>`;
            })
            .join('')
        : '<li class="vazio">Nenhum token na mesa.</li>';
    }

    function focarToken(t) {
      const c = centroDe(t);
      cam.x = wrap.clientWidth / 2 - c.x * cam.z;
      cam.y = wrap.clientHeight / 2 - c.y * cam.z;
      aplicarCam();
      selecionar(t.id);
      const el = els.get(t.id);
      if (el) {
        el.classList.remove('destaque');
        void el.offsetWidth;
        el.classList.add('destaque');
      }
    }

    async function alternarOculto(t) {
      t.escondido = !t.escondido;
      pintarToken(t);
      atualizarPersonagens();
      if (t.escondido) enviar('ocultar', { id: t.id });
      persistirToken(t, { escondido: t.escondido });
    }

    async function apagarToken(t) {
      if (!confirm(`Remover "${t.nome || 'token'}" da mesa?`)) return;
      const { error } = await sb.from('mesa_tokens').delete().eq('id', t.id);
      if (error) return U.aviso(App.traduzirErro(error), 'erro');
      tokens.delete(t.id);
      remover(t.id);
      if (sel === t.id) sel = null;
      atualizarAcoes();
      atualizarPersonagens();
    }

    async function editarToken(t) {
      const novo = !t;
      const ficha = App.ficha?.dados;
      const base = t
        ? { ...t }
        : {
            nome: !mestre && ficha?.nome ? ficha.nome : '',
            imagem: !mestre && ficha?.sobre?.imagem ? ficha.sobre.imagem : '',
            tamanho: 1,
            cor: CORES[0],
            tipo: mestre ? 'npc' : 'jogador',
            dono: mestre ? null : eu,
            escondido: false
          };
      let jogadores = [];
      let ameacas = [];
      if (mestre) {
        const [j, a] = await Promise.all([sb.from('perfis').select('id,nome,usuario').eq('papel', 'jogador'), sb.from('ameacas').select('id,dados')]);
        jogadores = j.data || [];
        ameacas = a.data || [];
      }
      const html = `
        <form class="form-token" id="ft">
          ${
            mestre
              ? `<div class="grade-campos">
                  <label class="campo"><span>Tipo</span><select id="ft-tipo">${TIPOS.map((x) => `<option value="${x.id}" ${x.id === base.tipo ? 'selected' : ''}>${x.nome}</option>`).join('')}</select></label>
                  <label class="campo" id="ft-dono-c"><span>Jogador dono</span><select id="ft-dono"><option value="">—</option>${jogadores.map((j) => `<option value="${j.id}" ${j.id === base.dono ? 'selected' : ''}>${esc(j.nome || j.usuario)}</option>`).join('')}</select></label>
                </div>
                <label class="campo" id="ft-ameaca-c"><span>Preencher a partir de uma Ameaça</span><select id="ft-ameaca"><option value="">—</option>${ameacas.map((a) => `<option value="${a.id}">${esc(a.dados?.nome || 'Ameaça sem nome')}</option>`).join('')}</select></label>`
              : ''
          }
          <label class="campo"><span>Nome</span><input type="text" id="ft-nome" maxlength="40" value="${esc(base.nome)}" placeholder="Nome no mapa"></label>
          <div class="campo">
            <span>Imagem do token</span>
            <div class="campo-imagem"><div class="miniatura" id="ft-mini"></div>
              <div class="linha-botoes"><label class="botao botao-secundario pequeno">Enviar imagem<input type="file" id="ft-arq" accept="image/*" hidden></label>
              <button type="button" class="botao botao-fantasma pequeno" id="ft-rem">Remover</button></div></div>
            <input type="url" id="ft-url" placeholder="…ou cole um link de imagem" value="${esc(base.imagem && !base.imagem.startsWith('data:') ? base.imagem : '')}">
          </div>
          <div class="grade-campos">
            <label class="campo"><span>Tamanho</span><select id="ft-tam">${TAMANHOS.map((x) => `<option value="${x.v}" ${Number(base.tamanho) === x.v ? 'selected' : ''}>${x.n}</option>`).join('')}</select></label>
            <div class="campo"><span>Cor do anel</span><div class="cores" id="ft-cores">${CORES.map((c) => `<button type="button" class="cor ${c === base.cor ? 'ativa' : ''}" data-cor="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')}</div></div>
          </div>
          ${mestre ? `<label class="interruptor"><input type="checkbox" id="ft-oculto" ${base.escondido ? 'checked' : ''}><span><b>Oculto aos jogadores</b> — só você vê este token.</span></label>` : ''}
          <div class="modal-acoes"><button type="submit" class="botao">${novo ? 'Colocar na mesa' : 'Salvar'}</button><button type="button" class="botao botao-fantasma" id="ft-cancelar">Cancelar</button></div>
        </form>`;
      U.modal(novo ? 'Novo token' : 'Editar token', html, (m, fechar) => {
        let imagem = base.imagem || '';
        let cor = base.cor;
        const mini = $('#ft-mini', m);
        const pintarMini = () => {
          mini.style.backgroundImage = imagem ? urlCss(imagem) : '';
          mini.textContent = imagem ? '' : 'Sem imagem';
        };
        pintarMini();
        $('#ft-arq', m).addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try {
            U.aviso('Enviando imagem…');
            imagem = await U.enviarImagem(f, 'token');
            $('#ft-url', m).value = '';
            pintarMini();
            U.aviso('Imagem enviada!', 'sucesso');
          } catch (err) {
            U.aviso(App.traduzirErro(err), 'erro');
          }
          e.target.value = '';
        });
        $('#ft-url', m).addEventListener('input', (e) => {
          if (e.target.value.trim()) {
            imagem = e.target.value.trim();
            pintarMini();
          }
        });
        $('#ft-rem', m).addEventListener('click', () => {
          imagem = '';
          $('#ft-url', m).value = '';
          pintarMini();
        });
        $('#ft-cores', m).addEventListener('click', (e) => {
          const b = e.target.closest('[data-cor]');
          if (!b) return;
          cor = b.dataset.cor;
          $$('.cor', m).forEach((x) => x.classList.toggle('ativa', x === b));
        });
        $('#ft-cancelar', m).addEventListener('click', fechar);
        if (mestre) {
          const tipo = $('#ft-tipo', m);
          const mostrar = () => {
            $('#ft-dono-c', m).hidden = tipo.value !== 'jogador';
            $('#ft-ameaca-c', m).hidden = tipo.value === 'jogador' || !ameacas.length;
          };
          tipo.addEventListener('change', mostrar);
          mostrar();
          $('#ft-ameaca', m).addEventListener('change', (e) => {
            const a = ameacas.find((x) => x.id === e.target.value);
            if (!a) return;
            $('#ft-nome', m).value = a.dados?.nome || '';
            imagem = a.dados?.imagem || '';
            pintarMini();
            const mapaTam = { pequeno: 0.5, medio: 1, grande: 2, enorme: 3, colossal: 4 };
            const v = mapaTam[a.dados?.tamanho];
            if (v) $('#ft-tam', m).value = String(v);
            $('#ft-tipo', m).value = 'ameaca';
            mostrar();
          });
          $('#ft-dono', m).addEventListener('change', async (e) => {
            if (!e.target.value || $('#ft-nome', m).value.trim()) return;
            const { data } = await sb.from('fichas').select('dados').eq('dono', e.target.value).maybeSingle();
            if (data?.dados) {
              $('#ft-nome', m).value = data.dados.nome || '';
              imagem = data.dados.sobre?.imagem || imagem;
              pintarMini();
            }
          });
        }
        $('#ft', m).addEventListener('submit', async (e) => {
          e.preventDefault();
          const campos = {
            nome: $('#ft-nome', m).value.trim() || 'Sem nome',
            imagem,
            tamanho: Number($('#ft-tam', m).value),
            cor
          };
          if (mestre) {
            campos.tipo = $('#ft-tipo', m).value;
            campos.dono = campos.tipo === 'jogador' ? $('#ft-dono', m).value || null : null;
            campos.escondido = $('#ft-oculto', m).checked;
          }
          if (novo) {
            const c = encaixarCentro(paraMapa(wrap.getBoundingClientRect().left + wrap.clientWidth / 2, wrap.getBoundingClientRect().top + wrap.clientHeight / 2));
            const px = cen.celula * campos.tamanho;
            const linha = { mesa_id: mesa.id, ...campos, x: Math.round(c.x - px / 2), y: Math.round(c.y - px / 2) };
            if (!mestre) {
              linha.tipo = 'jogador';
              linha.dono = eu;
              linha.escondido = false;
            }
            const { data, error } = await sb.from('mesa_tokens').insert(linha).select().single();
            if (error) return U.aviso(App.traduzirErro(error), 'erro');
            tokens.set(data.id, { ...data, x: Number(data.x), y: Number(data.y), tamanho: Number(data.tamanho) });
            pintarToken(tokens.get(data.id));
            if (data.dono === eu && !agindo) agindo = data.id;
          } else {
            Object.assign(t, campos);
            pintarToken(t);
            const { error } = await sb.from('mesa_tokens').update(campos).eq('id', t.id);
            if (error) return U.aviso(App.traduzirErro(error), 'erro');
          }
          atualizarAcoes();
          atualizarPersonagens();
          fechar();
        });
      });
    }

    function montarCenario() {
      const s = sec('cenario');
      s.innerHTML = `
        <div class="bloco">
          <label class="campo"><span>Cena</span><select id="ce-mesa"></select></label>
          <div class="linha-botoes">
            <button type="button" class="botao pequeno" id="ce-nova">+ Nova cena</button>
            <button type="button" class="botao botao-fantasma pequeno perigo" id="ce-excluir">Excluir</button>
          </div>
          <label class="campo"><span>Nome da cena</span><input type="text" id="ce-nome" maxlength="60"></label>
          <div class="estado-mesa" id="ce-estado"></div>
          <button type="button" class="botao botao-rolar" id="ce-ativar">Mostrar aos jogadores</button>
        </div>
        <div class="bloco">
          <h4 class="mesa-subtitulo">Imagem de fundo</h4>
          <div class="campo-imagem"><div class="miniatura grande" id="ce-mini"></div>
            <div class="linha-botoes"><label class="botao botao-secundario pequeno">Enviar imagem<input type="file" id="ce-arq" accept="image/*" hidden></label>
            <button type="button" class="botao botao-fantasma pequeno" id="ce-rem">Remover</button></div></div>
          <label class="campo"><span>…ou link da imagem</span><input type="url" id="ce-url" placeholder="https://"></label>
        </div>
        <div class="bloco">
          <h4 class="mesa-subtitulo">Grade</h4>
          <label class="interruptor"><input type="checkbox" data-cen="grade"><span>Mostrar grade</span></label>
          <label class="interruptor"><input type="checkbox" data-cen="encaixe"><span>Encaixar tokens na grade</span></label>
          <label class="campo"><span>Tamanho da casa: <b data-v="celula"></b> px</span><input type="range" min="24" max="200" step="1" data-cen="celula"></label>
          <label class="campo"><span>Deslocar grade na horizontal: <b data-v="dx"></b> px</span><input type="range" min="-100" max="100" step="1" data-cen="dx"></label>
          <label class="campo"><span>Deslocar grade na vertical: <b data-v="dy"></b> px</span><input type="range" min="-100" max="100" step="1" data-cen="dy"></label>
          <label class="campo"><span>Opacidade da grade: <b data-v="opacidade"></b></span><input type="range" min="0.05" max="0.9" step="0.01" data-cen="opacidade"></label>
          <div class="grade-campos">
            <label class="campo"><span>Cor da grade</span><input type="color" data-cen="corGrade"></label>
            <label class="campo"><span>Cada casa vale</span><input type="number" min="0" step="0.1" data-cen="metros"></label>
            <label class="campo"><span>Unidade</span><input type="text" maxlength="8" data-cen="unidade" placeholder="m"></label>
          </div>
        </div>
        <div class="bloco">
          <h4 class="mesa-subtitulo">Tamanho do mapa (sem imagem)</h4>
          <div class="grade-campos">
            <label class="campo"><span>Largura (px)</span><input type="number" min="400" max="8000" step="50" data-cen="largura"></label>
            <label class="campo"><span>Altura (px)</span><input type="number" min="400" max="8000" step="50" data-cen="altura"></label>
          </div>
          <p class="dica">Com imagem de fundo, o mapa usa o tamanho da própria imagem.</p>
        </div>`;

      const sel = $('#ce-mesa', s);
      sel.addEventListener('change', async () => {
        const m = mesas.find((x) => x.id === sel.value);
        if (m) {
          await abrirMesa(m);
          sincronizarCampos();
        }
      });
      $('#ce-nova', s).addEventListener('click', async () => {
        const { data, error } = await sb.from('mesas').insert({ nome: `Cena ${mesas.length + 1}`, cenario: CENARIO_PADRAO }).select().single();
        if (error) return U.aviso(App.traduzirErro(error), 'erro');
        mesas.push(data);
        await abrirMesa(data);
        abaAtual = 'cenario';
        montarAbas();
      });
      $('#ce-excluir', s).addEventListener('click', async () => {
        if (!mesa || !confirm(`Excluir a cena "${mesa.nome}" e todos os seus tokens?`)) return;
        const { error } = await sb.from('mesas').delete().eq('id', mesa.id);
        if (error) return U.aviso(App.traduzirErro(error), 'erro');
        mesas = mesas.filter((x) => x.id !== mesa.id);
        if (!mesas.length) {
          const { data } = await sb.from('mesas').insert({ nome: 'Cena 1', cenario: CENARIO_PADRAO }).select().single();
          mesas.push(data);
        }
        await abrirMesa(mesas[0]);
        abaAtual = 'cenario';
        montarAbas();
      });
      $('#ce-nome', s).addEventListener(
        'input',
        U.atraso(async (e) => {
          const nome = e.target.value.trim() || 'Cena sem nome';
          mesa.nome = nome;
          await sb.from('mesas').update({ nome }).eq('id', mesa.id);
          const o = $(`option[value="${mesa.id}"]`, sel);
          if (o) o.textContent = nome + (mesa.ativa ? ' ● ativa' : '');
        }, 500)
      );
      $('#ce-ativar', s).addEventListener('click', async () => {
        const novoEstado = !mesa.ativa;
        if (novoEstado) {
          const r = await sb.from('mesas').update({ ativa: false }).neq('id', mesa.id);
          if (r.error) return U.aviso(App.traduzirErro(r.error), 'erro');
          mesas.forEach((x) => (x.ativa = false));
        }
        const { error } = await sb.from('mesas').update({ ativa: novoEstado }).eq('id', mesa.id);
        if (error) return U.aviso(App.traduzirErro(error), 'erro');
        mesa.ativa = novoEstado;
        sincronizarCampos();
        U.aviso(novoEstado ? 'Os jogadores agora veem esta cena.' : 'Cena escondida dos jogadores.', 'sucesso');
      });

      const trocarImagem = async (url) => {
        cen.imagem = url;
        if (url) {
          await new Promise((res) => {
            const im = new Image();
            im.onload = () => {
              if (im.naturalWidth >= 200 && im.naturalHeight >= 200) {
                cen.largura = Math.min(8000, im.naturalWidth);
                cen.altura = Math.min(8000, im.naturalHeight);
              }
              res();
            };
            im.onerror = res;
            im.src = url;
          });
        }
        aplicarCenario();
        ajustar();
        sincronizarCampos();
        await salvarCenario.agora();
      };
      $('#ce-arq', s).addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          U.aviso('Enviando imagem do cenário…');
          const url = await U.enviarImagem(f, 'cenario', 20);
          await trocarImagem(url);
          U.aviso('Cenário atualizado!', 'sucesso');
        } catch (err) {
          U.aviso(App.traduzirErro(err), 'erro');
        }
        e.target.value = '';
      });
      $('#ce-url', s).addEventListener('change', (e) => e.target.value.trim() && trocarImagem(e.target.value.trim()));
      $('#ce-rem', s).addEventListener('click', () => trocarImagem(''));

      $$('[data-cen]', s).forEach((inp) => {
        const k = inp.dataset.cen;
        inp.addEventListener('input', () => {
          if (inp.type === 'checkbox') cen[k] = inp.checked;
          else if (inp.type === 'range' || inp.type === 'number') cen[k] = Number(inp.value);
          else cen[k] = inp.value;
          if (k === 'largura' || k === 'altura') cen[k] = Math.min(8000, Math.max(400, cen[k] || 400));
          aplicarCenario();
          $$(`[data-v="${k}"]`, s).forEach((b) => (b.textContent = inp.type === 'range' ? inp.value : ''));
          salvarCenario();
        });
      });
      sincronizarCampos();
    }

    function sincronizarCampos() {
      const s = sec('cenario');
      if (!s || !mesa) return;
      const seletor = $('#ce-mesa', s);
      seletor.innerHTML = mesas.map((m) => `<option value="${m.id}" ${m.id === mesa.id ? 'selected' : ''}>${esc(m.nome)}${m.ativa ? ' ● ativa' : ''}</option>`).join('');
      $('#ce-nome', s).value = mesa.nome || '';
      $('#ce-estado', s).innerHTML = mesa.ativa ? '<span class="selo-ativa">● Os jogadores estão vendo esta cena</span>' : '<span class="selo-inativa">○ Cena em preparação — jogadores não veem</span>';
      $('#ce-ativar', s).textContent = mesa.ativa ? 'Esconder dos jogadores' : 'Mostrar aos jogadores';
      const mini = $('#ce-mini', s);
      mini.style.backgroundImage = cen.imagem ? urlCss(cen.imagem) : '';
      mini.textContent = cen.imagem ? '' : 'Sem imagem';
      $('#ce-url', s).value = cen.imagem && !cen.imagem.startsWith('data:') && !cen.imagem.includes('/storage/') ? cen.imagem : '';
      $$('[data-cen]', s).forEach((inp) => {
        const k = inp.dataset.cen;
        if (inp.type === 'checkbox') inp.checked = !!cen[k];
        else inp.value = cen[k] ?? '';
        $$(`[data-v="${k}"]`, s).forEach((b) => (b.textContent = cen[k]));
      });
    }

    const aoTokenRealtime = (p) => {
      const ev = p.eventType;
      if (ev === 'DELETE') {
        const id = p.old?.id;
        if (id && tokens.has(id)) {
          tokens.delete(id);
          remover(id);
          atualizarAcoes();
          atualizarPersonagens();
        }
        return;
      }
      const n = p.new;
      if (!mesa || n.mesa_id !== mesa.id) return;
      if (!mestre && n.escondido) {
        if (tokens.has(n.id)) {
          tokens.delete(n.id);
          remover(n.id);
          atualizarPersonagens();
        }
        return;
      }
      if (arrasto && arrasto.id === n.id) return;
      const novo = !tokens.has(n.id);
      const t = { ...(tokens.get(n.id) || {}), ...n, x: Number(n.x), y: Number(n.y), tamanho: Number(n.tamanho) };
      tokens.set(n.id, t);
      pintarToken(t);
      if (novo || ev === 'INSERT') atualizarAcoes();
      atualizarPersonagens();
    };

    const aoMesaRealtime = async (p) => {
      if (mestre) {
        if (p.eventType === 'UPDATE' || p.eventType === 'INSERT') {
          const i = mesas.findIndex((m) => m.id === p.new.id);
          if (i >= 0 && p.new.id !== mesa?.id) mesas[i] = { ...mesas[i], ...p.new };
        }
        return;
      }
      if (p.eventType === 'DELETE') {
        if (mesa && p.old?.id === mesa.id) await carregarComoJogador();
        return;
      }
      const n = p.new;
      if (n.ativa && (!mesa || mesa.id !== n.id)) {
        await abrirMesa(n);
        U.aviso('A mestre abriu uma nova cena.', 'info');
      } else if (n.ativa && mesa && mesa.id === n.id) {
        mesa = { ...mesa, ...n };
        cen = { ...CENARIO_PADRAO, ...(n.cenario || {}) };
        aplicarCenario();
      } else if (!n.ativa && mesa && mesa.id === n.id) {
        await carregarComoJogador();
      }
    };

    async function carregarComoJogador() {
      const { data } = await sb.from('mesas').select('*').eq('ativa', true).limit(1);
      if (data && data[0]) await abrirMesa(data[0]);
      else montarVazio();
    }

    const iniciarCanal = () => {
      canal = sb
        .channel('oblivio-mesa', { config: { broadcast: { self: false } } })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mesa_tokens' }, aoTokenRealtime)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mesas' }, aoMesaRealtime)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mesa_acoes' }, (p) => {
          if (mesa && p.new.mesa_id === mesa.id && p.new.autor !== eu) adicionarFeed(p.new);
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rolagens' }, (p) => {
          const l = p.new;
          if (!l || l.autor === eu || animados.has(l.id)) return;
          animados.add(l.id);
          animarRolagem(l);
          registrarHistorico(l);
        })
        .on('broadcast', { event: 'mover' }, ({ payload }) => {
          if (!mesa || payload.mesa !== mesa.id) return;
          const t = tokens.get(payload.id);
          if (!t || (arrasto && arrasto.id === t.id)) return;
          t.x = payload.x;
          t.y = payload.y;
          const el = els.get(t.id);
          if (el) {
            el.classList.add('suave');
            el.style.left = `${t.x}px`;
            el.style.top = `${t.y}px`;
          }
        })
        .on('broadcast', { event: 'regua' }, ({ payload }) => {
          if (!mesa || payload.mesa !== mesa.id) return;
          reguas.set(payload.de, { a: payload.a, b: payload.b, cor: payload.cor || '#d8c28a', nome: payload.nome });
          desenharReguas();
          if (payload.fim) agendarSumirRegua(payload.de);
          else clearTimeout(temporizadoresRegua.get(payload.de));
        })
        .on('broadcast', { event: 'ping' }, ({ payload }) => {
          if (mesa && payload.mesa === mesa.id) ping({ x: payload.x, y: payload.y }, payload.cor);
        })
        .on('broadcast', { event: 'ocultar' }, ({ payload }) => {
          if (mestre || !mesa || payload.mesa !== mesa.id) return;
          if (tokens.has(payload.id)) {
            tokens.delete(payload.id);
            remover(payload.id);
            atualizarAcoes();
            atualizarPersonagens();
          }
        })
        .subscribe();
    };

    const pararPA = Acoes.ouvir(desenharPA);
    if (!mestre) App.aoFichaRemota(() => Acoes.notificar());
    App.aoSair(() => {
      pararPA();
      encerrado = true;
      window.removeEventListener('resize', ajustarAltura);
      document.removeEventListener('keydown', teclas);
      clearTimeout(timerDados);
      temporizadoresRegua.forEach(clearTimeout);
      if (canal) sb.removeChannel(canal);
      if (ctxAudio) {
        try {
          ctxAudio.close();
        } catch (e) {}
      }
      container.style.height = '';
    });

    const { data: hist } = await sb.from('rolagens').select('*').order('criado_em', { ascending: false }).limit(12);
    historico = hist || [];
    (hist || []).forEach((h) => animados.add(h.id));

    if (mestre) {
      const { data } = await sb.from('mesas').select('*').order('criado_em', { ascending: true });
      mesas = data || [];
      if (!mesas.length) {
        const { data: nova, error } = await sb.from('mesas').insert({ nome: 'Cena 1', cenario: CENARIO_PADRAO, ativa: true }).select().single();
        if (error) {
          container.innerHTML = `<div class="painel"><h3>Mesa indisponível</h3><p>${esc(App.traduzirErro(error))}</p><p class="dica">Rode o arquivo <b>supabase/atualizacao-v4.sql</b> no SQL Editor do Supabase.</p></div>`;
          return;
        }
        mesas = [nova];
      }
      let ultima = null;
      try {
        ultima = sessionStorage.getItem('oblivio-mesa-ultima');
      } catch (e) {}
      const inicial = mesas.find((m) => m.id === ultima) || mesas.find((m) => m.ativa) || mesas[0];
      iniciarCanal();
      await abrirMesa(inicial);
      abaAtual = 'acoes';
      montarAbas();
    } else {
      const { data, error } = await sb.from('mesas').select('*').eq('ativa', true).limit(1);
      if (error) {
        container.innerHTML = `<div class="painel"><h3>Mesa indisponível</h3><p>${esc(App.traduzirErro(error))}</p><p class="dica">Peça à mestre para rodar o arquivo <b>supabase/atualizacao-v4.sql</b>.</p></div>`;
        return;
      }
      iniciarCanal();
      if (data && data[0]) await abrirMesa(data[0]);
      else montarVazio();
    }
    escolherFerramenta('mover');
    if (encerrado) return;
    return { animarRolagem };
  };

  return { render };
})();
