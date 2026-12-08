// Copiado do notebook (app\src\index.html), sem mudanças: planilha .xlsx e envelope .zip.
// Ao mudar lá, copiar de novo para cá.
function _criarPlanilhaXlsx(linhas, nomeAba){
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const letra = n => { let s = ''; n++; while(n){ const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  // índices dos estilos em styles.xml (cellXfs)
  const S = { total:1, real:2, data:3, numero:4, cab:5, corpo:6, titulo:7, meta:8 };
  const larguras = [];
  const xmlLinhas = linhas.map((cels, i) => '<row r="' + (i + 1) + '"' + (cels[0] && cels[0].estilo === 'titulo' ? ' ht="22" customHeight="1"' : cels[0] && cels[0].estilo === 'cab' ? ' ht="20" customHeight="1"' : '') + '>' + cels.map((c, j) => {
    const cel = (c && typeof c === 'object') ? c : { v:c };
    const estilo = cel.estilo || (cel.negrito ? 'total' : '');
    const v = String(cel.v == null ? '' : cel.v);
    if(estilo === 'cab' || estilo === 'corpo'){
      const w = estilo === 'cab' ? Math.ceil(v.length * 1.25) + 4 : v.length + 4;
      larguras[j] = Math.max(larguras[j] || 10, Math.min(60, w));
    }
    const ref = letra(j) + (i + 1);
    if(!v) return estilo === 'corpo' ? `<c r="${ref}" s="${S.corpo}"/>` : '';
    if(estilo === 'corpo'){
      const real = /^(R\$\s?)?(-?\d{1,3}(?:\.\d{3})*,\d{2})$/.exec(v);
      if(real) return `<c r="${ref}" s="${real[1] ? S.real : S.numero}"><v>${Number(real[2].replace(/\./g, '').replace(',', '.'))}</v></c>`;
      const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
      if(d) return `<c r="${ref}" s="${S.data}"><v>${(Date.UTC(+d[3], +d[2] - 1, +d[1]) - Date.UTC(1899, 11, 30)) / 86400000}</v></c>`;
    }
    const s = S[estilo] ? ` s="${S[estilo]}"` : '';
    return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }).join('') + '</row>').join('');
  const cols = larguras.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w || 10}" customWidth="1"/>`).join('');
  const aba = (nomeAba || 'Relatório').replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31);
  const arquivos = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(aba)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF0B3733"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF5B6B67"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9EFEA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFC9DAD5"/></left><right style="thin"><color rgb="FFC9DAD5"/></right><top style="thin"><color rgb="FFC9DAD5"/></top><bottom style="thin"><color rgb="FFC9DAD5"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>'],
    ['xl/worksheets/sheet1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols ? '<cols>' + cols + '</cols>' : ''}<sheetData>${xmlLinhas}</sheetData></worksheet>`]
  ];
  return _zipSemCompressao(arquivos);
}

function _zipSemCompressao(arquivos){
  const tabela = _zipSemCompressao.crc || (_zipSemCompressao.crc = Array.from({ length:256 }, (_, n) => { let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  const crc32 = b => { let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = tabela[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const enc = new TextEncoder();
  const agora = new Date();
  const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | Math.floor(agora.getSeconds() / 2);
  const dia = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
  const partes = [], central = [];
  let pos = 0;
  arquivos.forEach(([nome, conteudo]) => {
    const n = enc.encode(nome), d = enc.encode(conteudo), crc = crc32(d);
    const local = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, hora, 2], [12, dia, 2], [14, crc, 4], [18, d.length, 4], [22, d.length, 4], [26, n.length, 2], [28, 0, 2]]
      .forEach(([o, v, t]) => t === 4 ? local.setUint32(o, v, true) : local.setUint16(o, v, true));
    const cab = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, hora, 2], [14, dia, 2], [16, crc, 4], [20, d.length, 4], [24, d.length, 4], [28, n.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, pos, 4]]
      .forEach(([o, v, t]) => t === 4 ? cab.setUint32(o, v, true) : cab.setUint16(o, v, true));
    partes.push(new Uint8Array(local.buffer), n, d);
    central.push(new Uint8Array(cab.buffer), n);
    pos += 30 + n.length + d.length;
  });
  const tamCentral = central.reduce((s, p) => s + p.length, 0);
  const fim = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, arquivos.length, 2], [10, arquivos.length, 2], [12, tamCentral, 4], [16, pos, 4], [20, 0, 2]]
    .forEach(([o, v, t]) => t === 4 ? fim.setUint32(o, v, true) : fim.setUint16(o, v, true));
  const tudo = [...partes, ...central, new Uint8Array(fim.buffer)];
  const saida = new Uint8Array(tudo.reduce((s, p) => s + p.length, 0));
  let o = 0; tudo.forEach(p => { saida.set(p, o); o += p.length; });
  return saida;
}
