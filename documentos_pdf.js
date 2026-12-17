// SGO_RA no celular — Documentos avulsos da ficha (Encaminhamento, Atestado fisioterapêutico,
// Declaração de comparecimento, Receituário livre).
// Mesmo desenho do aplicativo Documentos RA (textos e posições do notebook) e o PDF sai trancado contra
// edição (padrão do PDF, revisão 4, AES-128; senha de edição sorteada na hora e descartada).
// O fundo e a assinatura NÃO ficam no GitHub: chegam do notebook pelo Google Drive, criptografados
// (recurso "documentos"). Tudo acontece dentro do aparelho.
// © 2026 Marcia Sales. Todos os direitos reservados.
(function () {
  let L = null;
  const W = 595.28, H = 841.89;
  const X = W * 0.10, LARG = W * 0.80, TAM = 12, ENTRE = 18;

  function limpar(font, t) {
    let s = '';
    for (const ch of String(t || '').replace(/\r/g, '').replace(/\t/g, ' ')) {
      if (ch === '\n') { s += ch; continue; }
      try { font.widthOfTextAtSize(ch, TAM); s += ch; } catch { s += '?'; }
    }
    return s;
  }
  function quebrar(texto, font, tam, larg) {
    const linhas = [];
    for (const par of texto.split('\n')) {
      if (!par.trim()) { linhas.push({ t: '', fim: true }); continue; }
      let atual = '';
      for (const palavra of par.trim().split(/ +/)) {
        const teste = atual ? atual + ' ' + palavra : palavra;
        if (font.widthOfTextAtSize(teste, tam) <= larg) { atual = teste; continue; }
        if (atual) linhas.push({ t: atual, fim: false });
        let p = palavra;
        while (font.widthOfTextAtSize(p, tam) > larg) {
          let n = p.length; while (n > 1 && font.widthOfTextAtSize(p.slice(0, n), tam) > larg) n--;
          linhas.push({ t: p.slice(0, n), fim: false }); p = p.slice(n);
        }
        atual = p;
      }
      linhas.push({ t: atual, fim: true });
    }
    return linhas;
  }

  const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  // como o dataExtensoOpcional do notebook: sem data, vale a de hoje
  const extenso = (iso) => { let d; if (iso) { const [a, m, dd] = iso.split('-').map(Number); d = new Date(a, m - 1, dd); } else d = new Date(); return `${String(d.getDate()).padStart(2, '0')} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
  const br = (iso) => { if (!iso) return ''; const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
  const bytesDe = (dataUrl) => { const b = atob(String(dataUrl).split(',')[1] || ''); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

  // nome da imagem de fundo no recurso do notebook; atestado e declaração já trazem o rodapé na imagem
  const MODELOS = {
    encaminhamento: { fundo: 'ENCAMINHAMENTO_TEMPLATE_B64', rodapeNaImagem: false, titulo: 'Encaminhamento' },
    atestado:       { fundo: 'ATESTADO_TEMPLATE_B64',       rodapeNaImagem: true,  titulo: 'Atestado fisioterapêutico' },
    declaracao:     { fundo: 'DECLARACAO_TEMPLATE_B64',     rodapeNaImagem: true,  titulo: 'Declaração de comparecimento' },
    receituario:    { fundo: 'RECEITUARIO_TEMPLATE_B64',    rodapeNaImagem: false, titulo: 'Receituário' },
  };

  async function montar(tipo, d, imagens) {
    const { PDFDocument, StandardFonts, rgb } = L;
    const preto = rgb(0, 0, 0);
    const M = MODELOS[tipo];
    if (!imagens[M.fundo] || !imagens.ASSINATURA_IMPRESSAO_B64) throw new Error('SEM_APARENCIA');
    const pdf = await PDFDocument.create();
    pdf.setTitle(M.titulo + (d.nome ? ' — ' + d.nome : ''));
    pdf.setAuthor('RA Fisioterapia e Osteopatia Ltda.');
    pdf.setLanguage('pt-BR');
    const times = await pdf.embedFont(StandardFonts.TimesRoman);
    const timesB = await pdf.embedFont(StandardFonts.TimesRomanBold);
    const fundo = await pdf.embedPng(bytesDe(imagens[M.fundo]));
    const assin = await pdf.embedPng(bytesDe(imagens.ASSINATURA_IMPRESSAO_B64));
    const LIMITE = M.rodapeNaImagem ? 780 : 770;
    let pg, y;
    const novaPagina = (topo) => {
      pg = pdf.addPage([W, H]);
      pg.drawImage(fundo, { x: 0, y: 0, width: W, height: H });
      if (!M.rodapeNaImagem) {
        pg.drawRectangle({ x: 0, y: 0, width: W, height: H - 785, color: rgb(0xcc / 255, 0xdf / 255, 0xdb / 255) });
        const rod = (t, yy) => pg.drawText(t, { x: (W - times.widthOfTextAtSize(t, 10)) / 2, y: H - yy, size: 10, font: times, color: preto });
        rod('RA FISIOTERAPIA E OSTEOPATIA LTDA — CNPJ 50.473.333/0001-06', 798);
        rod('Rua Visconde de Pirajá, 82 – sala 803 – Ipanema – Rio de Janeiro/RJ – CEP: 22410-000', 812);
      }
      y = topo;
    };
    const escrever = (t, x, base, f = times, tam = TAM) => pg.drawText(t, { x, y: H - base, size: tam, font: f, color: preto });
    const centro = (t, base, f = times, tam = TAM) => escrever(t, (W - f.widthOfTextAtSize(t, tam)) / 2, base, f, tam);
    let virarPagina = () => novaPagina(175);
    let limite = LIMITE;
    const garantir = (altura) => { if (y + altura > limite) virarPagina(); };
    const corpo = (texto) => {
      for (const l of quebrar(limpar(times, texto), times, TAM, LARG)) {
        garantir(ENTRE);
        const palavras = l.t.split(' ');
        if (l.t && !l.fim && palavras.length > 1) {
          const ocupado = palavras.reduce((s, p) => s + times.widthOfTextAtSize(p, TAM), 0);
          const vao = (LARG - ocupado) / (palavras.length - 1);
          let x = X; for (const p of palavras) { escrever(p, x, y + 12); x += times.widthOfTextAtSize(p, TAM) + vao; }
        } else if (l.t) escrever(l.t, X, y + 12);
        y += ENTRE;
      }
    };
    const aL = 112.5, aA = aL * 146 / 340;
    const assinatura = (espaco = 33) => {
      garantir(espaco + 18 + aA + 44);   // data e assinatura sempre juntas
      y += espaco;
      centro(limpar(times, 'Rio de Janeiro, ' + extenso(d.dataDoc)), y + 12); y += 18;
      pg.drawImage(assin, { x: (W - aL) / 2, y: H - (y + aA), width: aL, height: aA }); y += aA;
      centro('Dra. Raquel Abrantes Quintella', y + 12, timesB); y += 14;
      centro('Fisioterapeuta e Osteopata', y + 12); y += 14;
      centro('Crefito 2: 57198-F', y + 12);
    };

    if (tipo === 'encaminhamento') {
      novaPagina(267.7);
      const campo = (rot, val, x, base) => { escrever(rot, x, base, timesB); escrever(limpar(times, val), x + timesB.widthOfTextAtSize(rot + ' ', TAM), base); };
      campo('Nome:', d.nome, 41, 206);
      campo('Sexo:', d.sexo, 396.5, 206);
      campo('Nascimento:', d.nascimento ? br(d.nascimento) : '', 41, 232);
      campo('CPF:', d.cpf, 189.3, 232);
      for (const [titulo, texto] of [['EVOLUÇÃO', d.evolucao], ['ENCAMINHAMENTO', d.encaminhamento]]) {
        garantir(19.5 + 12 + 12 + ENTRE);
        y += 19.5; centro(titulo, y + 10, timesB); y += 12 + 12;
        corpo(texto);
      }
    } else if (tipo === 'atestado' || tipo === 'declaracao') {
      // textos copiados do _gerarEImprimirAtestado / _gerarEImprimirDeclaracao do notebook
      const texto = tipo === 'atestado'
        ? `Atesto para os devidos fins, que ${d.nome || ''}, portador(a) do RG nº ${d.identidade || ''} e CPF nº ${d.cpf || ''}, esteve sob os meus cuidados no dia ${d.data ? br(d.data) : '____/____/________'}, e necessita de ${d.dias ? String(d.dias).padStart(2, '0') : '__'} dia(s) de afastamento de suas atividades laborais e/ou escolares.`
        : `Declaro para os devidos fins, que ${d.nome || ''}, portador(a) do RG nº ${d.identidade || ''} e CPF nº ${d.cpf || ''}, compareceu ao meu consultório no dia ${d.data ? br(d.data) : '____/____/________'}, no intervalo de horário de ${d.horaIni || '__:__'}h às ${d.horaFim || '__:__'}h, para fins de tratamento de fisioterapia e osteopatia.`;
      novaPagina(204.6);
      const tam = 14, larg = timesB.widthOfTextAtSize(M.titulo, tam), xt = (W - larg) / 2;
      y += 19.5; escrever(M.titulo, xt, y + 12, timesB, tam);
      pg.drawLine({ start: { x: xt, y: H - (y + 14) }, end: { x: xt + larg, y: H - (y + 14) }, thickness: 0.8, color: preto });
      y += 14 + 30;
      corpo(texto);
    } else if (tipo === 'receituario') {
      novaPagina(139);
      corpo(d.texto);
    }
    assinatura();

    // ---------- páginas de fotos (só no encaminhamento e só se houver fotos) — igual ao Documentos RA ----------
    const secoes = tipo === 'encaminhamento'
      ? [['REGISTRO INICIAL', d.fotos && d.fotos.antes], ['REGISTRO ATUAL', d.fotos && d.fotos.depois]].filter(([, s]) => s && s.fotos && s.fotos.length)
      : [];
    if (secoes.length) {
      for (const [, s] of secoes) for (const f of s.fotos) f.img = await pdf.embedJpg(f.bytes);
      const folhas = pdf.getPages();
      const Y_NOME = 190, TOPO = 202, GAP = 16, LCOL = (LARG - GAP) / 2, LUNICA = 300;
      limite = LIMITE - 32;              // nas folhas de fotos, a assinatura fica mais longe do rodapé
      const ABAIXO = 14 + 12, CAB = 14 + 24, ASSIN = 24 + 18 + aA + 44;
      const linhasTexto = (t) => (t ? quebrar(limpar(times, t), times, TAM, LARG).length : 0);
      const linhasFotos = (s) => Math.ceil(s.fotos.length / 2);
      const fixo = secoes.reduce((t, [, s]) => t + CAB + linhasTexto(s.comentario) * ENTRE + 6 + linhasFotos(s) * ABAIXO, 0) + ASSIN;
      const nLinhas = secoes.reduce((t, [, s]) => t + linhasFotos(s), 0);
      const ultimaSecao = secoes.length - 1;
      const ensaiar = (h) => {
        let usadas = 1, yy = TOPO;
        const caber = (alt) => { if (yy + alt > limite) { usadas++; yy = TOPO; } };
        secoes.forEach(([, s], n) => {
          caber(CAB + Math.min(linhasTexto(s.comentario), 2) * ENTRE + 6 + h + ABAIXO + (n === ultimaSecao && s.fotos.length <= 2 ? ASSIN : 0)); yy += CAB;
          for (let k = 0; k < linhasTexto(s.comentario); k++) { caber(ENTRE); yy += ENTRE; }
          yy += 6;
          const nl = linhasFotos(s);
          for (let i = 0; i < nl; i++) { caber(h + ABAIXO + (n === ultimaSecao && i === nl - 1 ? ASSIN : 0)); yy += h + ABAIXO; }
        });
        return usadas;
      };
      let hFoto = (limite - TOPO - fixo) / nLinhas;
      if (hFoto >= 100) hFoto = Math.min(hFoto, 210);
      else {
        let melhor = 160, menos = ensaiar(160);
        for (let h = 155; h >= 100; h -= 5) { const f = ensaiar(h); if (f < menos) { menos = f; melhor = h; } }
        hFoto = melhor;
      }
      virarPagina = () => {
        novaPagina(TOPO); folhas.push(pg);
        escrever('Nome:', 41, Y_NOME, timesB);
        escrever(limpar(times, d.nome), 41 + timesB.widthOfTextAtSize('Nome: ', TAM), Y_NOME);
      };
      virarPagina();
      const moldura = (f, x, topo, w, h) => {
        const pad = 4, e = Math.min((w - 2 * pad) / f.img.width, (h - 2 * pad) / f.img.height);
        const iw = f.img.width * e, ih = f.img.height * e;
        const fw = iw + 2 * pad, fh = ih + 2 * pad, fx = x + (w - fw) / 2, base = H - (topo + h);
        pg.drawRectangle({ x: fx, y: base, width: fw, height: fh, color: rgb(0.70, 0.78, 0.76) });
        pg.drawRectangle({ x: fx + 0.6, y: base + 0.6, width: fw - 1.2, height: fh - 1.2, color: rgb(1, 1, 1) });
        pg.drawImage(f.img, { x: fx + pad, y: base + pad, width: iw, height: ih });
        if (f.data) { const t = limpar(times, f.data); escrever(t, x + (w - times.widthOfTextAtSize(t, 10)) / 2, topo + h + 12, times, 10); }
      };
      for (const [n, [titulo, s]] of secoes.entries()) {
        garantir(CAB + Math.min(linhasTexto(s.comentario), 2) * ENTRE + 6 + hFoto + ABAIXO + (n === ultimaSecao && s.fotos.length <= 2 ? ASSIN : 0));
        y += 14; centro(titulo, y + 10, timesB); y += 24;
        if (s.comentario) corpo(s.comentario);
        y += 6;
        for (let i = 0; i < s.fotos.length; i += 2) {
          const par = s.fotos.slice(i, i + 2);
          const ultima = n === ultimaSecao && i + 2 >= s.fotos.length;
          garantir(hFoto + ABAIXO + (ultima ? ASSIN : 0));
          if (par.length === 1) { const w = s.fotos.length === 1 ? LUNICA : LCOL; moldura(par[0], (W - w) / 2, y, w, hFoto); }
          else par.forEach((f, j) => moldura(f, X + j * (LCOL + GAP), y, LCOL, hFoto));
          y += hFoto + ABAIXO;
        }
      }
      assinatura(24);
      const total = folhas.length;
      folhas.forEach((folha, i) => {
        const t = `Página ${i + 1} de ${total}`;
        folha.drawText(t, { x: X + LARG - times.widthOfTextAtSize(t, 9), y: H - 781, size: 9, font: times, color: preto });
      });
    }
    return pdf.save({ useObjectStreams: false });
  }

  // ---------- proteção (igual ao Documentos RA) ----------
  const PAD = new Uint8Array([0x28,0xBF,0x4E,0x5E,0x4E,0x75,0x8A,0x41,0x64,0x00,0x4E,0x56,0xFF,0xFA,0x01,0x08,0x2E,0x2E,0x00,0xB6,0xD0,0x68,0x3E,0x80,0x2F,0x0C,0xA9,0xFE,0x64,0x53,0x69,0x7A]);
  const juntar = (...partes) => { const n = partes.reduce((s, p) => s + p.length, 0); const o = new Uint8Array(n); let i = 0; for (const p of partes) { o.set(p, i); i += p.length; } return o; };
  function md5(bytes) {
    const K = new Uint32Array(64), S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    const len = bytes.length, total = (((len + 8) >>> 6) + 1) * 64, m = new Uint8Array(total);
    m.set(bytes); m[len] = 0x80;
    const bits = len * 8; for (let i = 0; i < 8; i++) m[total - 8 + i] = Math.floor(bits / Math.pow(2, 8 * i)) & 255;
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const Mw = new Uint32Array(16);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) Mw[i] = m[off + i * 4] | (m[off + i * 4 + 1] << 8) | (m[off + i * 4 + 2] << 16) | (m[off + i * 4 + 3] << 24);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + K[i] + Mw[g]) >>> 0; A = D; D = C; C = B;
        B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    const o = new Uint8Array(16);
    [a0, b0, c0, d0].forEach((v, i) => { for (let j = 0; j < 4; j++) o[i * 4 + j] = (v >>> (8 * j)) & 255; });
    return o;
  }
  function rc4(key, data) {
    const S = new Uint8Array(256); for (let i = 0; i < 256; i++) S[i] = i;
    let j = 0; for (let i = 0; i < 256; i++) { j = (j + S[i] + key[i % key.length]) & 255; const t = S[i]; S[i] = S[j]; S[j] = t; }
    const o = new Uint8Array(data.length); let i = 0; j = 0;
    for (let k = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + S[i]) & 255; const t = S[i]; S[i] = S[j]; S[j] = t; o[k] = data[k] ^ S[(S[i] + S[j]) & 255]; }
    return o;
  }
  const xorK = (k, n) => k.map((b) => b ^ n);
  const PERM = (0xFFFFF000 | 0xC0 | 4 | 256 | 512 | 2048) | 0;
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

  async function proteger(bytes) {
    const { PDFDocument, PDFNumber, PDFString, PDFHexString, PDFDict, PDFArray, PDFRawStream } = L;
    const senha = crypto.getRandomValues(new Uint8Array(32));
    const id = crypto.getRandomValues(new Uint8Array(16));
    let h = md5(senha); for (let i = 0; i < 50; i++) h = md5(h);
    const kO = h.slice(0, 16);
    let O = rc4(kO, PAD); for (let i = 1; i <= 19; i++) O = rc4(xorK(kO, i), O);
    const p = new Uint8Array(4); new DataView(p.buffer).setInt32(0, PERM, true);
    let k = md5(juntar(PAD, O, p, id)); for (let i = 0; i < 50; i++) k = md5(k.slice(0, 16));
    const KEY = k.slice(0, 16);
    let U = rc4(KEY, md5(juntar(PAD, id))); for (let i = 1; i <= 19; i++) U = rc4(xorK(KEY, i), U);
    U = juntar(U, crypto.getRandomValues(new Uint8Array(16)));
    const cifrar = async (num, gen, dados) => {
      const ck = md5(juntar(KEY, new Uint8Array([num & 255, (num >> 8) & 255, (num >> 16) & 255, gen & 255, (gen >> 8) & 255]), new TextEncoder().encode('sAlT')));
      const iv = crypto.getRandomValues(new Uint8Array(16));
      const chave = await crypto.subtle.importKey('raw', ck, 'AES-CBC', false, ['encrypt']);
      return juntar(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, chave, dados)));
    };
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const ctx = pdf.context;
    const cifrarValor = async (v, num, gen) => {
      if (v instanceof PDFString || v instanceof PDFHexString) return PDFHexString.of(hex(await cifrar(num, gen, v.asBytes())));
      if (v instanceof PDFDict) { for (const [kk, vv] of v.entries()) v.set(kk, await cifrarValor(vv, num, gen)); return v; }
      if (v instanceof PDFArray) { for (let i = 0; i < v.size(); i++) v.set(i, await cifrarValor(v.get(i), num, gen)); return v; }
      return v;
    };
    for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
      const num = ref.objectNumber, gen = ref.generationNumber;
      if (obj instanceof PDFRawStream) {
        await cifrarValor(obj.dict, num, gen);
        ctx.assign(ref, PDFRawStream.of(obj.dict, await cifrar(num, gen, obj.contents)));
      } else await cifrarValor(obj, num, gen);
    }
    const cf = ctx.obj({ StdCF: ctx.obj({ CFM: 'AESV2', AuthEvent: 'DocOpen', Length: 16 }) });
    const enc = ctx.obj({ Filter: 'Standard', V: 4, R: 4, Length: 128, CF: cf, StmF: 'StdCF', StrF: 'StdCF',
      O: PDFHexString.of(hex(O)), U: PDFHexString.of(hex(U)), P: PDFNumber.of(PERM) });
    ctx.trailerInfo.Encrypt = ctx.register(enc);
    ctx.trailerInfo.ID = ctx.obj([PDFHexString.of(hex(id)), PDFHexString.of(hex(id))]);
    return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
  }

  // tipo: encaminhamento | atestado | declaracao | receituario; dados do paciente e do formulário;
  // imagens: as do recurso "documentos" que o notebook manda
  window.gerarDocumentoAvulsoPDF = async (tipo, dados, imagens) => {
    L = await carregarPdfLib();   // relatorios.js
    return proteger(await montar(tipo, dados, imagens));
  };
})();
