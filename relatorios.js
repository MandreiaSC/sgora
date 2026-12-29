// SGO_RA no celular — relatórios da Agenda geral e do Financeiro geral, e o relatório de notas fiscais para o contador.
// Mesmos títulos, colunas, filtros e totais do notebook (imprimirRelatorioAgenda, imprimirRelatorioFinanceiro,
// imprimirRelatorioNotasFiscais, _lancamentosNotas, marcarNotasSolicitadasHoje). Saem em PDF (desenhado aqui com o
// pdf-lib) ou em planilha Excel (planilha.js, copiado do notebook), pelo menu de compartilhar do celular.
// O arquivo NÃO é criptografado: avisa antes, como no notebook.
'use strict';

// ---------- modelos dos relatórios (o que vai na folha) ----------
const ROTULOS_PERIODO_REL = { todos: 'Todos', hoje: 'Hoje', semana: 'Esta semana', mes: 'Este mês', ano: 'Este ano' };
function textoPeriodoRelatorio(periodo, de, ate) {
  if (periodo === 'personalizado') return `${dataBR(de) || '—'} a ${dataBR(ate) || '—'}`;
  return ROTULOS_PERIODO_REL[periodo] || 'Todos';
}
const primeiraMaiuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const reaisRelatorio = (n) => 'R$ ' + n.toFixed(2).replace('.', ',');
const geradoEm = () => new Date().toLocaleString('pt-BR');

function relatorioAgenda(lista) {
  const rotulosStatus = { todos: 'Todos os status', '': 'Aguardando confirmação', Confirmada: 'Somente confirmadas', 'Concluída': 'Somente concluídas', Cancelada: 'Somente canceladas' };
  const n = (s) => lista.filter((a) => a.status === s).length;
  return {
    titulo: 'RELATÓRIO DE AGENDA',
    meta: [`Período: ${textoPeriodoRelatorio(filtroAg.periodo, filtroAg.ini, filtroAg.fim)}`, `Filtros: ${rotulosStatus[filtroAg.status] ?? 'Todos os status'}`, `Gerado em ${geradoEm()}`],
    cab: ['DATA', 'HORÁRIO', 'PACIENTE', 'CELULAR', 'LOCAL', 'STATUS'],
    larguras: [1.0, 0.75, 2.4, 1.35, 1.1, 1.5],
    linhas: lista.map((a) => {
      const nome = a.pacienteId ? nomePaciente(a.pacienteId) : `${a.pacienteNomeAvulso || '—'} (não cadastrado)`;
      const p = a.pacienteId ? pacientes().find((x) => x.id === a.pacienteId) : null;
      return [dataBR(a.data), a.horario || '—', String(nome).toUpperCase(), (p && (p.celular || p.telefone)) || '—', a.local || '—', String(a.status || 'AGUARDANDO CONFIRMAÇÃO').toUpperCase()];
    }),
    vazio: 'Nenhum agendamento encontrado para os filtros selecionados.',
    totais: [`TOTAL: ${lista.length} agendamento(s)`, `CONFIRMADAS: ${n('Confirmada')}`, `CONCLUÍDAS: ${n('Concluída')}`, `CANCELADAS: ${n('Cancelada')}`],
  };
}

