// Monta o site em um arquivo único a partir do CSV das turmas e das fichas coletadas.
//   node gerar_site.js              -> secretaria.html (sem senha)
//   node gerar_site.js --proteger   -> secretaria_protegida.html (pede uma senha no terminal)
//   node gerar_site.js --publicar   -> cifra com senha longa, grava docs/index.html e envia ao GitHub
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const AQUI = __dirname;
const RAIZ = path.join(AQUI, '..');
const ler = p => fs.readFileSync(p, 'utf8').replace(/^﻿/, '');

function lerCsv(arq) {
  const linhas = ler(arq).trim().split(/\r?\n/);
  const split = l => [...l.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m => m[1].replace(/""/g, '"'));
  const cab = split(linhas[0]);
  return linhas.slice(1).map(l => Object.fromEntries(split(l).map((v, i) => [cab[i], v])));
}

const ROTULOS = {
  txtDataNascimento: 'Data de nascimento', txtApelido: 'Nome social', txtINEP: 'INEP do aluno', txtEmail: 'E-mail',
  txtNumeroSerieChip: 'Chip educacional (nº de série)', drpNascionalidade: 'Nacionalidade',
  drpSiglaUFNascimento: 'UF de nascimento', drpMunicipioNascimento: 'Município de nascimento',
  txtContratoEnergiaUC: 'Contrato de energia (UC)', txtNisResponsavel: 'NIS do responsável', ckbTemBolsaFamilia: 'Bolsa Família',
  txtRGDigito: 'Dígito do RG', drpOrgaoEmissor: 'Órgão emissor', drpSiglaUFEmissorRG: 'UF do emissor', txtDataEmissaoRG: 'Data de emissão do RG',
  drpTipoCertidao: 'Tipo de certidão', drpModeloCertidao: 'Modelo da certidão', txtNumeroCertidaoNova: 'Número da certidão (novo modelo)',
  txtLocalizarCep: 'CEP', txtTipologradouro: 'Tipo de logradouro', drpTipoImovel: 'Tipo de imóvel', drpZonaResidencia: 'Zona de residência',
};
const chaveCampo = id => id.split('_').pop();
const par = ([id, rot, valor]) => [ROTULOS[chaveCampo(id)] || rot || chaveCampo(id).replace(/^(txt|drp|ckb)/, ''), valor === '...' ? '' : valor];

function basicos(campos) {
  const v = Object.fromEntries(campos.map(c => [chaveCampo(c[0]), c[2]]));
  const fone = (ddd, num) => (num ? (ddd ? `(${ddd}) ` : '') + num : '');
  const out = [];
  for (const c of campos) {
    const k = chaveCampo(c[0]);
    if (k === 'txtTelefoneDDD' || k === 'txtCelularDDD') continue;
    if (k === 'txtTelefoneNumero') { out.push(['Telefone', fone(v.txtTelefoneDDD, v.txtTelefoneNumero)]); continue; }
    if (k === 'txtCelularNumero') { out.push(['Celular', fone(v.txtCelularDDD, v.txtCelularNumero)]); continue; }
    out.push(par(c));
  }
  return out;
}

const registros = lerCsv(path.join(RAIZ, 'alunos_3a_serie_2017_2026.csv'));
const pastaFichas = path.join(RAIZ, 'fichas');
const alunos = new Map();
const turmas = new Map();
for (const r of registros) {
  if (!alunos.has(r.CodAluno)) alunos.set(r.CodAluno, { cod: r.CodAluno, nome: r.Aluno, nasc: r.Nascimento, mae: r.Mae, mat: [], ficha: null });
  alunos.get(r.CodAluno).mat.push({ ano: r.Ano, turma: r.Turma, codTurma: r.CodTurma, turno: r.Turno, sit: r.Situacao });
  if (!turmas.has(r.CodTurma)) turmas.set(r.CodTurma, { cod: r.CodTurma, num: r.Turma, ano: r.Ano, turno: r.Turno, etapa: r.Etapa, total: 0 });
  turmas.get(r.CodTurma).total++;
}

