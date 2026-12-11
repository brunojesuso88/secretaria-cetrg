(function () {
  "use strict";

  var LEG = {
    MTR: ["Matriculado (regular)", "ok", "Aluno com matrícula ativa e regular na turma."],
    MTI: ["Matriculado por transferência interna", "ok", "Aluno ativo que ingressou na turma vindo de outra turma ou escola da própria rede estadual."],
    MTE: ["Matriculado por transferência externa", "ok", "Aluno ativo que ingressou vindo de outra rede de ensino (municipal, privada ou de outro estado)."],
    ABT: ["Aberto", "ok"],
    FAM: ["Aprovado por média", "apr"], FAF: ["Aprovado por recuperação final", "apr"], FAC: ["Aprovado em conselho", "apr"],
    FAP: ["Aprovado com pendência", "apr"], FPQ: ["Aprovado com pendência quitada", "apr"], FCL: ["Aprovado por ciclo", "apr"], NRP: ["Não reprova", "apr"],
    FAE: ["Aprovado em eletiva", "apr"],
    FRP: ["Reprovado", "rep"], FRF: ["Reprovado por falta", "rep"], FPR: ["Reprovado com pendência recusada", "rep"],
    CTI: ["Cancelado por transferência interna", "can", "Aluno que saiu da turma para outra turma ou escola dentro da própria rede estadual."],
    CTE: ["Cancelado por transferência externa", "can", "Aluno que saiu da escola para outra rede de ensino (municipal, privada ou outro estado)."],
    CPG: ["Cancelado pelo gestor", "can", "Matrícula encerrada administrativamente pela gestão escolar (ex.: correção de duplicidade ou ajuste cadastral)."],
    CEV: ["Cancelado por abandono", "can"], CFL: ["Cancelado por falecimento", "can"], TRA: ["Trancado pelo responsável", "can"]
  };
  var GRUPOS = [
    ["ok", "Matrícula ativa"], ["apr", "Aprovado"], ["rep", "Reprovado"], ["can", "Cancelado ou trancado"]
  ];
  var POR_PAGINA = 50;

  var D = null;          // dados
  var porCod = {};       // índice de estudantes
  var filtro = { ano: "", turma: "", sit: "", q: "", pagina: 0, chave: "nome", dir: 1 };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function digitos(s) { return String(s || "").replace(/\D/g, ""); }
  function grupo(sit) { return LEG[sit] ? LEG[sit][1] : "out"; }
  function selo(sit) {
    return '<span class="selo g-' + grupo(sit) + '" title="' + esc(LEG[sit] ? LEG[sit][0] : "Código sem legenda") + '">' + esc(sit) + "</span>";
  }
  function plural(n, um, muitos) { return n + " " + (n === 1 ? um : muitos); }
  function anos() { return D.anos; }

  /* ---------- Roteamento ---------- */
  function rota() {
    var p = (location.hash || "#/visao").slice(2).split("/");
    var tela = p[0] || "visao";
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === (tela === "aluno" ? "estudantes" : tela)) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    $("acoes").innerHTML = "";
    window.Certificado.fechar();
    if (tela === "aluno" && porCod[p[1]]) verFicha(porCod[p[1]]);
    else if (tela === "estudantes") verEstudantes();
    else if (tela === "turmas") verTurmas();
    else if (tela === "legenda") verLegenda();
    else if (tela === "pendencias") verPendencias();
    else if (tela === "atualizar") verAtualizar();
    else verVisao();
    window.scrollTo(0, 0);
  }

  function acao(texto, fn, primario) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "btn" + (primario ? " btn-primario" : ""); b.textContent = texto;
    b.addEventListener("click", fn);
    $("acoes").appendChild(b);
  }

  /* ---------- Visão geral ---------- */
  function verVisao() {
    $("titulo").textContent = "Visão geral";
    var total = D.alunos.length, registros = 0, comFicha = 0;
    var porAno = {};
    D.alunos.forEach(function (a) {
      if (a.ficha) comFicha++;
      a.mat.forEach(function (m) {
        registros++;
        var y = porAno[m.ano] = porAno[m.ano] || { total: 0, ok: 0, apr: 0, rep: 0, can: 0, out: 0 };
        y.total++; y[grupo(m.sit)]++;
      });
    });
    var max = Math.max.apply(null, anos().map(function (y) { return porAno[y].total; }));
    var ind = [
      [total, "Estudantes", "cadastros distintos"],
      [registros, "Matrículas na 3ª série", "registros em turma"],
      [D.turmas.length, "Turmas", anos()[anos().length - 1] + " a " + anos()[0]],
      [comFicha, "Fichas completas", comFicha === total ? "todos os estudantes" : "faltam " + (total - comFicha)]
    ];
    var h = '<div class="atalhos">' +
      '<a class="atalho principal" href="#/pendencias"><b>Pendências ' + esc(anos()[0]) + '</b><span>Estudantes com cadastro incompleto ou sem resultado final</span></a>' +
      '<a class="atalho" href="#/atualizar"><b>Atualizar dados</b><span>Dados de ' + esc(D.coletadoEm) + ' · como trazer as informações novas do SIAEP</span></a></div>';
    h += '<div class="indicadores">' + ind.map(function (i) {
      return '<div class="indicador"><span class="rotulo">' + esc(i[1]) + "</span><b>" + i[0] + '</b><span class="nota">' + esc(i[2]) + "</span></div>";
    }).join("") + "</div>";

    h += '<section class="painel"><div class="painel-cab"><h2>Matrículas por ano e situação</h2><div class="chaves">' +
      GRUPOS.map(function (g) { return '<span style="--c:var(--' + g[0] + '-b)">' + g[1] + "</span>"; }).join("") +
      '</div></div><div class="painel-corpo barras">';
    h += anos().map(function (y) {
      var v = porAno[y];
      var resumo = GRUPOS.filter(function (g) { return v[g[0]]; }).map(function (g) { return g[1] + ": " + v[g[0]]; }).join(" · ");
      return '<a class="barra" href="#/estudantes" data-ano="' + y + '" title="' + esc(y + " — " + resumo) + '" aria-label="' + esc(y + ": " + v.total + " matrículas. " + resumo) + '"><b>' + y + '</b><span class="trilho" style="width:' + (v.total / max * 100) + '%">' +
        GRUPOS.concat([["out", "Outros"]]).filter(function (g) { return v[g[0]]; }).map(function (g) {
          return '<i style="--c:var(--' + g[0] + '-b);flex:' + v[g[0]] + ' 1 0"></i>';
        }).join("") + "</span><em>" + v.total + "</em></a>";
    }).join("");
    h += '</div><div class="painel-corpo nota">Selecione um ano para ver os estudantes.</div></section>';
    $("conteudo").innerHTML = h;
    $("conteudo").querySelectorAll("[data-ano]").forEach(function (a) {
      a.addEventListener("click", function () { filtro.ano = a.dataset.ano; filtro.turma = ""; filtro.sit = ""; filtro.q = ""; filtro.pagina = 0; });
    });
  }

  /* ---------- Estudantes ---------- */
  function matriculasFiltradas(a) {
    return a.mat.filter(function (m) {
      return (!filtro.ano || m.ano === filtro.ano) && (!filtro.turma || m.codTurma === filtro.turma) && (!filtro.sit || m.sit === filtro.sit);
    });
  }
  // matrícula que representa o aluno: a do ano mais recente, de preferência uma não cancelada
  function atual(mats) {
    var doAno = mats.filter(function (m) { return m.ano === mats[0].ano; });
    return doAno.filter(function (m) { return grupo(m.sit) !== "can"; })[0] || doAno[0];
  }
  function riscado(m) { return grupo(m.sit) === "can" ? ' cancelado" title="Matrícula cancelada' : ""; }

  // cor do card: apto ao certificado (a mesma regra do botão), cursando o ano atual ou não apto
  var CORES = { apto: "Apto a receber o certificado", curso: "Cursando", nao: "Não apto ao certificado" };
  function condicao(a) {
    if (a.mat.some(function (m) { return CONCLUIU[m.sit]; })) return "apto";
    return a.mat.some(function (m) { return m.ano === anos()[0] && grupo(m.sit) === "ok"; }) ? "curso" : "nao";
  }
  function rotuloCor(c) { return c === "curso" ? CORES.curso + " em " + anos()[0] : CORES[c]; }
  function chavesCor() {
    return '<div class="chaves-cor">' + ["curso", "apto", "nao"].map(function (c) { return '<span class="cor-' + c + '">' + rotuloCor(c) + "</span>"; }).join("") + "</div>";
  }

  function lista() {
    var q = norm(filtro.q.trim()), qd = digitos(filtro.q);
    var out = [];
    D.alunos.forEach(function (a) {
      var m = matriculasFiltradas(a);
      if (!m.length) return;
      m = [atual(m)];
      if (q && a.busca.indexOf(q) < 0 && !(qd.length >= 4 && /^[\d.\-\s\/]+$/.test(filtro.q) && a.numeros.indexOf(qd) >= 0)) return;
      out.push({ a: a, m: m[0], cod: Number(a.cod), nome: a.nome, nasc: a.nascOrd, mae: a.mae, ano: m[0].ano, sit: m[0].sit });
    });
    var k = filtro.chave, d = filtro.dir;
    out.sort(function (x, y) {
      if (x[k] < y[k]) return -d;
      if (x[k] > y[k]) return d;
      return x.nome < y.nome ? -1 : 1;
    });
    return out;
  }

  function opcoes(sel, itens, vazio, valor) {
    sel.innerHTML = '<option value="">' + esc(vazio) + "</option>" + itens.map(function (i) {
      return '<option value="' + esc(i[0]) + '">' + esc(i[1]) + "</option>";
    }).join("");
    sel.value = valor;
    if (sel.value !== valor) sel.value = "";
  }
  function atualizarOpcoes() {
    opcoes($("fAno"), anos().map(function (y) { return [y, y]; }), "Todos os anos", filtro.ano);
    var turmas = D.turmas.filter(function (t) { return !filtro.ano || t.ano === filtro.ano; });
    opcoes($("fTurma"), turmas.map(function (t) { return [t.cod, t.num + " · " + t.turno.toLowerCase()]; }), "Todas as turmas", filtro.turma);
    filtro.turma = $("fTurma").value;
    var sits = {};
    D.alunos.forEach(function (a) {
      a.mat.forEach(function (m) { if ((!filtro.ano || m.ano === filtro.ano) && (!filtro.turma || m.codTurma === filtro.turma)) sits[m.sit] = 1; });
    });
    opcoes($("fSit"), Object.keys(sits).sort().map(function (s) { return [s, s + " – " + (LEG[s] ? LEG[s][0] : "")]; }), "Todas as situações", filtro.sit);
    filtro.sit = $("fSit").value;
  }

  function verEstudantes() {
    $("titulo").textContent = "Estudantes";
    acao("Baixar CSV", baixarCsv);
    acao("Imprimir lista", imprimirLista, true);
    $("conteudo").innerHTML =
      '<div class="painel filtros">' +
        '<div><label class="rotulo" for="fAno">Ano letivo</label><select id="fAno"></select></div>' +
        '<div><label class="rotulo" for="fTurma">Turma</label><select id="fTurma"></select></div>' +
        '<div><label class="rotulo" for="fSit">Situação</label><select id="fSit"></select></div>' +
        '<div class="larga"><label class="rotulo" for="fBusca">Buscar por nome, mãe, código ou CPF</label><input id="fBusca" type="search" autocomplete="off" placeholder="Digite para filtrar…"></div>' +
      '</div><section class="painel" id="resultado"></section>';
    atualizarOpcoes();
    $("fBusca").value = filtro.q;
    ["fAno", "fTurma", "fSit"].forEach(function (id) {
      $(id).addEventListener("change", function () {
        filtro.ano = $("fAno").value; filtro.turma = $("fTurma").value; filtro.sit = $("fSit").value; filtro.pagina = 0;
        if (id === "fAno") filtro.turma = "";
        atualizarOpcoes(); desenharLista();
      });
    });
    $("fBusca").addEventListener("input", function () { filtro.q = this.value; filtro.pagina = 0; desenharLista(); });
    desenharLista();
  }

  function desenharLista(tudo) {
    var l = lista();
    var paginas = Math.max(1, Math.ceil(l.length / POR_PAGINA));
    if (filtro.pagina >= paginas) filtro.pagina = paginas - 1;
    var fatia = tudo ? l : l.slice(filtro.pagina * POR_PAGINA, (filtro.pagina + 1) * POR_PAGINA);
    var cols = [["cod", "Código"], ["nome", "Estudante"], ["nasc", "Nascimento"], ["mae", "Mãe"], ["ano", "Turma"], ["sit", "Situação"]];
    var h = '<div class="painel-cab"><h2>' + plural(l.length, "estudante", "estudantes") + '</h2><span class="nota">Selecione um nome para abrir a ficha completa.</span></div>' + chavesCor();
    if (!l.length) {
      $("resultado").innerHTML = h + '<p class="vazio">Nenhum estudante com esses filtros. Limpe a busca ou escolha outro ano.</p>';
      return;
    }
    h += '<div class="rolagem"><table class="lista"><thead><tr>' + cols.map(function (c) {
      var s = filtro.chave === c[0] ? ' aria-sort="' + (filtro.dir > 0 ? "ascending" : "descending") + '"' : "";
      return "<th" + s + '><button type="button" data-k="' + c[0] + '">' + c[1] + "</button></th>";
    }).join("") + "</tr></thead><tbody>";
    h += fatia.map(function (r) {
      var c = condicao(r.a);
      return '<tr class="clicavel cor-' + c + '" aria-description="' + rotuloCor(c) + '" data-cod="' + esc(r.a.cod) + '">' +
        '<td class="num" data-rot="Código">' + esc(r.a.cod) + "</td>" +
        '<td><a class="nome' + riscado(r.m) + '" href="#/aluno/' + esc(r.a.cod) + '">' + esc(r.a.nome) + "</a></td>" +
        '<td class="num" data-rot="Nascimento">' + esc(r.a.nasc) + "</td>" +
        '<td data-rot="Mãe">' + esc(r.a.mae) + "</td>" +
        '<td data-rot="Turma">' + esc(r.m.turma) + '<span class="sub">' + esc(r.m.ano + " · " + r.m.turno.toLowerCase()) + "</span></td>" +
        '<td data-rot="Situação">' + selo(r.m.sit) + '<span class="sub">' + esc(LEG[r.m.sit] ? LEG[r.m.sit][0] : "") + "</span></td></tr>";
    }).join("");
    h += "</tbody></table></div>";
    if (paginas > 1 && !tudo) {
      h += '<div class="paginas"><button class="btn" type="button" id="pAnt"' + (filtro.pagina === 0 ? " disabled" : "") + ">Anterior</button><span>Página " + (filtro.pagina + 1) + " de " + paginas + '</span><button class="btn" type="button" id="pProx"' + (filtro.pagina >= paginas - 1 ? " disabled" : "") + ">Próxima</button></div>";
    }
    $("resultado").innerHTML = h;
    $("resultado").querySelectorAll("th button").forEach(function (b) {
      b.addEventListener("click", function () {
        if (filtro.chave === b.dataset.k) filtro.dir *= -1; else { filtro.chave = b.dataset.k; filtro.dir = 1; }
        desenharLista();
      });
    });
    $("resultado").querySelectorAll("tr[data-cod]").forEach(function (tr) {
      tr.addEventListener("click", function (e) { if (e.target.tagName !== "A") location.hash = "#/aluno/" + tr.dataset.cod; });
    });
    if ($("pAnt")) $("pAnt").addEventListener("click", function () { filtro.pagina--; desenharLista(); });
    if ($("pProx")) $("pProx").addEventListener("click", function () { filtro.pagina++; desenharLista(); });
  }

  function imprimirLista() { desenharLista(true); window.print(); desenharLista(); }

  function baixarCsv() {
    var linhas = [["Código", "Estudante", "Nascimento", "Mãe", "Ano", "Turma", "Turno", "Situação", "Descrição"]].concat(lista().map(function (r) {
      return [r.a.cod, r.a.nome, r.a.nasc, r.a.mae, r.m.ano, r.m.turma, r.m.turno, r.m.sit, LEG[r.m.sit] ? LEG[r.m.sit][0] : ""];
    }));
    salvarCsv(linhas, "estudantes_3a_serie" + (filtro.ano ? "_" + filtro.ano : "") + ".csv");
  }

  function salvarCsv(linhas, nome) {
    var txt = linhas.map(function (l) {
      return l.map(function (c) {
        var v = String(c);
        if (/^[=+\-@]/.test(v)) v = "'" + v;
        return '"' + v.replace(/"/g, '""') + '"';
      }).join(";");
    }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" }));
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Ficha ---------- */
  function campos(pares) {
    return '<dl class="campos">' + pares.map(function (p) {
      return '<div><dt class="rotulo">' + esc(p[0]) + "</dt><dd" + (p[1] ? "" : ' class="nada"') + ">" + (p[1] ? esc(p[1]) : "Não informado") + "</dd></div>";
    }).join("") + "</dl>";
  }
  function secao(id, titulo, corpo, visivel) {
    return '<section class="secao painel" id="s-' + id + '" role="tabpanel"' + (visivel ? "" : " hidden") + '><div class="painel-cab titulo-secao"><h3>' + titulo + "</h3></div>" + corpo + "</section>";
  }

  function verFicha(a) {
    $("titulo").textContent = "Ficha do estudante";
    acao("Voltar à lista", function () { location.hash = "#/estudantes"; });
    acao("Imprimir ficha", function () { window.print(); });
    // certificado só para quem foi aprovado na 3ª série (aprovação com pendência em aberto não conta)
    var conclusao = a.mat.filter(function (m) { return CONCLUIU[m.sit]; })[0];
    if (a.ficha && conclusao) acao("Emitir certificado", function () { window.Certificado.abrir(a, conclusao); }, true);

    var partes = a.nome.split(" ").filter(function (p) { return p.length > 2; });
    var iniciais = (partes[0] || a.nome).charAt(0) + (partes.length > 1 ? partes[partes.length - 1].charAt(0) : "");
    var ult = atual(a.mat);
    var cor = condicao(a);
    var h = '<div class="painel ficha-topo cor-' + cor + '"><div class="avatar" aria-hidden="true">' + esc(iniciais) + "</div><div><h2" + (grupo(ult.sit) === "can" ? ' class="cancelado" title="Matrícula cancelada"' : "") + ">" + esc(a.nome) + '</h2><div class="chips">' +
      "<span>Código <b>" + esc(a.cod) + "</b></span><span>Nascimento <b>" + esc(a.nasc) + "</b></span><span>Mãe <b>" + esc(a.mae) + "</b></span>" +
      "<span>3ª série " + esc(ult.ano) + " " + selo(ult.sit) + "</span><span><b>" + rotuloCor(cor) + "</b></span></div></div></div>";

    var abas = [["basicos", "Dados básicos"], ["documentos", "Documentos"], ["endereco", "Endereço"], ["turmas", "Turmas"]];
    h += '<div class="abas" role="tablist">' + abas.map(function (x, i) {
      return '<button type="button" role="tab" data-aba="' + x[0] + '" aria-controls="s-' + x[0] + '" aria-selected="' + (i === 0) + '">' + x[1] + "</button>";
    }).join("") + "</div>";

    var f = a.ficha;
    var pendente = '<p class="vazio">A ficha deste estudante ainda não foi coletada do SIAEP.</p>';
    h += secao("basicos", "Dados básicos", f ? campos(f.basicos) : pendente, true);
    h += secao("documentos", "Documentos", f ? campos(f.documentos) : pendente);
    var endVazio = f && !f.endereco.some(function (p) { return p[1]; });
    h += secao("endereco", "Endereço", f ? (endVazio ? '<p class="vazio">Não há endereço cadastrado no SIAEP para este estudante.</p>' : campos(f.endereco)) : pendente);

    var tur = "";
    if (f && f.turmas.linhas.length) {
      tur = '<div class="rolagem"><table><thead><tr>' + f.turmas.cab.map(function (c) { return "<th>" + esc(c === "Periodo" ? "Período" : c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        f.turmas.linhas.map(function (l) {
          return "<tr>" + l.map(function (c, i) {
            var m = f.turmas.cab[i] === "Situação" && /^\(?([A-Z]{3})\)?\s*(?:-\s*(.*))?$/.exec(String(c).trim());
            if (!m) return "<td>" + esc(c) + "</td>";
            var motivo = /\(\s*([^()]+?)\s*\)\s*$/.exec(m[2] || "");
            return "<td>" + selo(m[1]) + '<span class="sub">' + esc(LEG[m[1]] ? LEG[m[1]][0] : (m[2] || "")) + "</span>" + (motivo ? '<span class="sub">Motivo: ' + esc(motivo[1].toLowerCase()) + "</span>" : "") + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>";
      if (f.turmas.paginado) tur += '<p class="vazio">O SIAEP mostra mais de uma página de turmas; aqui está apenas a primeira.</p>';
    } else if (f) {
      tur = '<p class="vazio">Nenhuma turma listada na aba Turmas do SIAEP.</p>';
    } else tur = pendente;
    h += secao("turmas", "Turmas (histórico no SIAEP)", tur);

    $("conteudo").innerHTML = h;
    $("conteudo").querySelectorAll("[data-aba]").forEach(function (b) {
      b.addEventListener("click", function () {
        $("conteudo").querySelectorAll("[data-aba]").forEach(function (o) {
          o.setAttribute("aria-selected", o === b);
          $("s-" + o.dataset.aba).hidden = o !== b;
        });
      });
    });
  }

  /* ---------- Turmas e legenda ---------- */
  function aprovadosDe(codTurmas) {
    return D.alunos.filter(function (a) {
      return a.ficha && a.mat.some(function (m) { return codTurmas.indexOf(m.codTurma) >= 0 && CONCLUIU[m.sit]; });
    });
  }
  function botaoLote(codTurmas, texto, nome, ano) {
    var n = aprovadosDe(codTurmas).length;
    return '<button type="button" class="btn lote" data-lote="' + esc(codTurmas.join(",")) + '" data-nome="' + esc(nome) + '" data-ano="' + esc(ano) + '"' +
      (n ? ">" + texto + " (" + n + ")" : " disabled>Sem aprovados") + "</button>";
  }

  function verTurmas() {
    $("titulo").textContent = "Turmas";
    $("conteudo").innerHTML = anos().map(function (y) {
      var ts = D.turmas.filter(function (t) { return t.ano === y; });
      return '<div class="ano-bloco"><div class="ano-cab"><h2>' + y + ' <span class="nota">' + plural(ts.length, "turma", "turmas") + "</span></h2>" +
        botaoLote(ts.map(function (t) { return t.cod; }), "Certificados do ano", "3ª série " + y, y) + '</div><div class="grade">' + ts.map(function (t) {
        return '<div class="turma-cartao"><a class="painel turma" href="#/estudantes" data-turma="' + esc(t.cod) + '" data-ano="' + y + '"><b>' + esc(t.num) + '</b><span class="sub">' + esc(t.etapa) + '</span><span class="sub">' + esc(t.turno.toLowerCase()) + " · " + plural(t.total, "matrícula", "matrículas") + " · turma " + esc(t.cod) + "</span></a>" + botaoLote([t.cod], "Baixar certificados", t.num, y) + "</div>";
      }).join("") + "</div></div>";
    }).join("");
    $("conteudo").querySelectorAll("[data-lote]").forEach(function (b) {
      b.addEventListener("click", function () {
        window.Certificado.abrirLote(aprovadosDe(b.dataset.lote.split(",")), b.dataset.nome, b.dataset.ano);
      });
    });
    $("conteudo").querySelectorAll("[data-turma]").forEach(function (a) {
      a.addEventListener("click", function () { filtro.ano = a.dataset.ano; filtro.turma = a.dataset.turma; filtro.sit = ""; filtro.q = ""; filtro.pagina = 0; });
    });
  }

  function verLegenda() {
    $("titulo").textContent = "Códigos de situação";
    $("conteudo").innerHTML = '<div class="legenda">' + GRUPOS.map(function (g) {
      return '<section class="painel"><div class="painel-cab"><h2>' + g[1] + "</h2></div><ul>" + Object.keys(LEG).filter(function (c) { return LEG[c][1] === g[0]; }).map(function (c) {
        return "<li>" + selo(c) + "<span>" + esc(LEG[c][0]) + (LEG[c][2] ? '<span class="sub">' + esc(LEG[c][2]) + "</span>" : "") + "</span></li>";
      }).join("") + "</ul></section>";
    }).join("") + "</div>";
  }

  /* ---------- Pendências do ano mais recente ---------- */
  var CONCLUIU = { FAM: 1, FAF: 1, FAC: 1, FPQ: 1, FCL: 1 };
  var EXIGIDOS = [["cpf", "CPF"], ["rg", "RG"], ["pai", "Nome do pai"], ["mun", "Município de nascimento"], ["uf", "UF de nascimento"]];

  function pendencias(ano) {
    var repetidos = {};
    ["cpf", "rg"].forEach(function (k) {
      var vistos = {};
      D.alunos.forEach(function (a) {
        var v = a.ficha && digitos(a.ficha.cert[k]);
        if (v) (vistos[v] = vistos[v] || []).push(a.cod);
      });
      Object.keys(vistos).forEach(function (v) {
        if (vistos[v].length > 1) vistos[v].forEach(function (cod) {
          repetidos[cod] = (repetidos[cod] || []).concat((k === "cpf" ? "CPF" : "RG") + " igual ao do cadastro " + vistos[v].filter(function (c) { return c !== cod; }).join(", "));
        });
      });
    });
    var out = [];
    D.alunos.forEach(function (a) {
      var doAno = a.mat.filter(function (m) { return m.ano === ano; });
      // quem só tem matrícula cancelada no ano não entra
      var m = doAno.filter(function (x) { return grupo(x.sit) !== "can"; })[0];
      if (!m) return;
      var faltam = [];
      if (!a.ficha) faltam.push("Ficha não coletada");
      else {
        EXIGIDOS.forEach(function (e) { if (!a.ficha.cert[e[0]]) faltam.push(e[1]); });
        if (!a.ficha.endereco.some(function (p) { return p[1]; })) faltam.push("Endereço");
      }
      var resultado = CONCLUIU[m.sit] ? "" : (grupo(m.sit) === "ok" ? "Sem resultado final" : (LEG[m.sit] ? LEG[m.sit][0] : m.sit));
      var dup = repetidos[a.cod] || [];
      if (faltam.length || resultado || dup.length) out.push({ a: a, m: m, faltam: faltam, resultado: resultado, dup: dup });
    });
    return out;
  }

  var tipoPend = "";
  function verPendencias() {
    var ano = anos()[0], todas = pendencias(ano);
    var TIPOS = [
      ["", "Com alguma pendência", function () { return true; }],
      ["cad", "Cadastro incompleto", function (p) { return p.faltam.length; }],
      ["res", "Sem aprovação registrada", function (p) { return p.resultado; }],
      ["dup", "Documento repetido", function (p) { return p.dup.length; }]
    ];
    var tipo = TIPOS.filter(function (t) { return t[0] === tipoPend; })[0] || TIPOS[0];
    var l = todas.filter(tipo[2]);
    $("titulo").textContent = "Pendências " + ano;
    acao("Voltar ao início", function () { location.hash = "#/visao"; });
    acao("Baixar CSV", function () {
      salvarCsv([["Código", "Estudante", "Turma", "Situação", "Falta no cadastro", "Resultado", "Documento repetido"]].concat(l.map(function (p) {
        return [p.a.cod, p.a.nome, p.m.turma, p.m.sit, p.faltam.join(", "), p.resultado, p.dup.join("; ")];
      })), "pendencias_" + ano + ".csv");
    });
    acao("Imprimir", function () { window.print(); }, true);
    var h = '<div class="indicadores filtro-pend">' + TIPOS.map(function (t) {
      return '<button type="button" class="indicador" data-tipo="' + t[0] + '" aria-pressed="' + (t === tipo) + '"><span class="rotulo">' + t[1] + "</span><b>" + todas.filter(t[2]).length + "</b></button>";
    }).join("") + '</div><section class="painel"><div class="painel-cab"><h2>' + plural(l.length, "estudante", "estudantes") + " · " + tipo[1].toLowerCase() + '</h2><span class="nota">Dados de ' + esc(D.coletadoEm) + ". Não inclui o lançamento de notas de pendência do SIAEP.</span></div>";
    if (!l.length) h += '<p class="vazio">Nenhuma pendência deste tipo.</p>';
    else h += chavesCor() + '<div class="rolagem"><table class="lista"><thead><tr><th>Estudante</th><th>Turma</th><th>Situação</th><th>O que resolver</th></tr></thead><tbody>' + l.map(function (p) {
      var itens = [];
      if (p.faltam.length) itens.push("Falta: " + p.faltam.join(", "));
      if (p.resultado) itens.push(p.resultado);
      itens = itens.concat(p.dup);
      return '<tr class="cor-' + condicao(p.a) + '"><td><a class="nome" href="#/aluno/' + esc(p.a.cod) + '">' + esc(p.a.nome) + '</a><span class="sub">Código ' + esc(p.a.cod) + "</span></td>" +
        '<td data-rot="Turma">' + esc(p.m.turma) + '</td><td data-rot="Situação">' + selo(p.m.sit) + '</td><td data-rot="Resolver">' + itens.map(esc).join("<br>") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    $("conteudo").innerHTML = h + "</section>";
    $("conteudo").querySelectorAll("[data-tipo]").forEach(function (b) {
      b.addEventListener("click", function () { tipoPend = b.dataset.tipo; rota(); });
    });
  }

  /* ---------- Atualizar dados ---------- */
  function verAtualizar() {
    $("titulo").textContent = "Atualizar dados";
    acao("Voltar ao início", function () { location.hash = "#/visao"; });
    acao("Recarregar a página", function () { location.hash = "#/visao"; location.reload(); }, true);
    $("conteudo").innerHTML =
      '<section class="painel"><div class="painel-cab"><h2>Dados de ' + esc(D.coletadoEm) + '</h2></div><div class="painel-corpo passos">' +
      "<p>Esta página não consegue entrar no SIAEP sozinha. A atualização é feita no computador da secretaria que tem o projeto instalado.</p><ol>" +
      "<li>Abra o Chrome, com a extensão OpenCLI ativa.</li>" +
      "<li>Na pasta do projeto, dê dois cliques em <b>Atualizar dados.bat</b>.</li>" +
      "<li>Informe o ano letivo (Enter para o ano atual). Se for pedido, faça o login no SIAEP na janela que abrir e volte para a tela preta.</li>" +
      "<li>Aguarde sem mexer na janela do Chrome. Para cerca de 70 estudantes, pode levar mais de 20 minutos.</li>" +
      "<li>No fim, responda <b>s</b> para publicar e digite a senha desta página.</li>" +
      "<li>Depois de alguns minutos, clique em <b>Recarregar a página</b>.</li></ol>" +
      '<p class="nota">A atualização apenas lê o SIAEP: nada é alterado no sistema oficial. Ela traz as turmas de 3ª série do ano escolhido.</p></div></section>';
  }

  /* ---------- Início ---------- */
  function iniciar(dados) {
    D = dados;
    porCod = {};
    D.alunos.forEach(function (a) {
      porCod[a.cod] = a;
      var p = a.nasc.split("/");
      a.nascOrd = p.length === 3 ? p[2] + p[1] + p[0] : "";
      var cpf = "";
      if (a.ficha) a.ficha.basicos.forEach(function (x) { if (x[0] === "CPF") cpf = x[1]; });
      a.busca = norm(a.nome + " " + a.mae + " " + a.cod);
      a.numeros = a.cod + " " + digitos(cpf);
    });
    $("coletadoEm").textContent = "Dados de " + D.coletadoEm;
    // versão protegida: volta a pedir a senha após 15 minutos sem uso
    if (window.CIFRADO) {
      var ocioso, adiar = function () { clearTimeout(ocioso); ocioso = setTimeout(function () { location.hash = ""; location.reload(); }, 15 * 60 * 1000); };
      ["pointerdown", "keydown", "scroll"].forEach(function (e) { window.addEventListener(e, adiar, { passive: true }); });
      adiar();
    }
    $("tranca").hidden = true;
    $("app").hidden = false;
    window.addEventListener("hashchange", rota);
    rota();
  }

  /* ---------- Versão protegida: AES-GCM com chave derivada da senha ---------- */
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function abrir(senha, c) {
    var sub = window.crypto.subtle;
    return sub.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return sub.deriveKey({ name: "PBKDF2", salt: b64(c.salt), iterations: c.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    }).then(function (chave) {
      return sub.decrypt({ name: "AES-GCM", iv: b64(c.iv) }, chave, b64(c.dados));
    }).then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }

  if (window.CIFRADO) {
    $("tranca").hidden = false;
    $("senha").focus();
    $("verSenha").addEventListener("change", function () { $("senha").type = this.checked ? "text" : "password"; });
    $("btnSair").hidden = false;
    $("btnSair").addEventListener("click", function () { location.hash = ""; location.reload(); });
    $("trancaForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("trancaErro"), digitada = $("senha").value;
      if (!window.crypto || !window.crypto.subtle) {
        msg.textContent = "Este navegador não consegue abrir a página. Use o endereço com https:// no Chrome, Edge ou Safari atualizados.";
        return;
      }
      msg.textContent = "Abrindo…";
      // teclado de celular costuma acrescentar um espaço no fim
      var limpa = digitada.trim().normalize("NFC");
      abrir(digitada, window.CIFRADO)
        .catch(function (erro) { if (limpa === digitada) throw erro; return abrir(limpa, window.CIFRADO); })
        .then(function (d) {
          $("senha").value = ""; $("senha").type = "password"; $("verSenha").checked = false; msg.textContent = "";
          iniciar(d);
        })
        .catch(function (erro) {
          if (erro && erro.name === "OperationError") {
            msg.textContent = "Senha incorreta. Marque \u201cMostrar a senha\u201d e confira hífens, espaços e maiúsculas.";
          } else {
            msg.textContent = "Não foi possível abrir neste aparelho: " + (erro && (erro.message || erro.name));
          }
        });
    });
  } else {
    iniciar(window.DADOS);
  }
})();