function relatorioFinanceiro(lista) {
  const fp = filtroFin.pagamento, fn = filtroFin.nota;
  const partes = [fp === 'Sim' ? 'somente pagos' : fp === 'Não' ? 'somente pendentes' : fp === 'Abonado' ? 'somente abonados' : 'todos os pagamentos'];
  if (fn === 'Sim') partes.push('somente com nota fiscal emitida');
  if (fn === 'Não') partes.push('somente sem nota fiscal');
  const t = { pago: 0, pendente: 0, abonado: 0 };
  const linhas = lista.map((f) => {
    const sit = situacaoPag(f); t[sit] += valorReal(f.valor);
    return [dataBR(f.data), String(nomeDoRegistro(f) || '—').toUpperCase(), f.valor || '—', { pago: 'PAGO', abonado: 'ABONADO', pendente: 'PENDENTE' }[sit], f.notaFiscal === 'Sim' ? ('NF ' + (f.notaNumero || '—')) : 'Sem nota'];
  });
  // com filtro de pagamento, só o total da situação escolhida; sem filtro, pagos e pendentes (+ abonados, se houver)
  const so = { Sim: 'pago', 'Não': 'pendente', Abonado: 'abonado' }[fp];
  const totais = [`TOTAL: ${lista.length} lançamento(s)`];
  if (!so || so === 'pago') totais.push(`PAGOS: ${reaisRelatorio(t.pago)}`);
  if (!so || so === 'pendente') totais.push(`PENDENTES: ${reaisRelatorio(t.pendente)}`);
  if (so === 'abonado' || (!so && t.abonado)) totais.push(`ABONADOS: ${reaisRelatorio(t.abonado)}`);
  return {
    titulo: 'RELATÓRIO FINANCEIRO',
    meta: [`Período: ${textoPeriodoRelatorio(filtroFin.periodo, filtroFin.ini, filtroFin.fim)}`, `Filtros: ${primeiraMaiuscula(partes.join(', '))}`, `Gerado em ${geradoEm()}`],
    cab: ['DATA', 'PACIENTE', 'VALOR', 'SITUAÇÃO', 'NOTA FISCAL'],
    larguras: [1.1, 2.8, 1.2, 1.1, 1.2],
    linhas, vazio: 'Nenhum lançamento encontrado para os filtros selecionados.', totais,
  };
}

// ---------- notas fiscais (mesmas regras do notebook) ----------
// precisaNotaFiscal(f): no index.html (mesma regra do _precisaNotaFiscal do notebook)
const SITUACOES_NOTA = [['solicitar', 'A solicitar'], ['aguardando', 'Aguardando o contador'], ['emitidas', 'Emitidas'], ['todas', 'Todas']];
const TITULOS_SITUACAO_NOTA = { solicitar: 'Notas a solicitar', aguardando: 'Notas aguardando o contador', emitidas: 'Notas emitidas', todas: 'Todas as notas' };
let situacaoNotas = 'solicitar';
// pelo mesmo Período escolhido no Financeiro, contado pela data de pagamento
function lancamentosNotas(sit = situacaoNotas) {
  const [de, ate] = intervaloPeriodo(filtroFin.periodo, filtroFin.ini, filtroFin.fim);
  const emitida = (f) => f.notaFiscal === 'Sim';
  const filtros = {
    solicitar: (f) => precisaNotaFiscal(f) && !f.notaSolicitada && !emitida(f),
    aguardando: (f) => precisaNotaFiscal(f) && !!f.notaSolicitada && !emitida(f),
    emitidas: (f) => emitida(f),
    todas: (f) => precisaNotaFiscal(f) || emitida(f),
  };
  return G.raq_financeiro
    .filter((f) => { const d = f.dataPagamento || f.data || ''; return f.pagamento === 'Sim' && (!de || d >= de) && (!ate || d <= ate); })
    .filter(filtros[sit])
    .sort((x, y) => (x.dataPagamento || x.data || '').localeCompare(y.dataPagamento || y.data || ''));
}
function relatorioNotas() {
  const lista = lancamentosNotas();
  const pacs = pacientes();
  return {
    titulo: 'RELATÓRIO DE NOTAS FISCAIS', paisagem: true,
    meta: [`Período: ${textoPeriodoRelatorio(filtroFin.periodo, filtroFin.ini, filtroFin.fim)} (pela data de pagamento)`, `Filtros: ${TITULOS_SITUACAO_NOTA[situacaoNotas]}`, `Gerado em ${geradoEm()}`],
    cab: ['DATA PAGAMENTO', 'PACIENTE', 'CPF', 'VALOR', 'TIPO DE PAGAMENTO', 'SOLICITADA EM', 'Nº NOTA', 'DATA EMISSÃO'],
    larguras: [1.1, 2.6, 1.3, 1.0, 1.3, 1.05, 0.85, 1.0],
    linhas: lista.map((f) => {
      const p = f.pacienteId ? pacs.find((x) => x.id === f.pacienteId) : null;
      const nome = p ? p.nome : `${f.pacienteNomeAvulso || '—'} ${f.pacienteExcluido ? '(cadastro excluído)' : '(não cadastrado)'}`;
      return [dataBR(f.dataPagamento || f.data), String(nome || '—').toUpperCase(), (p && p.cpf) || '—', f.valor || '—', f.tipoPagamento || '—',
        f.notaSolicitada ? dataBR(f.notaSolicitada) : '—', f.notaFiscal === 'Sim' ? (f.notaNumero || 'emitida') : '—', f.notaFiscal === 'Sim' && f.notaData ? dataBR(f.notaData) : '—'];
    }),
    vazio: 'Nenhum lançamento encontrado para os filtros selecionados.',
    totais: [`TOTAL: ${lista.length} lançamento(s)`, `VALOR TOTAL: ${reaisRelatorio(lista.reduce((s, f) => s + valorReal(f.valor), 0))}`],
  };
}
// depois de mandar o relatório ao contador: grava a data de hoje em "Solicitada ao contador em"
async function marcarNotasSolicitadasHojeCel() {
  const lista = lancamentosNotas();
  if (!lista.length) { avisar('Nenhuma nota a solicitar neste período.'); return; }
  const hoje = hojeISO();
  if (!(await perguntar(`Marcar ${lista.length} nota(s) como solicitada(s) ao contador em ${dataBR(hoje)}?`, 'Sim', 'Não'))) return;
  for (const f of lista) await salvarRegistro('raq_financeiro|' + f.id, { ...f, precisaNota: 'Sim', notaSolicitada: hoje });
  avisar(`${lista.length} nota(s) marcada(s) como solicitada(s).`);
  desenhar();
}

