// Tidewater — make.fun entry builder (Node 22, standard library only).
// Copies game/ and screenshots/ into /output (or MAKEFUN_OUTPUT_DIR), verifies offline integrity
// and screenshot geometry/byte caps, and writes canonical /output/dossier.json via buildDossier.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  htmlFacts,
  isRelativeRef,
  readGameTree,
  resolveGamePath,
  sourceImports,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const DOSSIER_GATE_MAX_BYTES = 1_572_864;

const CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1000,
};

interface ImageMeta {
  name: string;
  format: 'jpeg' | 'png';
  width: number;
  height: number;
  bytes: number;
}

/** Parse PNG or JPEG dimensions from raw image bytes without external dependencies. */
function inspectImage(name: string, bytes: Uint8Array): ImageMeta {
  const isPng =
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  if (isPng) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { name, format: 'png', width: view.getUint32(16), height: view.getUint32(20), bytes: bytes.length };
  }
  const isJpeg = bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) throw new Error(`screenshots/${name}: unsupported format (must be PNG or JPEG)`);
  let pos = 2;
  while (pos + 9 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      pos += 1;
      continue;
    }
    while (pos < bytes.length && bytes[pos] === 0xff) pos += 1;
    const marker = bytes[pos++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (pos + 2 > bytes.length) break;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && pos + 7 < bytes.length) {
      const height = (bytes[pos + 3] << 8) | bytes[pos + 4];
      const width = (bytes[pos + 5] << 8) | bytes[pos + 6];
      return { name, format: 'jpeg', width, height, bytes: bytes.length };
    }
    pos += Math.max(2, segLen);
  }
  throw new Error(`screenshots/${name}: JPEG SOF header not found`);
}

/** Verify game/ is strictly offline and every local script import resolves inside game/. */
function verifyOfflineGame(gameDir: string): { sourceFiles: number; totalBytes: number } {
  const tree = readGameTree(gameDir, {
    game_max_files: CAPS.game_max_files,
    game_max_bytes: CAPS.game_max_bytes,
    game_path_max_bytes: CAPS.game_path_max_bytes,
  });
  const fileSet = new Set(tree.files.map((f) => f.path));
  const indexHtml = readFileSync(join(gameDir, 'index.html'), 'utf8');
  const facts = htmlFacts(indexHtml);
  for (const script of facts.scripts) {
    if (!script.src) continue;
    if (!isRelativeRef(script.src)) throw new Error(`game/index.html: non-relative script ref ${script.src}`);
    const resolved = resolveGamePath(script.src, 'index.html');
    if (!resolved || !fileSet.has(resolved)) throw new Error(`game/index.html: missing script ${script.src}`);
  }
  for (const file of tree.files) {
    if (file.cls !== 'source' || !file.path.endsWith('.js')) continue;
    const text = readFileSync(join(gameDir, file.path), 'utf8');
    for (const spec of sourceImports(text)) {
      const resolved = resolveGamePath(spec, file.path);
      if (!resolved || !fileSet.has(resolved)) {
        throw new Error(`game/${file.path}: unresolved import "${spec}"`);
      }
    }
  }
  const sourceFiles = tree.files.filter((f) => f.cls === 'source').length;
  return { sourceFiles, totalBytes: tree.totalBytes };
}

/** Verify screenshot count, dimensions (<=1280 long side, >=480 short side), and byte limits. */
function verifyScreenshots(shotsDir: string): ImageMeta[] {
  if (!existsSync(shotsDir)) throw new Error('screenshots/ directory is missing');
  const names = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.') && statSync(join(shotsDir, name)).isFile())
    .sort();
  if (names.length < 3 || names.length > 4) {
    throw new Error(`screenshots/: expected 3 or 4 images, found ${names.length}`);
  }
  const results: ImageMeta[] = [];
  for (const name of names) {
    const raw = readFileSync(join(shotsDir, name));
    if (raw.length > (CAPS.screenshots?.max_bytes ?? 262_144)) {
      throw new Error(`screenshots/${name}: ${raw.length} bytes exceeds 262144 byte limit`);
    }
    const meta = inspectImage(name, raw);
    const longSide = Math.max(meta.width, meta.height);
    const shortSide = Math.min(meta.width, meta.height);
    if (longSide > 1280 || shortSide < 480) {
      throw new Error(`screenshots/${name}: ${meta.width}x${meta.height} violates 480..1280 bounds`);
    }
    results.push(meta);
  }
  return results;
}

function main(): void {
  const outGame = join(OUT_DIR, 'game');
  const outShots = join(OUT_DIR, 'screenshots');
  mkdirSync(OUT_DIR, { recursive: true });
  rmSync(outGame, { recursive: true, force: true });
  rmSync(outShots, { recursive: true, force: true });
  cpSync(join(HERE, 'game'), outGame, { recursive: true });
  mkdirSync(outShots, { recursive: true });
  if (existsSync(join(HERE, 'screenshots'))) {
    cpSync(join(HERE, 'screenshots'), outShots, { recursive: true });
  }

  const gameStats = verifyOfflineGame(outGame);
  const shotMeta = verifyScreenshots(outShots);

  let dossierBytes: Uint8Array;
  try {
    dossierBytes = buildDossier(OUT_DIR, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refusal (${err.limit ?? 'rule'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  if (dossierBytes.length > DOSSIER_GATE_MAX_BYTES) {
    console.error(`dossier.json is ${dossierBytes.length} bytes (gate limit ${DOSSIER_GATE_MAX_BYTES})`);
    process.exitCode = 1;
    return;
  }

  const dossierPath = join(OUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);
  const parsed = JSON.parse(new TextDecoder().decode(dossierBytes)) as { text: string; images: unknown[] };
  console.log(
    JSON.stringify({
      ok: true,
      out: OUT_DIR,
      sourceFiles: gameStats.sourceFiles,
      gameBytes: gameStats.totalBytes,
      dossierTextBytes: Buffer.byteLength(parsed.text, 'utf8'),
      dossierTotalBytes: dossierBytes.length,
      screenshots: shotMeta,
    }),
  );
}

main();
