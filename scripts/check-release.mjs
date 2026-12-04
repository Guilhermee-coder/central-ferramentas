
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BILLING_RUNTIME } from '../src/features/billing/config/billingRuntime.js';
import { AFFILIATES_CONFIG } from '../src/features/affiliates/config.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');

let failures = 0;

function check(ok, description) {
  console.log(`${ok ? 'OK' : 'FALHA'} — ${description}`);

  if (!ok) failures++;
}

async function exists(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function walk(dir) {
  const result = [];

  for (const entry of await readdir(dir, {
    withFileTypes: true
  })) {
    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      result.push(...await walk(path));
    } else if (entry.isFile()) {
      result.push(path);
    } else {
      check(
        false,
        'Arquivo especial encontrado na pasta dist'
      );
    }
  }

  return result;
}

function hasPrivilegedCredential(text) {
  if (
    /\b(?:sb_secret_[A-Za-z0-9_-]{12,}|(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{12,})\b/.test(text)
  ) {
    return true;
  }

  for (const match of text.matchAll(
    /\beyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g
  )) {
    try {
      const payload = JSON.parse(
        Buffer.from(match[1], 'base64url').toString()
      );

      if (payload.role === 'service_role') {
        return true;
      }
    } catch {
      // Ignora tokens que não possuem um payload JSON válido.
    }
  }

  return false;
}

check(
  !BILLING_RUNTIME.checkoutEnabled &&
  !BILLING_RUNTIME.liveEnabled &&
  BILLING_RUNTIME.mode === 'disabled',
  'Cobranças desativadas no código-fonte'
);

check(
  !AFFILIATES_CONFIG.publicSharingEnabled,
  'Divulgação pública de parceiros ainda desativada'
);

check(
  await exists(join(dist, 'index.html')),
  'Build contém index.html'
);

check(
  await exists(join(dist, '_headers')),
  'Build contém cabeçalhos de segurança'
);

if (await exists(join(dist, 'index.html'))) {
  const files = await walk(dist);

  const sensitive = files.filter(file =>
    /(?:^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.dev\.vars(?:\.|$))|\.(?:pem|p12|key|map)$/i.test(
      relative(dist, file).replaceAll('\\', '/')
    )
  );

  check(
    sensitive.length === 0,
    'Nenhum arquivo de configuração sensível ou source map detectado no build'
  );

  let found = false;

  for (const file of files.filter(path =>
    /\.(?:js|mjs|html|json|css|txt)$/i.test(path)
  )) {
    const content = await readFile(file, 'utf8');

    if (hasPrivilegedCredential(content)) {
      found = true;
    }
  }

  check(
    !found,
    'Nenhum padrão de chave privilegiada Supabase/Stripe detectado no build'
  );

  const html = await readFile(
    join(dist, 'index.html'),
    'utf8'
  );

  const assets = [
    ...html.matchAll(
      /(?:src|href)="(\/assets\/[^"?#]+)"/g
    )
  ].map(match => match[1]);

  check(
    assets.length > 0 &&
    (
      await Promise.all(
        assets.map(path =>
          exists(join(dist, path.slice(1)))
        )
      )
    ).every(Boolean),
    'Arquivos JS/CSS referenciados no HTML existem'
  );
}

console.log(
  '\nEsta verificação local não substitui a auditoria do servidor, dos pagamentos ou dos dados reais.'
);

process.exitCode = failures ? 1 : 0;