// ---------- Excel (mesmo jeito do _exportarRelatorioExcel do notebook) ----------
function planilhaDoRelatorio(rel) {
  const linhas = [[{ v: rel.titulo, estilo: 'titulo' }]];
  rel.meta.forEach((m) => linhas.push([{ v: m, estilo: 'meta' }]));
  linhas.push([]);
  linhas.push(rel.cab.map((c) => ({ v: c, estilo: 'cab' })));
  if (rel.linhas.length) rel.linhas.forEach((l) => linhas.push(l.map((v) => ({ v, estilo: 'corpo' }))));
  else linhas.push([{ v: rel.vazio, estilo: 'corpo' }]);
  linhas.push([]);
  rel.totais.forEach((t) => linhas.push([{ v: t, estilo: /^TOTAL/i.test(t) ? 'total' : '' }]));
  return _criarPlanilhaXlsx(linhas, rel.titulo);
}
const nomeArquivoRelatorio = (rel, ext) => rel.titulo.toLowerCase().replace(/^relatório\s*(de\s*)?/, 'relatorio_').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') + '_' + hojeISO() + '.' + ext;

// ---------- PDF (folha A4 com a logo, linhas grossas e rodapé, como a folha do notebook) ----------
let _pdfLib = null;
function carregarPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (_pdfLib) return _pdfLib;
  _pdfLib = new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'pdf-lib.min.js'; s.onload = () => ok(window.PDFLib); s.onerror = () => { _pdfLib = null; falha(new Error('Não foi possível carregar o gerador de PDF.')); }; document.head.appendChild(s); });
  return _pdfLib;
}
// as letras padrão do PDF não têm todos os sinais: o que não existir nelas vira espaço
const SINAIS_EXTRA = '—–‘’“”•…€';
const textoPdf = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').split('').map((c) => (c.charCodeAt(0) <= 255 && c.charCodeAt(0) >= 32) || SINAIS_EXTRA.includes(c) ? c : ' ').join('');
async function pdfDoRelatorio(rel) {
  const { PDFDocument, StandardFonts, rgb } = await carregarPdfLib();
  const doc = await PDFDocument.create();
  doc.setTitle(rel.titulo); doc.setCreator('SGO_RA');
  const fonte = await doc.embedFont(StandardFonts.Helvetica), negrito = await doc.embedFont(StandardFonts.HelveticaBold);
  let logo = null;
  try { logo = await doc.embedPng(await (await fetch('logo_relatorio.png')).arrayBuffer()); } catch (e) { /* sem a logo, segue */ }
  const [L, A] = rel.paisagem ? [841.89, 595.28] : [595.28, 841.89];
  const M = 40, largura = L - 2 * M, preto = rgb(0, 0, 0), cinza = rgb(0.35, 0.35, 0.35);
  const tam = 8.5, entre = 11, rodapeAlt = 34;
  let pag, y;
  const linhaGrossa = () => { pag.drawLine({ start: { x: M, y }, end: { x: L - M, y }, thickness: 1.4, color: preto }); y -= 10; };
  const quebrar = (texto, f, t, max) => {
    const palavras = textoPdf(texto).split(' '); const out = []; let atual = '';
    for (const p of palavras) {
      const teste = atual ? atual + ' ' + p : p;
      if (f.widthOfTextAtSize(teste, t) <= max) { atual = teste; continue; }
      if (atual) out.push(atual);
      // palavra maior que a coluna: corta
      let resto = p; while (f.widthOfTextAtSize(resto, t) > max && resto.length > 1) { let k = resto.length; while (k > 1 && f.widthOfTextAtSize(resto.slice(0, k), t) > max) k--; out.push(resto.slice(0, k)); resto = resto.slice(k); }
      atual = resto;
    }
    out.push(atual); return out;
  };
  const rodape = () => {
    const l1 = 'RA FISIOTERAPIA E OSTEOPATIA LTDA - CNPJ 50.473.333/0001-06', l2 = 'Rua Visconde de Pirajá, 82 - sala 803 - Ipanema - Rio de Janeiro/RJ - CEP: 22410-000';
    [l1, l2].forEach((t, i) => { const w = fonte.widthOfTextAtSize(textoPdf(t), 7); pag.drawText(textoPdf(t), { x: (L - w) / 2, y: 22 - i * 9 + 9, size: 7, font: fonte, color: cinza }); });
  };
  const novaPagina = () => { pag = doc.addPage([L, A]); y = A - M; rodape(); };
  novaPagina();
  if (logo) { const w = 170, h = w * logo.height / logo.width; pag.drawImage(logo, { x: (L - w) / 2, y: y - h, width: w, height: h }); y -= h + 10; }
  linhaGrossa();
  { const t = textoPdf(rel.titulo), w = negrito.widthOfTextAtSize(t, 14); y -= 6; pag.drawText(t, { x: (L - w) / 2, y, size: 14, font: negrito, color: preto }); y -= 12; }
  linhaGrossa();
  rel.meta.forEach((m) => { y -= 2; pag.drawText(textoPdf(m), { x: M, y, size: 9, font: fonte, color: preto }); y -= 12; });
  linhaGrossa();
  // colunas: largura proporcional ao peso de cada uma
  const soma = rel.larguras.reduce((s, v) => s + v, 0);
  const cols = rel.larguras.map((v) => v / soma * largura);
  const xs = cols.map((_, i) => M + cols.slice(0, i).reduce((s, v) => s + v, 0));
  const desenharLinha = (cels, f) => {
    const partes = cels.map((c, i) => quebrar(c, f, tam, cols[i] - 6));
    const alt = Math.max(...partes.map((p) => p.length)) * entre + 4;
    if (y - alt < M + rodapeAlt) { novaPagina(); cabecalho(); }
    partes.forEach((p, i) => p.forEach((t, k) => pag.drawText(t, { x: xs[i] + 2, y: y - 9 - k * entre, size: tam, font: f, color: preto })));
    y -= alt;
    pag.drawLine({ start: { x: M, y: y + 1 }, end: { x: L - M, y: y + 1 }, thickness: 0.4, color: rgb(0.7, 0.7, 0.7) });
  };
  const cabecalho = () => { desenharLinha(rel.cab, negrito); };
  cabecalho();
  if (rel.linhas.length) rel.linhas.forEach((l) => desenharLinha(l, fonte));
  else { y -= 4; pag.drawText(textoPdf(rel.vazio), { x: M, y: y - 9, size: tam, font: fonte, color: preto }); y -= 18; }
  y -= 16;
  const espaco = (n) => { if (y - n < M + rodapeAlt) novaPagina(); };
  rel.totais.forEach((t) => { espaco(14); const [a, ...b] = t.split(':'); const ehTotal = /^TOTAL$/i.test(a.trim());
    if (ehTotal) { pag.drawText(textoPdf(a + ':'), { x: M, y, size: 9.5, font: negrito, color: preto }); pag.drawText(textoPdf(b.join(':')), { x: M + negrito.widthOfTextAtSize(textoPdf(a + ': '), 9.5), y, size: 9.5, font: fonte, color: preto }); }
    else pag.drawText(textoPdf(t), { x: M, y, size: 9.5, font: fonte, color: preto });
    y -= 13; });
  espaco(30); y -= 4; linhaGrossa();
  { const t = 'FIM DE RELATÓRIO', w = negrito.widthOfTextAtSize(textoPdf(t), 9); pag.drawText(textoPdf(t), { x: (L - w) / 2, y: y - 4, size: 9, font: negrito, color: preto }); }
  return doc.save();
}

