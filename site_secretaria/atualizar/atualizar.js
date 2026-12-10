// Atualiza os dados de um ano letivo (turmas da 3ª série e fichas) direto do SIAEP. Somente leitura.
// uso: node atualizar.js [ano] [--so-conferir]
// Só grava nos arquivos depois que TUDO foi lido; se algo falhar, os dados atuais ficam como estão.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { execFileSync } = require('child_process');
const { oc, ev, clickCss, waitFor, sleep } = require('./oc');
const { coletar, garantirJanela } = require('./ficha');

const RAIZ = path.join(__dirname, '..', '..');
const CSV = path.join(RAIZ, 'alunos_3a_serie_2017_2026.csv');
const FICHAS = path.join(RAIZ, 'fichas');
const SIAEP = 'https://sistemas.educacao.ma.gov.br/';
const INEP = '[21256616]';
let ANO = process.argv.slice(2).find(a => /^\d{4}$/.test(a)) ;
const SO_CONFERIR = process.argv.includes('--so-conferir');
const CP = '#ctl00_ctl00_ContentPlaceHolder1_';

const perguntar = t => new Promise(r => { const i = readline.createInterface({ input: process.stdin, output: process.stdout }); i.question(t, x => { i.close(); r(x); }); });
const url = () => String(ev(() => location.href));

async function entrar() {
  oc('open', SIAEP + 'diario/frmSelecaoEscola.aspx', '--window', 'foreground'); sleep(3000);
  while (!/\/diario\//i.test(url())) {
    await perguntar('\nFaça o login no SIAEP na janela do Chrome que abriu e depois aperte Enter aqui. ');
    oc('open', SIAEP + 'diario/frmSelecaoEscola.aspx'); sleep(3000);
  }
}

function escolherEscola() {
  if (!url().includes('frmSelecaoEscola')) { oc('open', SIAEP + 'diario/frmSelecaoEscola.aspx'); sleep(2500); }
  oc('select', '#ctl00_ContentPlaceHolder1_drpPeriodo', ANO); sleep(3000);
  const nome = ev(i => [...document.querySelector('#ctl00_ContentPlaceHolder1_drpLotacaoServidor').options].map(o => o.text).find(t => t.includes(i)) || '', INEP);
  if (!nome || nome.__erro) throw new Error('escola não encontrada no ano ' + ANO);
  oc('select', '#ctl00_ContentPlaceHolder1_drpLotacaoServidor', nome); sleep(4000);
}

const lerGrade = id => ev(i => {
  const t = document.querySelector('[id$="' + i + '"]');
  if (!t) return false;
  if (t.querySelector('a[href*="Page$"]')) return { paginado: true };
  return [...t.rows].slice(1).map(r => [...r.cells].map(c => c.innerText.trim().replace(/\s+/g, ' ')));
}, id);

function abrirTurmas() {
  garantirJanela();
  oc('open', SIAEP + 'diario/frmPrincipal.aspx'); sleep(2500);
  const menu = "a[id$='ctrMenu1_lnkTurmaAdministrativa']";
  if (!ev(m => { const l = document.querySelector(m); return !!(l && l.offsetParent); }, menu)) { clickCss("li[id$='liHeaderAreaAdministrativa'] > a"); sleep(1000); }
  if (!clickCss(menu) || !waitFor(() => location.pathname.endsWith('/frmTurma.aspx') && !!document.querySelector('[id$="_ckbTurmaRegular"]'))) throw new Error('não abriu a tela de turmas');
  sleep(3000);
  if (ev(() => document.querySelector('[id$="_ckbTurmaRegular"]').checked) !== true) { oc('check', CP + 'ckbTurmaRegular'); sleep(4500); }
  if (!clickCss(CP + 'btnLocalizar')) throw new Error('botão Localizar não encontrado');
  if (!waitFor(() => !!document.querySelector('[id$="_grdTurma"]'))) throw new Error('lista de turmas vazia');
  const g = lerGrade('_grdTurma');
  if (!Array.isArray(g)) throw new Error('lista de turmas em várias páginas: não tratado');
  return g;
}

function alunosDaTurma(codTurma) {
  const todas = abrirTurmas();
  const i = todas.findIndex(l => l[0] === codTurma);
  if (i < 0 || !clickCss(CP + `grdTurma tr:nth-child(${i + 2}) td:first-child a`)) throw new Error('turma não abriu');
  if (!waitFor(() => !!document.querySelector('[id$="_lbtAlunos"]'))) throw new Error('turma sem aba Alunos');
  sleep(800);
  if (!clickCss(CP + 'lbtAlunos') || !waitFor(() => !!document.querySelector('[id$="_grdAluno"]'))) throw new Error('lista de alunos não abriu');
  const g = lerGrade('_grdAluno');
  if (!Array.isArray(g) || !g.length) throw new Error('lista de alunos vazia ou paginada');
  return g;
}

