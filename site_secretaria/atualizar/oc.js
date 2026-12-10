// Helper: chama o OpenCLI direto pelo Node (sem cmd.exe), evitando problemas de aspas.
const { execFileSync } = require('child_process');
const MAIN = require('path').join(process.env.LOCALAPPDATA, 'OpenCLIApp/node_modules/@jackwener/opencli/dist/src/main.js');

function oc(...args) {
  try {
    return execFileSync(process.execPath, [MAIN, 'browser', 'seduc', ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000, maxBuffer: 32 * 1024 * 1024,
    }).split('\n  Update available')[0].split('\n  Extension update')[0].trim();
  } catch (e) {
    return 'ERRO: ' + String(e.stdout || e.stderr || e.message).slice(0, 600);
  }
}
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// avalia uma funcao no navegador (somente leitura) e devolve JSON
function ev(fn, arg) {
  const out = oc('eval', `JSON.stringify((${fn.toString()})(${JSON.stringify(arg === undefined ? null : arg)}))`);
  try { return JSON.parse(out); } catch { return { __erro: out }; }
}
// Aciona um LINK pelo teclado (funciona mesmo com a janela do Chrome oculta).
// So aperta Enter se o elemento focado for exatamente o link pedido, e nunca em Salvar/Novo/Cadastrar.
function clickCss(css) {
  const out = oc('find', '--css', css);
  let j; try { j = JSON.parse(out); } catch { return false; }
  if (!j.entries || !j.entries.length) return false;
  if (oc('focus', String(j.entries[0].ref)).startsWith('ERRO')) return false;
  const seguro = ev(c => {
    const e = document.activeElement;
    return !!e && e.tagName === 'A' && e === document.querySelector(c) && !/salvar|novo|cadastrar|excluir|atualizar|matricul/i.test(e.id + ' ' + (/grd|lbt/.test(e.id + e.href) ? '' : e.innerText));
  }, css);
  if (seguro !== true) return false;
  return !oc('keys', 'Enter').startsWith('ERRO');
}
function waitFor(fn, arg, timeout = 20000, step = 600) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const r = ev(fn, arg);
    if (r && !r.__erro && r !== false) return r;
    sleep(step);
  }
  return null;
}
module.exports = { oc, ev, clickCss, waitFor, sleep };
