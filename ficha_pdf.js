// SGO_RA no celular — Exportar ficha: monta, no próprio aparelho, o PDF da "Ficha de avaliação osteopática"
// com a MESMA ordem, os mesmos rótulos e a mesma aparência da ficha impressa do notebook
// (_gerarHtmlFichaPaciente + estilos .pi-* / .fi-*): logo no alto e endereço no pé de cada folha, letra Times,
// 1. Dados cadastrais, e por fase: 2. Anamnese, 3. Exame físico, 4. Tratamento e evolução; no fim, data e assinatura.
// A assinatura NÃO fica no GitHub: chega do notebook pelo Google Drive, criptografada (recurso "documentos").
// © 2026 Marcia Sales. Todos os direitos reservados.
(function () {
  const W = 595.28, H = 841.89, MM = 72 / 25.4;
  const ML = 14 * MM, MR = 14 * MM, LARG = W - ML - MR;
  const TOPO = H - 32 * MM;             // onde o texto começa (abaixo da logo)
  const PE = 21 * MM;                   // até onde o texto vai (acima do endereço)
  const PX = 0.75;                      // 1 px do notebook = 0,75 pt
  const T = 12 * PX, LH = T * 1.4;      // letra 12 px, entrelinha 1,4

  const bytesDe = (dataUrl) => { const b = atob(String(dataUrl).split(',')[1] || ''); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

  async function montar(d) {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const preto = rgb(0, 0, 0), cinza = rgb(0.4, 0.4, 0.4), cinzaClaro = rgb(0.8, 0.8, 0.8);
    const pdf = await PDFDocument.create();
    pdf.setTitle('Ficha de avaliação osteopática — ' + (d.paciente.nome || ''));
    pdf.setAuthor('RA Fisioterapia e Osteopatia Ltda.'); pdf.setCreator('SGO_RA'); pdf.setLanguage('pt-BR');
    const F = { n: await pdf.embedFont(StandardFonts.TimesRoman), b: await pdf.embedFont(StandardFonts.TimesRomanBold), i: await pdf.embedFont(StandardFonts.TimesRomanItalic) };
    const logo = d.logo ? await pdf.embedPng(d.logo) : null;
    const assin = d.assinatura ? await pdf.embedPng(bytesDe(d.assinatura)) : null;

    // letras que o Times do PDF não tem viram "?" (nunca trava a montagem)
    const cache = {};
    const limpo = (f, t) => {
      let s = '';
      for (const ch of String(t == null ? '' : t).replace(/\s+/g, ' ')) {
        const k = f === F.b ? 'b' + ch : f === F.i ? 'i' + ch : 'n' + ch;
        if (cache[k] === undefined) { try { f.widthOfTextAtSize(ch, 10); cache[k] = ch; } catch (e) { cache[k] = '?'; } }
        s += cache[k];
      }
      return s;
    };
    const largura = (f, t, tam) => f.widthOfTextAtSize(t, tam);

    let pg = null, y = 0, nPag = 0;
    const novaPagina = () => {
      pg = pdf.addPage([W, H]); nPag++; y = TOPO;
      if (logo) { const h = 24.5 * MM, w = h * logo.width / logo.height; pg.drawImage(logo, { x: (W - w) / 2, y: H - 2.2 * MM - h, width: w, height: h }); }
      // rodapé com o endereço (como .fi-rodape-endereco-ficha)
      const yLinha = 7.8 * MM + 2 * 10 * PX * 1.45 + 3 * MM;
      pg.drawLine({ start: { x: ML, y: yLinha }, end: { x: W - MR, y: yLinha }, thickness: 0.75, color: rgb(0.87, 0.87, 0.87) });
      ['RA FISIOTERAPIA E OSTEOPATIA LTDA - CNPJ 50.473.333/0001-06', 'Rua Visconde de Pirajá, 82 - sala 803 - Ipanema - Rio de Janeiro/RJ - CEP: 22410-000'].forEach((l, k) => {
        const t = limpo(F.n, l), tam = 10 * PX; pg.drawText(t, { x: (W - largura(F.n, t, tam)) / 2, y: yLinha - 3 * MM - tam - k * tam * 1.45 + 1.5, size: tam, font: F.n, color: rgb(0.4, 0.4, 0.4) });
      });
    };
    const cabe = (alt) => y - alt >= PE;
    const garantir = (alt) => { if (!cabe(alt)) novaPagina(); };

    // ----- texto corrido com trechos em negrito ("Rótulo:" + valor), quebrando nas palavras -----
    const palavrasDe = (trechos, tam) => {
      const out = [];
      trechos.forEach(([f, txt]) => {
        const t = limpo(f, txt); if (!t) return;
        const partes = t.split(' ');
        partes.forEach((p, k) => { if (p === '' && k > 0) return; out.push({ f, t: p, esp: k < partes.length - 1 || /\s$/.test(txt) }); });
      });
      // palavra maior que a linha: corta
      return out.flatMap((w) => {
        if (largura(w.f, w.t, tam) <= LARG) return [w];
        const pedacos = []; let r = w.t;
        while (r && largura(w.f, r, tam) > LARG) { let n = r.length; while (n > 1 && largura(w.f, r.slice(0, n), tam) > LARG) n--; pedacos.push({ f: w.f, t: r.slice(0, n), esp: false }); r = r.slice(n); }
        if (r) pedacos.push({ f: w.f, t: r, esp: w.esp });
        return pedacos;
      });
    };
    const linhasDe = (trechos, tam, larg) => {
      const ps = palavrasDe(trechos, tam), linhas = []; let atual = [], w = 0;
      const espaco = largura(F.n, ' ', tam);
      ps.forEach((p) => {
        const lw = largura(p.f, p.t, tam);
        const extra = atual.length && atual[atual.length - 1].esp ? espaco : 0;
        if (atual.length && w + extra + lw > larg) { linhas.push(atual); atual = []; w = 0; }
        const e2 = atual.length && atual[atual.length - 1].esp ? espaco : 0;
        atual.push(p); w += e2 + lw;
      });
      if (atual.length) linhas.push(atual);
      return linhas.length ? linhas : [[]];
    };
    const desenharLinha = (linha, x, yy, tam, cor = preto) => {
      const espaco = largura(F.n, ' ', tam); let xx = x;
      linha.forEach((p, k) => { pg.drawText(p.t, { x: xx, y: yy, size: tam, font: p.f, color: cor }); xx += largura(p.f, p.t, tam) + (p.esp && k < linha.length - 1 ? espaco : 0); });
    };
    // parágrafo (.pi-paragrafo): margem 3 px em cima, 9 px embaixo; quebra de folha entre as linhas
    const paragrafo = (trechos, opc = {}) => {
      const tam = opc.tam || T, lh = opc.lh || LH, cor = opc.cor || preto;
      y -= (opc.antes == null ? 3 : opc.antes) * PX;
      linhasDe(trechos, tam, LARG).forEach((l) => { garantir(lh); y -= lh; desenharLinha(l, ML, y + (lh - tam) / 2 + 1, tam, cor); });
      y -= (opc.depois == null ? 9 : opc.depois) * PX;
    };
    const rotulo = (r, v) => [[F.b, r + ': '], [F.n, v || '—']];

    // título de seção (.pi-secao-titulo): maiúsculas, negrito, linha embaixo; nunca sozinho no pé da folha
    const secao = (titulo) => {
      y -= 18 * PX; garantir(T + 12 + 60);
      const t = limpo(F.b, titulo.toUpperCase()); y -= T;
      let x = ML; for (const ch of t) { pg.drawText(ch, { x, y, size: T, font: F.b, color: preto }); x += largura(F.b, ch, T) + 0.6 * PX; }
      y -= 5 * PX; pg.drawLine({ start: { x: ML, y }, end: { x: W - MR, y }, thickness: 0.75, color: rgb(0.6, 0.6, 0.6) });
      y -= 8 * PX;
    };
    const subsecao = (titulo, junto = 40) => {
      y -= 10 * PX; garantir(T + junto); y -= T; pg.drawText(limpo(F.b, titulo), { x: ML, y, size: T, font: F.b, color: preto }); y -= 4 * PX;
    };
    // grade de campos (.pi-campos): 3 ou 2 colunas, espaço 5 px × 20 px; cada campo "Rótulo: valor"
    const campos = (lista, cols) => {
      const gap = 20 * PX, cw = (LARG - gap * (cols - 1)) / cols;
      let col = 0, linhaCel = [];
      const fecharLinha = () => {
        if (!linhaCel.length) return;
        const alt = Math.max(...linhaCel.map((c) => c.linhas.length)) * LH;
        garantir(alt);
        linhaCel.forEach((c) => c.linhas.forEach((l, k) => desenharLinha(l, c.x, y - (k + 1) * LH + (LH - T) / 2 + 1, T)));
        y -= alt + 5 * PX; linhaCel = []; col = 0;
      };
      lista.forEach(([r, v, span]) => {
        const s = span === 'tudo' ? cols : (span || 1);
        if (col + s > cols) fecharLinha();
        const w = cw * s + gap * (s - 1);
        linhaCel.push({ x: ML + col * (cw + gap), linhas: linhasDe(rotulo(r, v), T, w) });
        col += s; if (col >= cols) fecharLinha();
      });
      fecharLinha(); y -= 4 * PX;
    };
    // tabela de Slump / Plexo braquial (.pi-tabela-neural): centralizada, letra 8,5 px
    const tabelaNeural = (titulo, prefixo, linhas, dados) => {
      const tt = 10.5 * PX, ft = 8.5 * PX, rh = ft * 1.25 + 2 * PX * 2;
      const wRot = Math.max(...linhas.map(([, r]) => largura(F.b, limpo(F.b, r), ft))) + 10 * PX, wN = 16 * PX + 10 * PX;
      const larguras = [wRot, wN, wN, wN, wN, wN, wRot, wN, wN, wN, wN, wN];
      const total = larguras.reduce((s, v) => s + v, 0), x0 = ML + (LARG - total) / 2;
      const altTab = rh * (linhas.length + 1);
      y -= 14 * PX; garantir(tt + 4 * PX + altTab + 16 * PX);
      y -= tt; { const t = limpo(F.b, titulo); pg.drawText(t, { x: (W - largura(F.b, t, tt)) / 2, y, size: tt, font: F.b, color: preto }); }
      y -= 4 * PX;
      const cab = ['D', '1', '2', '3', '4', '5', 'E', '1', '2', '3', '4', '5'];
      const corpo = linhas.map(([ch, r]) => [r, ...[1, 2, 3, 4, 5].map((i) => (dados || {})[`${prefixo}-d-${ch}-${i}`] || ''), r, ...[1, 2, 3, 4, 5].map((i) => (dados || {})[`${prefixo}-e-${ch}-${i}`] || '')]);
      [cab, ...corpo].forEach((cels, li) => {
        let x = x0;
        cels.forEach((c, ci) => {
          pg.drawRectangle({ x, y: y - rh, width: larguras[ci], height: rh, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.75 });
          const rotuloLinha = li > 0 && (ci === 0 || ci === 6), f = li === 0 ? F.b : rotuloLinha ? F.b : F.n, t = limpo(f, c);
          const tx = rotuloLinha ? x + 5 * PX : x + (larguras[ci] - largura(f, t, ft)) / 2;
          pg.drawText(t, { x: tx, y: y - rh + (rh - ft) / 2 + 1, size: ft, font: f, color: preto });
          x += larguras[ci];
        });
        y -= rh;
      });
      y -= 16 * PX;
    };
    // cadeia lesional: Frente, Costas e Desenho livre lado a lado (14 mm entre elas), proporção 500×1110
    const cadeia = async (ex) => {
      const gap = 14 * MM, cw = (LARG - 2 * gap) / 3, ch = cw * 1110 / 500, rt = 9.5 * PX;
      y -= 10 * PX; garantir(T + 4 * PX + 8 * PX + rt + 2 + ch + 6 * PX);
      y -= T; pg.drawText(limpo(F.b, 'Cadeia lesional'), { x: ML, y, size: T, font: F.b, color: preto }); y -= 4 * PX + 8 * PX;
      const imgs = [['Frente', ex.figFrente, false], ['Costas', ex.figCostas, false], ['Desenho livre', ex.desenho, true]];
      for (let k = 0; k < 3; k++) {
        const [r, bytes, esticar] = imgs[k], x = ML + k * (cw + gap);
        const t = limpo(F.b, r); pg.drawText(t, { x: x + (cw - largura(F.b, t, rt)) / 2, y: y - rt, size: rt, font: F.b, color: preto });
        if (!bytes) continue;
        let img; try { img = await pdf.embedPng(bytes); } catch (e) { try { img = await pdf.embedJpg(bytes); } catch (e2) { continue; } }
        let w = cw, h = ch;
        if (!esticar) { const pr = img.width / img.height; if (pr > cw / ch) h = cw / pr; else w = ch * pr; }   // "contain", como no notebook
        pg.drawImage(img, { x: x + (cw - w) / 2, y: y - rt - 2 - h, width: w, height: h });
      }
      y -= rt + 2 + ch + 6 * PX;
    };
    // sessão (.pi-sessao): caixa com borda, "Data: ... — Atendimento nº N" em negrito; não quebra no meio se couber numa folha
    const sessao = (s) => {
      const padV = 6 * PX, padH = 11 * PX, larg = LARG - 2 * padH;
      const blocos = [linhasDe([[F.b, s.cabeca]], T, larg), linhasDe(rotulo('Tratamento', s.tratamento), T, larg), linhasDe(rotulo('Evolução', s.evolucao), T, larg)];
      if (s.observacoes) blocos.push(linhasDe(rotulo('Observações', s.observacoes), T, larg));
      const linhas = blocos.flatMap((b, k) => b.map((l, j) => ({ l, extra: k === 0 && j === b.length - 1 ? 3 * PX : 0 })));
      const altTotal = linhas.reduce((s2, x) => s2 + LH + x.extra, 0) + 2 * padV;
      if (!cabe(altTotal) && altTotal <= TOPO - PE) novaPagina();
      let i = 0;
      while (i < linhas.length) {
        if (!cabe(LH + 2 * padV)) novaPagina();
        const topo = y; let yy = y - padV;
        while (i < linhas.length && yy - LH - linhas[i].extra - padV >= PE) { yy -= LH; desenharLinha(linhas[i].l, ML + padH, yy + (LH - T) / 2 + 1, T); yy -= linhas[i].extra; i++; }
        const fundo = yy - padV;
        pg.drawRectangle({ x: ML, y: fundo, width: LARG, height: topo - fundo, borderColor: cinzaClaro, borderWidth: 0.75 });
        y = fundo - 7 * PX;
        if (i < linhas.length) novaPagina();
      }
    };

    // ===================== a ficha =====================
    novaPagina();
    const linhaFina = (antes, depois) => { y -= antes; pg.drawLine({ start: { x: ML, y }, end: { x: W - MR, y }, thickness: 0.75, color: cinzaClaro }); y -= depois; };
    linhaFina(0, 12 * PX);
    { const tt = 15 * PX, t = limpo(F.b, 'Ficha de avaliação osteopática'); y -= tt; pg.drawText(t, { x: (W - largura(F.b, t, tt)) / 2, y, size: tt, font: F.b, color: preto }); y -= 10 * PX; }
    linhaFina(2 * PX, 0);

    const p = d.paciente;
    secao('1. Dados cadastrais');
    campos([['Nome completo', p.nome, 2], ['Data do cadastro', p.dataCadastro], ...d.camposCadastrais, ['Endereço', d.endereco, 'tudo']], 3);

    for (let k = 0; k < d.fases.length; k++) {
      const f = d.fases[k], an = f.anamnese, ex = f.exame;
      if (f.titulo) {   // com mais de uma fase: título da fase, cada uma começando em folha nova
        if (k > 0) novaPagina(); else { y -= 22 * PX; }
        const tt = 13 * PX, ts = 11.5 * PX, alt = tt + 10 * PX;
        garantir(alt + 80);
        pg.drawRectangle({ x: ML, y: y - alt, width: LARG, height: alt, color: rgb(0.933, 0.961, 0.953) });
        pg.drawRectangle({ x: ML, y: y - alt, width: 3 * PX, height: alt, color: rgb(0.082, 0.345, 0.314) });
        const t1 = limpo(F.b, f.titulo); pg.drawText(t1, { x: ML + 10 * PX, y: y - alt + (alt - tt) / 2 + 1.5, size: tt, font: F.b, color: preto });
        if (f.inicio) pg.drawText(limpo(F.n, ` (início em ${f.inicio})`), { x: ML + 10 * PX + largura(F.b, t1, tt), y: y - alt + (alt - tt) / 2 + 1.5, size: ts, font: F.n, color: preto });
        y -= alt;
      }
      secao('2. Anamnese');
      paragrafo(rotulo('Queixa principal', an.queixaPrincipal));
      paragrafo(rotulo('Queixa secundária', an.queixaSecundaria));
      paragrafo(rotulo('História clínica e antecedentes', an.historiaClinica));
      campos(f.habitos, 2);
      subsecao('Tipo de alimentação');
      campos([['Café da manhã', an.alimCafe], ['Almoço', an.alimAlmoco], ['Jantar', an.alimJantar], ['Lanches', an.alimLanches]], 2);
      if (p.sexo === 'Feminino') {
        subsecao('Saúde da mulher');
        campos([['Menarca', an.menarca], ['Menopausa', an.menopausa], ['Menstruação', an.menstruacao], ['Nº gestações', an.gestacoes], ['Nº filhos', an.filhos], ['Nº abortos', an.abortos]], 3);
      }
      paragrafo(rotulo('Medicamentos', an.medicamentos));

      secao('3. Exame físico');
      subsecao('Inspeção estática');
      campos([['Vista anterior', ex.vistaAnterior], ['Vista lateral', ex.vistaLateral], ['Vista posterior', ex.vistaPosterior]], 2);
      subsecao('Inspeção dinâmica — teste de mobilidade global');
      paragrafo([[F.n, ex.inspecaoDinamica || '—']]);
      paragrafo(rotulo('Palpação estática', ex.palpacaoEstatica));
      paragrafo(rotulo('Palpação dinâmica e testes osteopáticos', ex.palpacaoDinamica));
      paragrafo(rotulo('Testes ortopédicos', ex.testesOrtopedicos));
      paragrafo(rotulo('Exames complementares', ex.examesComplementares));
      // "Análise do sistema nervoso" + Slump + Plexo sempre juntos (como .pi-bloco-neural)
      { const rh = 8.5 * PX * 1.25 + 4 * PX, bloco = 10 * PX + T + 4 * PX + 2 * (14 * PX + 10.5 * PX + 4 * PX + 16 * PX) + rh * (4 + 6);
        if (!cabe(bloco)) novaPagina();
        subsecao('Análise do sistema nervoso', 0);
        tabelaNeural('Slump', 'slump', d.linhasSlump, ex.tabelaSlump);
        tabelaNeural('Plexo braquial', 'plexo', d.linhasPlexo, ex.tabelaPlexo); }
      paragrafo(rotulo('Sistema estabilizador', ex.sistemaEstabilizador));
      paragrafo(rotulo('Sistema visceral', ex.sistemaVisceral));
      paragrafo(rotulo('Crânio', ex.cranio));
      await cadeia(f);
      paragrafo(rotulo('Observações', ex.cadeiaConclusao));

      secao('4. Tratamento e evolução');
      if (!f.sessoes.length) paragrafo([[F.i, 'Nenhuma sessão selecionada para esta impressão.']], { cor: rgb(0.33, 0.33, 0.33), antes: 0, depois: 4 });
      else f.sessoes.forEach(sessao);
      f.altas.forEach((a) => paragrafo([[F.i, a]], { tam: 11 * PX, lh: 11 * PX * 1.4, cor: rgb(0.33, 0.33, 0.33), antes: 8, depois: 4 }));
    }

    // fim: linha, data por extenso e assinatura (sempre juntas, à direita)
    { const tam = 12 * PX, aw = 180 * PX, ah = assin ? aw * assin.height / assin.width : 0;
      garantir(12 * PX + 50 * PX + tam + 8 * PX + ah);
      linhaFina(12 * PX, 12 * PX); y -= 50 * PX - 12 * PX;
      const t = limpo(F.n, 'Rio de Janeiro, ' + d.dataExtenso); y -= tam; pg.drawText(t, { x: W - MR - largura(F.n, t, tam), y, size: tam, font: F.n, color: preto }); y -= 8 * PX;
      if (assin) pg.drawImage(assin, { x: W - MR - aw, y: y - ah, width: aw, height: ah });
    }
    return pdf.save();
  }

  window.gerarFichaPDF = async function (dados) {
    if (!window.PDFLib) await carregarPdfLib();
    return montar(dados);
  };
})();