// ---------- botões nas telas ----------
// Agenda geral e Financeiro geral: um botão só, discreto; o formato (PDF ou Excel) é escolhido depois
function botoesRelatorio(qual, curto) {
  return `<button class="btn-relatorio" type="button" onclick="escolherFormato('${qual}')">${ICONE_COMPARTILHAR}${curto ? 'Relatório' : 'Enviar relatório desta lista'}</button>`;
}
function escolherFormato(qual) {
  const titulo = qual === 'notas' ? 'Enviar ao contador' : 'Enviar relatório';
  const sub = qual === 'notas' ? TITULOS_SITUACAO_NOTA[situacaoNotas] : 'Com o período e os filtros da tela';
  abrirFolha(`<h2>${titulo}</h2><p style="margin:0 0 14px;color:var(--texto-sec);font-size:14px">${esc(sub)}</p>
    <button class="btn" type="button" onclick="this.closest('.veu').remove(); gerarRelatorio('${qual}','pdf')">Enviar PDF</button>
    <button class="btn claro" type="button" style="margin-top:10px" onclick="this.closest('.veu').remove(); gerarRelatorio('${qual}','xlsx')">Exportar para Excel</button>`, 'Cancelar');
}
// Financeiro → aba Ao contador (pelo mesmo Período, contado pela data de pagamento)
// parte de cima (fica presa no alto da tela): período, situação, totais e Enviar ao contador
function topoNotasFiscais() {
  const lista = lancamentosNotas();
  const total = lista.reduce((t, f) => t + valorReal(f.valor), 0);
  return `
      ${camposPeriodo(filtroFin, 'lerFiltroFin()')}
      ${campoSelect('Situação', 'f-sit-notas', SITUACOES_NOTA, situacaoNotas, 'situacaoNotas=this.value; desenhar()')}
      ${lista.length ? `<div class="totais"><div>Notas<b>${lista.length}</b></div><div>Valor total<b>${real(total)}</b></div></div>` : ''}
      <button class="btn" type="button" onclick="escolherFormato('notas')">${ICONE_COMPARTILHAR}Enviar ao contador</button>`;
}
// parte de baixo (rola): Marcar como solicitadas hoje e a lista
function listaNotasFiscais() {
  const lista = lancamentosNotas();
  const etq = (f) => f.notaFiscal === 'Sim' ? `<span class="etiqueta" style="background:#e3f5ef;color:#1d7a6d">Emitida${f.notaNumero ? ' nº ' + esc(f.notaNumero) : ''}</span>`
    : f.notaSolicitada ? `<span class="etiqueta" style="background:#eceef8;color:#4a4f9a">Solicitada ${esc(dataBR(f.notaSolicitada).slice(0, 5))}</span>`
    : '<span class="etiqueta" style="background:#fdf0dc;color:#9a5b00">A solicitar</span>';
  return `
      ${situacaoNotas === 'solicitar' && lista.length ? `<button class="btn claro" type="button" onclick="marcarNotasSolicitadasHojeCel()">Marcar como solicitadas hoje</button>` : ''}
      ${lista.length ? `<div class="cartao">${lista.map((f) => `<div class="item-pac"><button class="abrir" onclick="ir('formFinanceiro','${esc(f.id)}')">
          <span class="n">${esc(nomeDoRegistro(f))}${marcaAvulso(f)}</span><span class="d">Pago em ${esc(dataBR(f.dataPagamento || f.data))} · ${esc(f.valor || '—')}</span></button>${etq(f)}</div>`).join('')}</div>`
        : `<p class="vazio">${({ solicitar: 'Nenhuma nota a solicitar', aguardando: 'Nenhuma nota aguardando o contador', emitidas: 'Nenhuma nota emitida', todas: 'Nenhuma nota' })[situacaoNotas]} neste período.</p>`}`;
}

