/* Certificado de conclusão do Ensino Médio.
   O mesmo desenho (em milímetros, A4 paisagem) serve para a visualização, a impressão e o PDF. */
window.Certificado = (function () {
  "use strict";

  var LARG = 297, ALT = 210, ESQ = 20, DIR = 277;
  var PX = 3508 / 297;                       // 300 dpi
  var PT = 25.4 / 72;                        // 1 ponto em mm
  var VERDE = "#4f7a68";
  var TIMES = '"Times New Roman", Times, serif';
  var ARIAL = 'Arial, Helvetica, sans-serif';
  var MESES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
  var UF_DE = ["ALAGOAS", "GOIAS", "MINAS GERAIS", "PERNAMBUCO", "RONDONIA", "RORAIMA", "SANTA CATARINA", "SAO PAULO", "SERGIPE"];
  var UF_DA = ["BAHIA", "PARAIBA"];

  var brasao = new Image();
  brasao.src = window.BRASAO_MA;

  var dlg = null, telas = [], atual = null;

  function sem(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase(); }
  function artigo(uf) { var u = sem(uf); return UF_DE.indexOf(u) >= 0 ? "de" : UF_DA.indexOf(u) >= 0 ? "da" : "do"; }
  function partes(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? [p[2], MESES[Number(p[1]) - 1], p[0]] : ["", "", ""];
  }
  function partesBr(br) {
    var p = String(br || "").split("/");
    return p.length === 3 ? [p[0], MESES[Number(p[1]) - 1], p[2]] : ["", "", ""];
  }
  function hoje() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  /* ---------- Desenho ---------- */
  function fonte(c, pt, familia, estilo) { c.font = (estilo ? estilo + " " : "") + (pt * PT) + "px " + familia; }
  function texto(c, t, x, y, alinhar) { c.textAlign = alinhar || "left"; c.fillText(t, x, y); }
  function traco(c, x1, y, x2, esp, cor) {
    c.strokeStyle = cor || "#000"; c.lineWidth = esp || 0.2;
    c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke();
  }
  // escreve centralizado em um campo, reduzindo a letra se não couber
  function noCampo(c, valor, x, y, larg, pt, estilo) {
    if (!valor) return;
    var tam = pt;
    do { fonte(c, tam, ARIAL, estilo); tam -= 0.25; } while (c.measureText(valor).width > larg - 1 && tam > 5);
    texto(c, valor, x + larg / 2, y - 0.6, "center");
  }

  // linha do corpo: textos fixos e campos; a sobra de espaço é dividida entre os campos
  function linha(c, y, itens, esticar) {
    fonte(c, 12, TIMES);
    var fixo = 0, campos = 0, base = 0;
    itens.forEach(function (i) {
      if (typeof i === "string") fixo += c.measureText(i).width; else { campos++; base += i.w; }
    });
    var extra = esticar && campos ? (DIR - ESQ - fixo - base) / base : 0;
    var x = ESQ;
    itens.forEach(function (i) {
      fonte(c, 12, TIMES);
      if (typeof i === "string") { texto(c, i, x, y); x += c.measureText(i).width; return; }
      var w = i.w * (1 + extra);
      traco(c, x, y + 0.6, x + w);
      noCampo(c, i.v, x, y, w, 10);
      x += w;
    });
  }

  // moldura ornamental desenhada pelo próprio site
  function moldura(c) {
    function ret(m, esp) { c.lineWidth = esp; c.strokeRect(m, m, LARG - 2 * m, ALT - 2 * m); }
    c.strokeStyle = VERDE; c.fillStyle = VERDE;
    ret(2.5, 0.9); ret(4, 0.25); ret(11, 0.25); ret(12.3, 0.8);

    function motivo(x, y, ang) {
      c.save(); c.translate(x, y); c.rotate(ang);
      c.lineWidth = 0.3;
      for (var k = 0; k < 4; k++) {          // roseta de quatro pétalas
        c.save(); c.rotate(k * Math.PI / 2 + Math.PI / 4);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(1, -1.7, 2.7, 0); c.quadraticCurveTo(1, 1.7, 0, 0); c.stroke();
        c.restore();
      }
      c.beginPath(); c.arc(0, 0, 0.65, 0, 2 * Math.PI); c.fill();
      [-1, 1].forEach(function (s) {         // arabescos laterais
        c.beginPath(); c.moveTo(s * 2.2, 0); c.bezierCurveTo(s * 3.4, -3, s * 5, -2.6, s * 4.6, -0.8); c.stroke();
        c.beginPath(); c.moveTo(s * 2.2, 0); c.bezierCurveTo(s * 3.4, 3, s * 5, 2.6, s * 4.6, 0.8); c.stroke();
        c.beginPath(); c.arc(s * 5.1, 0, 0.35, 0, 2 * Math.PI); c.fill();
      });
      c.restore();
    }
    var meio = 7.5, i, x, y;
    var nx = 25, px = (LARG - 2 * meio) / nx, ny = 17, py = (ALT - 2 * meio) / ny;
    for (i = 1; i < nx; i++) { x = meio + i * px; motivo(x, meio, 0); motivo(x, ALT - meio, 0); }
    for (i = 1; i < ny; i++) { y = meio + i * py; motivo(meio, y, Math.PI / 2); motivo(LARG - meio, y, Math.PI / 2); }
    [[meio, meio], [LARG - meio, meio], [meio, ALT - meio], [LARG - meio, ALT - meio]].forEach(function (p) {
      motivo(p[0], p[1], Math.PI / 4); motivo(p[0], p[1], -Math.PI / 4);
    });
  }

  function novaTela() {
    var t = document.createElement("canvas");
    t.width = Math.round(LARG * PX); t.height = Math.round(ALT * PX);
    var c = t.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, t.width, t.height);
    c.scale(t.width / LARG, t.height / ALT);
    c.textBaseline = "alphabetic";
    return [t, c];
  }

  function frente(d) {
    var par = novaTela(), t = par[0], c = par[1], m = LARG / 2;
    // amplia só a moldura, para a linha de fora encostar na borda da folha
    var folga = 2.5 - 0.9 / 2;             // branco que havia em volta
    c.save();
    c.translate(LARG / 2, ALT / 2); c.scale(LARG / (LARG - 2 * folga), ALT / (ALT - 2 * folga)); c.translate(-LARG / 2, -ALT / 2);
    moldura(c);
    c.restore();
    c.drawImage(brasao, m - 8.25, 12.9, 16.5, 16.5);
    c.fillStyle = "#000";
    fonte(c, 12, TIMES);
    texto(c, "ESTADO DO MARANHÃO", m, 33.7, "center");
    texto(c, "SECRETARIA DE ESTADO DA EDUCAÇÃO", m, 38.7, "center");
    var escola = "CENTRO DE ENSINO THALES RIBEIRO GONÇALVES";
    fonte(c, 14, TIMES, "italic bold");
    texto(c, escola, m, 45.3, "center");
    var le = c.measureText(escola).width;
    traco(c, m - le / 2, 46.1, m + le / 2, 0.45);
    fonte(c, 11, TIMES);
    texto(c, "Ensino Fundamental – Autorizado e reconhecido pelas Resoluções nº 456/82 e 505/84 – CEE/MA", m, 51.7, "center");
    texto(c, "Ensino Médio – Criado pelo Decreto nº 19.104/2002 e reconhecido pela Res. nº 126/2021 – CEE/MA", m, 57.4, "center");
    texto(c, "CÓDIGO INEP 21159580", m, 63.1, "center");
    fonte(c, 24, '"Comic Sans MS", "Comic Neue", cursive');
    texto(c, "Certificado", m, 77.6, "center");
    traco(c, 93, 89.4, 204);
    noCampo(c, d.nome, 93, 89, 111, 12, "bold");
    fonte(c, 8, TIMES);
    texto(c, "(Nome do Aluno)", m, 96.9, "center");

    linha(c, 105.8, ["filho(a) de ", { v: d.mae, w: 90 }, " e de ", { v: d.pai, w: 90 }, ", nascido(a) em"], true);
    linha(c, 117.9, [{ v: d.nasc[0], w: 11 }, " de ", { v: d.nasc[1], w: 26 }, " de ", { v: d.nasc[2], w: 15 },
      " no município de ", { v: d.mun, w: 42 }, " Estado " + artigo(d.uf) + " ", { v: d.uf, w: 30 },
      ", portador(a) do RG nº ", { v: d.doc, w: 31 }, ","], true);
    linha(c, 130.1, ["concluiu em ", { v: d.concl[0], w: 11 }, " de ", { v: d.concl[1], w: 26 }, " de ", { v: d.concl[2], w: 15 },
      ", o Ensino Médio conforme Artigo 24, Inciso VII da Lei 9.394 de 20 de dezembro de 1996 e da"], true);
    linha(c, 142.3, ["Resolução nº 126/2021 – CEE/MA."]);

    // local e data, alinhados à direita
    var data = ["Caxias – MA, ", { v: d.emis[0], w: 12 }, " de ", { v: d.emis[1], w: 27 }, " de ", { v: d.emis[2], w: 17 }];
    fonte(c, 12, TIMES);
    var total = data.reduce(function (s, i) { return s + (typeof i === "string" ? c.measureText(i).width : i.w); }, 0);
    var x = DIR - total;
    data.forEach(function (i) {
      fonte(c, 12, TIMES);
      if (typeof i === "string") { texto(c, i, x, 166.6); x += c.measureText(i).width; }
      else { traco(c, x, 167.2, x + i.w); noCampo(c, i.v, x, 166.6, i.w, 10); x += i.w; }
    });

    // assinaturas em branco
    traco(c, ESQ, 179, ESQ + 83);
    traco(c, DIR - 83, 179, DIR);
    return t;
  }

  function verso() {
    var par = novaTela(), t = par[0], c = par[1];
    c.strokeStyle = "#000"; c.lineWidth = 0.25;
    c.strokeRect(25.5, 19, 76, 22);
    c.fillStyle = "#000";
    fonte(c, 12, TIMES);
    ["Documento isento de autenticação pelo", "Sistema Educacional com base na", "Resolução nº 228/02 do CEE/MA de", "17/10/2002."].forEach(function (l, i) {
      var y = 24.5 + i * 4.87, pal = l.split(" ");
      if (i === 3) { texto(c, l, 28.2, y); return; }
      var soma = pal.reduce(function (s, p) { return s + c.measureText(p).width; }, 0);
      var vao = (70.6 - soma) / (pal.length - 1), x = 28.2;
      pal.forEach(function (p) { texto(c, p, x, y); x += c.measureText(p).width + vao; });
    });
    return t;
  }

  /* ---------- PDF (cada página é uma imagem JPEG em A4 paisagem, sem margem) ---------- */
  function jpeg(t) {
    var bin = atob(t.toDataURL("image/jpeg", 0.92).split(",")[1]);
    var bytes = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
    return { w: t.width, h: t.height, bytes: bytes };
  }

  // paginas: imagens na ordem das folhas; repetir a mesma imagem não aumenta o arquivo
  function montarPdf(paginas) {
    var enc = new TextEncoder(), pedacos = [], pos = 0, inicios = [];
    function por(x) { var b = typeof x === "string" ? enc.encode(x) : x; pedacos.push(b); pos += b.length; }
    function obj(n, corpo, fluxo) {
      inicios[n] = pos;
      por(n + " 0 obj\n" + corpo);
      if (fluxo) { por("\nstream\n"); por(fluxo); por("\nendstream"); }
      por("\nendobj\n");
    }
    var W = 841.89, H = 595.28;
    var imagens = paginas.filter(function (p, i) { return paginas.indexOf(p) === i; });
    var primeiraPagina = 3 + imagens.length, n = primeiraPagina + paginas.length * 2;
    por("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R /Lang (pt-BR) /ViewerPreferences << /PrintScaling /None >> >>");
    obj(2, "<< /Type /Pages /Count " + paginas.length + " /Kids [" + paginas.map(function (_, i) { return (primeiraPagina + i * 2) + " 0 R"; }).join(" ") + "] >>");
    imagens.forEach(function (g, i) {
      obj(3 + i, "<< /Type /XObject /Subtype /Image /Width " + g.w + " /Height " + g.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + g.bytes.length + " >>", g.bytes);
    });
    paginas.forEach(function (g, i) {
      var p = primeiraPagina + i * 2;
      var cmd = "q " + W + " 0 0 " + H + " 0 0 cm /I Do Q";
      obj(p, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /XObject << /I " + (3 + imagens.indexOf(g)) + " 0 R >> >> /Contents " + (p + 1) + " 0 R >>");
      obj(p + 1, "<< /Length " + cmd.length + " >>", cmd);
    });
    var xref = pos;
    por("xref\n0 " + n + "\n0000000000 65535 f \n");
    for (var j = 1; j < n; j++) por(("000000000" + inicios[j]).slice(-10) + " 00000 n \n");
    por("trailer\n<< /Size " + n + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
    return new Blob(pedacos, { type: "application/pdf" });
  }

  /* ---------- ZIP sem compressão (os PDFs já são JPEG) ---------- */
  var TABELA = (function () {
    var t = [], n, k, c;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) {
    var c = 0xffffffff;
    for (var i = 0; i < b.length; i++) c = TABELA[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // arquivos: [{ nome, bytes }]
  function montarZip(arquivos) {
    var enc = new TextEncoder(), corpo = [], indice = [], pos = 0, tamIndice = 0;
    var d = new Date();
    var hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    function bloco(campos) {                      // [valor, bytes] em little-endian
      var out = [];
      campos.forEach(function (c) { for (var i = 0; i < c[1]; i++) out.push((c[0] >>> (8 * i)) & 255); });
      return new Uint8Array(out);
    }
    arquivos.forEach(function (a) {
      var nome = enc.encode(a.nome), crc = crc32(a.bytes), n = a.bytes.length;
      // bit 11: nome em UTF-8, para os acentos
      var comum = [[20, 2], [0x800, 2], [0, 2], [hora, 2], [dia, 2], [crc, 4], [n, 4], [n, 4], [nome.length, 2], [0, 2]];
      var local = bloco([[0x04034b50, 4]].concat(comum));
      var central = bloco([[0x02014b50, 4], [20, 2]].concat(comum, [[0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]]));
      corpo.push(local, nome, a.bytes);
      indice.push(central, nome);
      pos += local.length + nome.length + n;
      tamIndice += central.length + nome.length;
    });
    var fim = bloco([[0x06054b50, 4], [0, 2], [0, 2], [arquivos.length, 2], [arquivos.length, 2], [tamIndice, 4], [pos, 4], [0, 2]]);
    return new Blob(corpo.concat(indice, [fim]), { type: "application/zip" });
  }

  function limparNome(nome) { return nome.replace(/[\\\/:*?"<>|]/g, ""); }

  // nome padrão de cada certificado; o ano é o da data de conclusão escrita nele
  function nomeCertificado(nome, ano) { return limparNome("Certificado - " + nome + (ano ? " - " + ano : "")); }
  function nomeAtual() { return nomeCertificado(atual.base.nome, partes(el("certForm").elements.concl.value)[2] || atual.ano); }

  function baixar(blob, nome) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = limparNome(nome);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }

  function dadosDe(aluno) {
    var x = aluno.ficha.cert;
    return {
      nome: aluno.nome, mae: aluno.mae, pai: x.pai, nasc: partesBr(aluno.nasc), mun: x.mun, uf: x.uf,
      doc: x.cpf   // o CPF é o número de identificação (Lei 14.534/2023): vai no espaço do RG
    };
  }
  function comBrasao() { return brasao.complete ? Promise.resolve() : brasao.decode(); }

  /* ---------- Lote: um PDF com frente e verso de cada aluno ---------- */
  var lote = null;
  function criarLote() {
    lote = document.createElement("dialog");
    lote.className = "cert cert-lote";
    lote.setAttribute("aria-labelledby", "loteTitulo");
    lote.innerHTML =
      '<div class="cert-cab"><div><h2 id="loteTitulo">Certificados em lote</h2><p class="nota" id="loteSub"></p></div>' +
      '<div class="acoes"><button type="button" class="btn btn-primario" id="loteBaixar">Baixar PDF único</button>' +
      '<button type="button" class="btn btn-primario" id="loteZip">Baixar ZIP</button>' +
      '<button type="button" class="btn" id="loteFechar">Fechar</button></div></div>' +
      '<form class="cert-campos" id="loteForm" onsubmit="return false"></form>' +
      '<div class="cert-avisos" id="loteAvisos" role="status"></div>' +
      '<ol class="lote-lista" id="loteLista"></ol>';
    document.body.appendChild(lote);
    lote.querySelector("#loteFechar").addEventListener("click", function () { lote.close(); });
  }

  // alunos: só os aprovados; nome é usado no título e no nome do arquivo
  function abrirLote(alunos, nome, ano) {
    if (!lote) criarLote();
    var q = function (id) { return lote.querySelector("#" + id); };
    var bases = alunos.map(dadosDe);
    q("loteSub").textContent = nome + " · " + bases.length + (bases.length === 1 ? " certificado" : " certificados") + " (frente e verso)";
    q("loteForm").innerHTML = campo("concl", "Data de conclusão", "date", ano + "-12-31") + campo("emis", "Data de emissão", "date", hoje());
    q("loteAvisos").textContent = "Confira a data de conclusão na ata da escola. Dados que faltam no cadastro saem em branco: complete à mão ou emita esse aluno pela ficha.";
    q("loteLista").innerHTML = "";
    bases.forEach(function (d) {
      var falta = [["mae", "mãe"], ["pai", "pai"], ["mun", "município"], ["uf", "estado"], ["doc", "CPF"]]
        .filter(function (x) { return !d[x[0]]; }).map(function (x) { return x[1]; });
      var li = document.createElement("li");
      li.textContent = d.nome + (falta.length ? " — falta: " + falta.join(", ") : "");
      q("loteLista").appendChild(li);
    });
    var botoes = [q("loteBaixar"), q("loteZip")], rotulos = ["Baixar PDF único", "Baixar ZIP"];
    function liberar() { botoes.forEach(function (b, i) { b.disabled = false; b.textContent = rotulos[i]; }); }
    liberar();

    // separado = um PDF por aluno dentro de um ZIP; senão, um PDF só com todos
    function gerar(botao, separado) {
      botoes.forEach(function (b) { b.disabled = true; });
      var f = q("loteForm"), concl = partes(f.elements.concl.value), emis = partes(f.elements.emis.value);
      var paginas = [], arquivos = [], usados = {}, costas, i = 0;
      comBrasao().then(function passo() {
        if (!lote.open) return;                 // fechou a janela: cancela
        costas = costas || jpeg(verso());
        if (i < bases.length) {
          var d = bases[i], cod = alunos[i].cod;
          i++;
          d.concl = concl; d.emis = emis;
          var folhas = [jpeg(frente(d)), costas];
          if (!separado) paginas.push(folhas[0], folhas[1]);
          else {
            var arq = nomeCertificado(d.nome, concl[2] || ano);
            if (usados[arq]) arq += " (" + cod + ")";   // homônimos
            usados[arq] = true;
            return montarPdf(folhas).arrayBuffer().then(function (buf) {
              arquivos.push({ nome: arq + ".pdf", bytes: new Uint8Array(buf) });
              return proximo();
            });
          }
          return proximo();
        }
        if (separado) baixar(montarZip(arquivos), "Certificados - " + nome + ".zip");
        else baixar(montarPdf(paginas), "Certificados - " + nome + ".pdf");
        liberar();

        function proximo() {
          botao.textContent = "Gerando " + i + " de " + bases.length + "…";
          return new Promise(function (r) { setTimeout(r, 30); }).then(passo);
        }
      }).catch(function (e) { liberar(); q("loteAvisos").textContent = "Não foi possível gerar o arquivo: " + e.message; });
    }
    botoes[0].onclick = function () { gerar(botoes[0], false); };
    botoes[1].onclick = function () { gerar(botoes[1], true); };
    lote.showModal();
  }

  /* ---------- Caixa de diálogo ---------- */
  function el(id) { return dlg.querySelector("#" + id); }

  function criar() {
    dlg = document.createElement("dialog");
    dlg.className = "cert";
    dlg.setAttribute("aria-labelledby", "certTitulo");
    dlg.innerHTML =
      '<div class="cert-cab"><div><h2 id="certTitulo">Conferir certificado</h2><p class="nota" id="certAluno"></p></div>' +
      '<div class="acoes"><button type="button" class="btn" id="certImprimir">Imprimir</button>' +
      '<button type="button" class="btn btn-primario" id="certSalvar">Salvar PDF</button>' +
      '<button type="button" class="btn" id="certFechar">Fechar</button></div></div>' +
      '<form class="cert-campos" id="certForm" onsubmit="return false"></form>' +
      '<div class="cert-avisos" id="certAvisos" role="status"></div>' +
      '<div class="cert-paginas" id="certPaginas"></div>';
    document.body.appendChild(dlg);
    el("certFechar").addEventListener("click", fechar);
    el("certImprimir").addEventListener("click", imprimir);
    el("certSalvar").addEventListener("click", salvar);
    el("certForm").addEventListener("input", desenhar);
  }

  function campo(nome, rotulo, tipo, valor) {
    return '<label><span class="rotulo">' + rotulo + '</span><input name="' + nome + '" type="' + tipo + '" value="' + valor + '" autocomplete="off"></label>';
  }

  function desenhar() {
    var f = el("certForm"), b = atual.base;
    function v(nome) { return f.elements[nome] ? f.elements[nome].value.trim().toUpperCase() : b[nome]; }
    var d = {
      nome: b.nome, mae: b.mae, nasc: b.nasc,
      pai: v("pai"), mun: v("mun"), uf: v("uf"), doc: v("doc"),
      concl: partes(f.elements.concl.value), emis: partes(f.elements.emis.value)
    };
    telas = [frente(d), verso()];
    telas[0].setAttribute("aria-label", "Frente do certificado de " + b.nome);
    telas[1].setAttribute("aria-label", "Verso do certificado");
    el("certPaginas").replaceChildren(telas[0], telas[1]);

    var falta = [["mae", "nome da mãe"], ["pai", "nome do pai"], ["mun", "município de nascimento"], ["uf", "estado de nascimento"], ["doc", "CPF"]]
      .filter(function (x) { return !d[x[0]]; }).map(function (x) { return x[1]; });
    var avisos = [];
    if (falta.length) avisos.push("Em branco no certificado: " + falta.join(", ") + ".");
    avisos.push("Confira a data de conclusão na ata da escola; o SIAEP informa apenas o ano.");
    el("certAvisos").textContent = avisos.join(" ");
  }

  function abrir(aluno, matricula) {
    if (!dlg) criar();
    var base = dadosDe(aluno);
    atual = { aluno: aluno, base: base, ano: matricula.ano };
    el("certAluno").textContent = aluno.nome + " · código " + aluno.cod + " · concluiu a 3ª série em " + matricula.ano + " (" + matricula.sit + ")";
    // datas sempre editáveis; os demais campos só aparecem quando faltam no cadastro
    var h = campo("concl", "Data de conclusão", "date", matricula.ano + "-12-31") + campo("emis", "Data de emissão", "date", hoje());
    [["pai", "Nome do pai"], ["mun", "Município de nascimento"], ["uf", "Estado de nascimento"], ["doc", "Número do CPF"]].forEach(function (c) {
      if (!base[c[0]]) h += campo(c[0], c[1], "text", "");
    });
    el("certForm").innerHTML = h;
    comBrasao().then(function () { desenhar(); dlg.showModal(); });
  }

  function fechar() {
    if (lote && lote.open) lote.close();
    if (dlg && dlg.open) dlg.close();
    if (dlg) { el("certPaginas").replaceChildren(); telas = []; }
  }

  function imprimir() {
    var area = document.createElement("div");
    area.id = "certImpressao";
    var imagens = telas.map(function (t) {
      var i = new Image(); i.src = t.toDataURL("image/jpeg", 0.95); i.alt = ""; area.appendChild(i); return i;
    });
    var pagina = document.createElement("style");
    pagina.textContent = "@page { size: A4 landscape; margin: 0; }";
    Promise.all(imagens.map(function (i) { return i.decode(); })).then(function () {
      var titulo = document.title;
      document.title = nomeAtual();
      document.head.appendChild(pagina);
      document.body.appendChild(area);
      document.body.classList.add("imprimindo-cert");
      window.addEventListener("afterprint", function () {
        document.body.classList.remove("imprimindo-cert"); area.remove(); pagina.remove(); document.title = titulo;
      }, { once: true });
      window.print();
    });
  }

  function salvar() {
    baixar(montarPdf(telas.map(jpeg)), nomeAtual() + ".pdf");
  }

  return { abrir: abrir, abrirLote: abrirLote, fechar: fechar };
})();