function tentar(rotulo, fn) {
  for (let t = 1; ; t++) {
    try { return fn(); } catch (e) {
      console.log(`  ${rotulo}: tentativa ${t} falhou (${e.message})`);
      if (t >= 3) throw new Error(rotulo + ': ' + e.message);
      sleep(2000);
    }
  }
}

const aspas = v => '"' + String(v).replace(/"/g, '""') + '"';

(async () => {
  if (!ANO) {
    // o resultado final de um ano costuma ser lançado já no ano seguinte
    const atual = String(new Date().getFullYear());
    ANO = (await perguntar(`Qual ano letivo atualizar? (Enter = ${atual}) `)).trim() || atual;
    if (!/^\d{4}$/.test(ANO)) throw new Error('ano inválido');
  }
  console.log(`Atualização dos dados de ${ANO}. Deixe a janela do Chrome visível e não mexa nela.`);
  const linhas = fs.readFileSync(CSV, 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
  await entrar();
  escolherEscola();

  const turmas = tentar('turmas', abrirTurmas).filter(l => /3ª S[EÉ]RIE/.test(l[3]));
  if (!turmas.length) throw new Error('nenhuma turma de 3ª série em ' + ANO);
  console.log(`${turmas.length} turma(s) de 3ª série.`);

  const novas = [];
  for (const t of turmas) {
    // colunas da grade: Cod, Periodo, Tipo Turma, Nome, Turno, Número, Vagas, Situação
    const [codTurma, , , nomeEtapa, turno, num] = t;
    const etapa = nomeEtapa.replace(/^.*?ENSINO MEDIO - /, '').replace('SERIE', 'SÉRIE');
    const alunos = tentar('turma ' + num, () => alunosDaTurma(codTurma));
    console.log(`  ${num}: ${alunos.length} alunos`);
    for (const a of alunos) {
      // colunas: Cód. Aluno, Ord., Aluno, Nascimento, Mãe, (2 sem título), Situação como "(MTR)"
      const [cod, ord, nome, nasc, mae] = a;
      const sit = ((a[7] || '').match(/^\(?([A-Z]{3})\)?/) || [])[1];
      if (!/^\d+$/.test(cod) || !/^\d{2}\/\d{2}\/\d{4}$/.test(nasc) || !sit) throw new Error('colunas inesperadas na lista de alunos: nada foi alterado');
      novas.push([ANO, num, codTurma, turno, etapa, ord, cod, nome, nasc, mae, sit]);
    }
  }
  const antes = linhas.slice(1).filter(l => l.startsWith(aspas(ANO) + ',')).length;
  console.log(`Total: ${novas.length} matrículas (antes: ${antes}).`);
  if (SO_CONFERIR) {
    const chave = l => l.join('|');
    const atual = new Set(linhas.slice(1).filter(l => l.startsWith(aspas(ANO) + ',')));
    console.log(`Iguais aos dados atuais: ${novas.filter(n => atual.has(n.map(aspas).join(','))).length} de ${novas.length}.`);
    if (!process.argv.includes('--ficha')) { oc('close'); return console.log('Só conferência: nada foi gravado.'); }
    const f = coletar(novas[0][6], novas[0][7]);
    oc('close');
    return console.log(`Ficha de teste: ${f.erro || 'lida (' + f.basicos.length + ' campos, ' + f.turmas.linhas.length + ' turmas)'}. Nada foi gravado.`);
  }
  if (novas.length < antes * 0.7) throw new Error('muito menos alunos que antes: nada foi alterado');

  const cods = [...new Map(novas.map(n => [n[6], n[7]]))];
  const fichas = [];
  for (const [cod, nome] of cods) {
    const f = tentar('ficha ' + cod, () => {
      try { const r = coletar(cod, nome); if (r.erro) throw new Error(r.erro); return r; }
      catch (e) { oc('open', SIAEP + 'diario/frmPrincipal.aspx'); sleep(2500); throw e; }
    });
    fichas.push(f);
    console.log(`  ficha ${fichas.length}/${cods.length}`);
  }
  oc('close');

  // tudo lido: agora grava, guardando uma cópia do CSV anterior
  fs.copyFileSync(CSV, CSV + '.anterior');
  const outras = linhas.slice(1).filter(l => !l.startsWith(aspas(ANO) + ','));
  fs.writeFileSync(CSV, '﻿' + [linhas[0], ...novas.map(n => n.map(aspas).join(',')), ...outras].join('\r\n') + '\r\n');
  for (const f of fichas) fs.writeFileSync(path.join(FICHAS, f.cod + '.json'), JSON.stringify(f));

  const site = path.join(RAIZ, 'site_secretaria', 'gerar_site.js');
  execFileSync(process.execPath, [site], { stdio: 'inherit' });
  const r = await perguntar('\nPublicar na internet agora? Será pedida a senha da página (s/n) ');
  if (/^s/i.test(r.trim())) execFileSync(process.execPath, [site, '--publicar'], { stdio: 'inherit' });
  else console.log('Dados atualizados só neste computador.');
})().catch(e => { console.error('\nERRO: ' + e.message + '\nOs dados anteriores continuam valendo.'); process.exit(1); });