let comFicha = 0, ultima = null;
for (const a of alunos.values()) {
  a.mat.sort((x, y) => y.ano.localeCompare(x.ano));
  const arq = path.join(pastaFichas, a.cod + '.json');
  if (!fs.existsSync(arq)) continue;
  const f = JSON.parse(ler(arq));
  if (f.erro) continue;
  const campo = (grupo, id) => { const c = f[grupo].find(x => chaveCampo(x[0]) === id); const v = c ? String(c[2]).trim() : ''; return v === '...' || !/[A-Za-z1-9]/.test(v) ? '' : v; };
  a.ficha = {
    basicos: basicos(f.basicos), documentos: f.documentos.map(par), endereco: f.endereco.map(par), turmas: f.turmas,
    cert: { pai: campo('basicos', 'txtNomePai'), cpf: campo('basicos', 'txtCPF'), rg: campo('documentos', 'txtRG'), mun: campo('documentos', 'drpMunicipioNascimento'), uf: campo('documentos', 'drpSiglaUFNascimento') },
  };
  comFicha++;
  if (!ultima || f.coletadoEm > ultima) ultima = f.coletadoEm;
}

const dados = {
  coletadoEm: new Date(ultima || Date.now()).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' }),
  anos: [...new Set(registros.map(r => r.Ano))].sort().reverse(),
  turmas: [...turmas.values()].sort((a, b) => b.ano.localeCompare(a.ano) || a.num.localeCompare(b.num)),
  alunos: [...alunos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
};

// JSON dentro de <script>: neutraliza "<" para nao fechar a tag
const seguro = s => s.split("<").join("\\u003c");

function montar(scriptDados, destino) {
  const brasao = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(AQUI, 'fonte', 'brasao.jpg')).toString('base64');
  const html = ler(path.join(AQUI, 'fonte', 'modelo.html'))
    .replace(/__BRASAO__/g, () => brasao)
    .replace('/*__CSS__*/', () => ler(path.join(AQUI, 'fonte', 'estilo.css')))
    .replace('/*__DADOS__*/', () => scriptDados)
    .replace('/*__CERT__*/', () => 'window.BRASAO_MA="data:image/png;base64,' + fs.readFileSync(path.join(AQUI, 'fonte', 'brasao_ma.png')).toString('base64') + '";\n' + ler(path.join(AQUI, 'fonte', 'certificado.js')))
    .replace('/*__APP__*/', () => ler(path.join(AQUI, 'fonte', 'app.js')));
  fs.mkdirSync(path.dirname(path.join(AQUI, destino)), { recursive: true });
  fs.writeFileSync(path.join(AQUI, destino), html);
  console.log(`Gerado ${destino}: ${dados.alunos.length} estudantes, ${comFicha} com ficha completa.`);
}

function perguntarOculto(texto) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error('Rode este comando em um terminal, para digitar a senha.'));
    process.stdout.write(texto);
    let s = '';
    process.stdin.setRawMode(true); process.stdin.setEncoding('utf8'); process.stdin.resume();
    const tecla = ch => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          if (!s) continue;                 // ignora Enter antes de digitar qualquer coisa
          process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', tecla); process.stdout.write('\n');
          return resolve(s);
        }
        if (c === '\u0003') { process.stdin.setRawMode(false); process.stdout.write('\nCancelado.\n'); process.exit(1); }
        if (c === '\u0008' || c === '\u007f') { if (s) { s = s.slice(0, -1); process.stdout.write('\b \b'); } continue; }
        if (c >= ' ') { s += c; process.stdout.write('*'); }
      }
    };
    process.stdin.on('data', tecla);
  });
}

// pede a senha duas vezes e repete até valer, sem encerrar o programa
async function criarSenha(minimo, publicar) {
  for (;;) {
    const s1 = await perguntarOculto('Crie a senha da secretaria (mínimo ' + minimo + ' caracteres): ');
    if (s1.length < minimo || (publicar && new Set(s1.toLowerCase()).size < 10)) {
      console.log('Senha fraca (' + s1.length + ' caracteres digitados). Use pelo menos ' + minimo + ', bem variados. Tente de novo, ou Ctrl+C para sair.');
      continue;
    }
    if (s1 !== await perguntarOculto('Digite a senha novamente: ')) { console.log('As senhas não conferem. Tente de novo.'); continue; }
    return s1;
  }
}