// ---------- gerar e enviar ----------
// O iPhone só abre o menu de compartilhar logo depois de um toque: o arquivo é montado primeiro e
// a folha "Relatório pronto" traz o botão Enviar (o toque nele abre o menu).
let _arquivoPronto = null;
async function gerarRelatorio(qual, formato) {
  if (!(await perguntar('O arquivo não é criptografado. Guarde-o em local seguro.\n\nDeseja continuar?', 'Continuar', 'Cancelar'))) return;
  const rel = qual === 'agenda' ? relatorioAgenda(listaAgendaAtual()) : qual === 'financeiro' ? relatorioFinanceiro(listaFinanceiroAtual()) : relatorioNotas();
  let bytes, tipo;
  try {
    if (formato === 'pdf') { avisar('Montando o PDF...'); bytes = await pdfDoRelatorio(rel); tipo = 'application/pdf'; }
    else { bytes = planilhaDoRelatorio(rel); tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; }
  } catch (e) { avisar(e.message || 'Não foi possível montar o relatório.'); return; }
  const nome = nomeArquivoRelatorio(rel, formato === 'pdf' ? 'pdf' : 'xlsx');
  _arquivoPronto = new File([bytes], nome, { type: tipo });
  // PDF: mostra o relatório (dois dedos ou − / + ampliam) com o botão Enviar embaixo
  if (formato === 'pdf') {
    try {
      await verPdf(new Blob([bytes], { type: tipo }), rel.titulo || 'Relatório',
        `<button class="btn" id="btn-enviar-relatorio" style="margin-top:12px" onclick="enviarArquivoPronto()">${ICONE_COMPARTILHAR}Enviar PDF</button>`);
      return;
    } catch (e) { /* leitor falhou: segue para a folha simples */ }
  }
  abrirFolha(`<h2>Relatório pronto</h2><p style="margin:0 0 4px;color:var(--texto-sec);overflow-wrap:anywhere">${esc(nome)}</p>
    <p style="margin:0 0 14px;color:var(--texto-sec);font-size:14px">${rel.linhas.length} ${rel.linhas.length === 1 ? 'linha' : 'linhas'}</p>
    <button class="btn" id="btn-enviar-relatorio" onclick="enviarArquivoPronto()">${formato === 'pdf' ? 'Enviar PDF' : 'Enviar planilha'}</button>`);
}
async function enviarArquivoPronto() {
  const arq = _arquivoPronto; if (!arq) return;
  if (navigator.canShare && navigator.canShare({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: arq.name }); } catch (e) { /* cancelou */ }
    return;
  }
  const url = URL.createObjectURL(arq); const l = document.createElement('a'); l.href = url; l.download = arq.name; document.body.appendChild(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
