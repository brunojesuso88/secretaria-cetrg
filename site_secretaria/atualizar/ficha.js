// Leitura somente da ficha do aluno no SIAEP. Nunca clica em Salvar/Novo/Cadastrar.
const { oc, ev, clickCss, waitFor, sleep } = require('./oc');
const CP = '#ctl00_ctl00_ContentPlaceHolder1_';

const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();

function checarSessao() {
  const u = ev(() => location.href);
  if (typeof u === 'string' && !/\/diario\//i.test(u)) { console.log('SESSAO ENCERRADA em ' + u); process.exit(2); }
}

// janela oculta/minimizada nao processa teclado: recria a janela da automacao em primeiro plano
function garantirJanela() {
  if (ev(() => document.visibilityState) === 'visible') return;
  console.log('janela oculta: reabrindo');
  oc('close'); sleep(1500);
  oc('open', 'https://sistemas.educacao.ma.gov.br/diario/frmPrincipal.aspx', '--window', 'foreground'); sleep(3000);
}

function abrirBusca() {
  garantirJanela();
  const visivel = ev(() => { const l = document.querySelector("a[id$='ctrMenu1_lnkAluno']"); return !!(l && l.offsetParent !== null); });
  if (visivel === false) {
    if (!ev(() => !!document.querySelector("a[id$='ctrMenu1_lnkAluno']"))) { oc('open', 'https://sistemas.educacao.ma.gov.br/diario/frmPrincipal.aspx'); sleep(2500); }
    if (!ev(() => { const l = document.querySelector("a[id$='ctrMenu1_lnkAluno']"); return !!(l && l.offsetParent !== null); })) {
      clickCss("li[id$='liHeaderAreaAdministrativa'] > a"); sleep(1000);
    }
  }
  // marca a pagina atual para detectar quando a nova carregar
  if (!clickCss("a[id$='ctrMenu1_lnkAluno']")) return false;
  return !!waitFor(() => {
    const c = document.getElementById('ctl00_ctl00_ContentPlaceHolder1_txtCodigo');
    return document.readyState === 'complete' && !!c && location.pathname.endsWith('/frmAluno.aspx') && !document.getElementById('ctl00_ctl00_ContentPlaceHolder1_grdAluno');
  });
}

const extrairCampos = () => {
  const root = document.getElementById('ctl00_ctl00_upMaster');
  const limpa = s => String(s || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  return [...root.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=file]), select, textarea')]
    .filter(e => e.offsetParent && !/rblExtencao|txtLocalizar$/.test(e.id))
    .map(e => {
      const g = e.closest('.form-group') || e.parentElement;
      let rot = limpa((g.querySelector('label') || {}).textContent);
      if (!rot) { const n = [...g.childNodes].find(x => limpa(x.textContent)); rot = n && !n.querySelector?.('option') ? limpa(n.textContent) : ''; }
      if (!rot && e.type === 'checkbox') rot = limpa(e.parentElement.parentElement.innerText);
      let v = e.value;
      if (e.tagName === 'SELECT') v = e.selectedIndex >= 0 ? e.options[e.selectedIndex].text : '';
      if (e.type === 'checkbox' || e.type === 'radio') v = e.checked ? 'Sim' : 'Não';
      v = limpa(v);
      if (/^[._()\/\- ]*$/.test(v)) v = '';
      return [e.id.replace(/ctl00_ctl00_ContentPlaceHolder1_|ContentPlaceHolder1_/g, ''), rot.slice(0, 60), v];
    });
};

function irParaAba(aba, pagina, elemento) {
  if (!clickCss(CP + aba)) return false;
  const ok = waitFor(([pg, el]) => document.readyState === 'complete' && location.pathname.endsWith('/' + pg) && (!el || !!document.getElementById('ctl00_ctl00_ContentPlaceHolder1_' + el) || !!document.querySelector('[id$="' + el + '"]')), [pagina, elemento]);
  return !!ok;
}
const temNome = nome => ev(n => {
  const t = document.getElementById('ctl00_ctl00_upMaster').innerText + ' ' + ((document.querySelector('[id$="_txtNome"]') || {}).value || '');
  const f = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toUpperCase();
  return f(t).includes(f(n));
}, nome) === true;

function coletar(cod, nomeEsperado) {
  if (!abrirBusca()) throw new Error('nao abriu a busca');
  const f = oc('fill', CP + 'txtCodigo', cod);
  if (!/"verified": true/.test(f)) throw new Error('codigo nao preenchido');
  const achou = () => {
    const t = document.getElementById('ctl00_ctl00_ContentPlaceHolder1_grdAluno');
    return t ? [...t.rows].slice(1).map(r => [...r.cells].map(c => c.innerText.trim())) : false;
  };
  let linhas = null;
  for (let k = 0; k < 3 && !linhas; k++) {
    if (!clickCss(CP + 'btnLocalizar')) throw new Error('sem botao localizar');
    linhas = waitFor(achou, null, k === 0 ? 5000 : 12000);
  }
  if (!linhas) throw new Error('aluno nao encontrado na busca');
  const idx = linhas.findIndex(l => l[0] === cod);
  if (idx < 0) return { cod, erro: 'codigo nao aparece no resultado', nomeEsperado };
  const nomeSistema = linhas[idx][1];
  const nomeConfere = normal(nomeSistema) === normal(nomeEsperado);

  if (!clickCss(CP + `grdAluno tr:nth-child(${idx + 2}) td:first-child a`)) throw new Error('nao clicou no aluno');
  if (!waitFor(() => document.readyState === 'complete' && !!document.querySelector('[id$="_txtNome"]') && !!document.querySelector('[id$="_lbtDocumentos"]'))) throw new Error('ficha nao abriu');
  const basicos = ev(extrairCampos);
  const nomeFicha = (basicos.find(c => /txtNome$/.test(c[0])) || [])[2] || '';
  if (normal(nomeFicha) !== normal(nomeSistema)) throw new Error('ficha aberta nao e do aluno pesquisado');

  if (!irParaAba('lbtDocumentos', 'frmAlunoDocumento.aspx', 'txtRG')) throw new Error('aba documentos');
  if (!temNome(nomeSistema)) throw new Error('documentos de outro aluno');
  const documentos = ev(extrairCampos);

  if (!irParaAba('lbtEndereco', 'frmAlunoEndereco.aspx', 'txtLogradouro')) throw new Error('aba endereco');
  if (!temNome(nomeSistema)) throw new Error('endereco de outro aluno');
  const endereco = ev(extrairCampos);

  if (!irParaAba('lbtTurmas', 'frmAlunoTurmas.aspx', null)) throw new Error('aba turmas');
  sleep(800);
  if (!temNome(nomeSistema)) throw new Error('turmas de outro aluno');
  const turmas = ev(() => {
    const t = document.querySelector('[id$="_grdTurma"]');
    if (!t) return { cab: [], linhas: [], paginado: false };
    const paginado = !!t.querySelector('a[href*="Page$"]');
    return {
      cab: [...t.rows[0].cells].map(c => c.innerText.trim()),
      linhas: [...t.rows].slice(1).filter(r => !r.querySelector('table')).map(r => [...r.cells].map(c => c.innerText.trim().replace(/\s+/g, ' '))),
      paginado,
    };
  });
  for (const x of [basicos, documentos, endereco, turmas]) if (x.__erro) throw new Error('leitura falhou');
  return { cod, nome: nomeSistema, nomeConfere, nomeEsperado, basicos, documentos, endereco, turmas, coletadoEm: new Date().toISOString() };
}

module.exports = { coletar, garantirJanela };