// true/false: a senha abre a página publicada; null: ainda não há página cifrada
function senhaAtual(senha) {
  const arq = path.join(RAIZ, 'docs', 'index.html');
  const bloco = fs.existsSync(arq) && ler(arq).match(/window\.CIFRADO=(\{[^}]*\});/);
  if (!bloco) return null;
  const c = JSON.parse(bloco[1]), buf = Buffer.from(c.dados, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', crypto.pbkdf2Sync(senha, Buffer.from(c.salt, 'base64'), c.iter, 32, 'sha256'), Buffer.from(c.iv, 'base64'));
  d.setAuthTag(buf.subarray(-16));
  try { d.update(buf.subarray(0, -16)); d.final(); return true; } catch { return false; }
}

// só envia se o arquivo não tiver nenhum nome, CPF ou nome de mãe legível
function enviar() {
  const { execFileSync } = require('child_process');
  const saida = ler(path.join(RAIZ, 'docs', 'index.html'));
  const vazou = !saida.includes('window.CIFRADO={') || saida.includes('window.DADOS=') ||
    dados.alunos.some(a => saida.includes(a.nome) || saida.includes(a.mae));
  if (vazou) throw new Error('PUBLICAÇÃO CANCELADA: o arquivo gerado contém dados legíveis.');
  const git = (...args) => execFileSync('git', ['-C', RAIZ, ...args], { stdio: 'inherit' });
  git('add', 'docs/index.html');
  git('-c', 'user.name=Secretaria CETRG', '-c', 'user.email=secretaria@localhost', 'commit', '-m', 'Atualiza pagina protegida');
  git('push');
  console.log('Enviado. Em alguns minutos: https://brunojesuso88.github.io/secretaria-cetrg/');
}

(async () => {
  // troca só o código da página publicada; o bloco cifrado (e a senha) continuam os mesmos
  if (process.argv.includes('--atualizar-pagina')) {
    const bloco = ler(path.join(RAIZ, 'docs', 'index.html')).match(/window\.CIFRADO=\{[^}]*\};/);
    if (!bloco) throw new Error('Não há página cifrada publicada para atualizar.');
    montar(bloco[0], '../docs/index.html');
    return enviar();
  }
  const publicar = process.argv.includes('--publicar');
  if (!publicar && !process.argv.includes('--proteger')) return montar('window.DADOS=' + seguro(JSON.stringify(dados)) + ';', 'secretaria.html');
  const minimo = publicar ? 20 : 10;
  if (publicar) console.log('A página ficará na internet: a senha é a única proteção.\nUse 4 ou mais palavras sem relação entre si, nada que se refira à escola ou a você.');
  let s1;
  for (;;) {
    s1 = await criarSenha(minimo, publicar);
    if (!publicar || senhaAtual(s1) !== false) break;
    console.log('ATENÇÃO: esta senha é DIFERENTE da usada na página publicada.');
    if ((await perguntarOculto('Digite TROCAR para mudar a senha, ou qualquer outra coisa para tentar de novo: ')) === 'TROCAR') break;
  }
  const iter = 600000, salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const cifra = crypto.createCipheriv('aes-256-gcm', crypto.pbkdf2Sync(s1, salt, iter, 32, 'sha256'), iv);
  const corpo = Buffer.concat([cifra.update(JSON.stringify(dados), 'utf8'), cifra.final(), cifra.getAuthTag()]);
  montar('window.CIFRADO=' + JSON.stringify({ iter, salt: salt.toString('base64'), iv: iv.toString('base64'), dados: corpo.toString('base64') }) + ';', publicar ? '../docs/index.html' : 'secretaria_protegida.html');
  if (publicar) enviar();
  console.log('Guarde a senha: sem ela não é possível abrir o arquivo.');
})().catch(e => { console.error(e.message); process.exit(1); });
