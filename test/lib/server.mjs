// Avvia `astro preview` su una porta libera con le variabili indicate
// e restituisce l'indirizzo e una funzione per fermarlo.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const ASTRO = fileURLToPath(new URL('../../node_modules/astro/bin/astro.mjs', import.meta.url));

function portaLibera() {
  return new Promise((ok) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

export async function avviaAnteprima(env = {}) {
  const porta = await portaLibera();
  // --ignore-lock: resta in primo piano e non entra nel registro dei server in background.
  const proc = spawn(process.execPath, [ASTRO, 'preview', '--host', '127.0.0.1', '--port', String(porta), '--ignore-lock'], {
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  proc.stdout.on('data', (d) => (log += d));
  proc.stderr.on('data', (d) => (log += d));
  const base = `http://127.0.0.1:${porta}`;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base + '/');
      if (r.ok) return { base, ferma: () => proc.kill() };
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  proc.kill();
  throw new Error(`Anteprima non avviata:\n${log}`);
}

export function eseguiBuild(env = {}) {
  return new Promise((ok, ko) => {
    const p = spawn(process.execPath, [ASTRO, 'build'], {
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    p.stdout.on('data', (d) => (log += d));
    p.stderr.on('data', (d) => (log += d));
    p.on('close', (code) => (code === 0 ? ok(log) : ko(Object.assign(new Error(`build fallita (${code})`), { log }))));
  });
}

/** Raccolta minima di esiti: non si ferma al primo errore. */
export function registro(titolo) {
  const esiti = [];
  return {
    async prova(nome, fn) {
      try {
        const dettaglio = await fn();
        esiti.push({ nome, ok: true, dettaglio });
        console.log(`  ✓ ${nome}${dettaglio ? `  (${dettaglio})` : ''}`);
      } catch (e) {
        esiti.push({ nome, ok: false, dettaglio: e.message });
        console.log(`  ✗ ${nome}\n      ${String(e.message).split('\n').join('\n      ')}`);
      }
    },
    sezione(nome) {
      console.log(`\n${nome}`);
    },
    fine() {
      const ko = esiti.filter((e) => !e.ok);
      console.log(`\n${titolo}: ${esiti.length - ko.length} superati, ${ko.length} falliti.`);
      return { esiti, ko };
    },
  };
}

export function verifica(condizione, messaggio) {
  if (!condizione) throw new Error(messaggio);
}
