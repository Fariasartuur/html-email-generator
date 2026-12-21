#!/usr/bin/env node
/**
 * CLI do HTML Email Generator — usa exatamente o mesmo código do app
 * (src/services), então o HTML gerado aqui é idêntico ao do navegador.
 *
 *   npm run cli -- generate <projeto.json> [-o email.html]
 *   npm run cli -- layout <urls.txt|-> [--client <perfil>] [--name <nome>] [--campaign <utm_campaign>]
 *                         [--link utm-global|none] [-o projeto.json]
 *   npm run cli -- fill <projeto.json> <urls.txt|-> [-o projeto.json]
 *   npm run cli -- check-profile <perfil>
 *
 * <perfil> pode ser a pasta do cliente (com client.json), um .zip dela ou um .json.
 * Mensagens e avisos vão para o stderr; o resultado vai para o arquivo (-o) ou stdout.
 */
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join, relative, basename } from "node:path";

import { generateHtml } from "../src/services/htmlGenerator.js";
import { normalizeProject, makeDefaultProject } from "../src/services/project.js";
import {
  parseUrlList,
  proposeLayout,
  layoutToBlocks,
  listEmptyImageSlots,
  matchUrlsToSlots,
} from "../src/services/autoLayout.js";
import {
  importProfile,
  profileFromFiles,
  profileSnapshot,
  settingsFromProfile,
} from "../src/services/clientProfile.js";
import { getImageSize } from "./imageSize.mjs";

const USAGE = `Uso:
  npm run cli -- generate <projeto.json> [-o email.html]
  npm run cli -- layout <urls.txt|-> [--client <perfil>] [--name <nome>] [--campaign <utm_campaign>] [--link utm-global|none] [-o projeto.json]
  npm run cli -- fill <projeto.json> <urls.txt|-> [-o projeto.json]
  npm run cli -- check-profile <perfil>

<perfil>: pasta do cliente (com client.json), .zip dela ou .json.
URLs: uma por linha, na ordem do email; várias na mesma linha (separadas por espaço) = grupo.`;

// --- utilidades -----------------------------------------------------------

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-o") flags.out = argv[++i];
    else if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split("=");
      flags[key] = inline ?? argv[++i];
    } else positional.push(arg);
  }
  return { positional, flags };
}

const log = (...args) => console.error(...args);

async function readInput(path) {
  if (path === "-") {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8");
  }
  return readFile(path, "utf8");
}

async function writeOutput(content, out) {
  if (out) {
    await writeFile(out, content);
    log(`✔ salvo em ${out}`);
  } else {
    process.stdout.write(content.endsWith("\n") ? content : `${content}\n`);
  }
}

async function readFolder(dir) {
  const files = {};
  const walk = async (current) => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(json|html?)$/i.test(entry.name)) files[relative(dir, full).replaceAll("\\", "/")] = await readFile(full, "utf8");
    }
  };
  await walk(dir);
  return files;
}

export async function loadProfile(path) {
  const info = await stat(path);
  if (info.isDirectory()) return profileFromFiles(await readFolder(path));
  return importProfile(basename(path), await readFile(path));
}

async function readProject(path) {
  return normalizeProject(JSON.parse(await readFile(path, "utf8")));
}

/** Lê dimensões de várias imagens com concorrência limitada. */
async function measure(urls, concurrency = 6) {
  const results = new Array(urls.length);
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const index = next++;
      try {
        results[index] = await getImageSize(urls[index]);
      } catch (error) {
        results[index] = { error: error.message };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return results;
}

// --- comandos -------------------------------------------------------------

async function cmdGenerate({ positional, flags }) {
  const [projectPath] = positional;
  if (!projectPath) throw new Error("Informe o projeto: generate <projeto.json>");
  const project = await readProject(projectPath);
  await writeOutput(generateHtml(project), flags.out);
}

async function cmdLayout({ positional, flags }) {
  const [urlsPath] = positional;
  if (!urlsPath) throw new Error("Informe o arquivo de URLs (ou - para stdin): layout <urls.txt>");

  const lines = parseUrlList(await readInput(urlsPath));
  if (lines.length === 0) throw new Error("Nenhuma URL encontrada.");

  const flat = lines.flatMap((urls, line) => urls.map((url) => ({ url, line })));
  log(`Lendo dimensões de ${flat.length} imagem(ns)…`);
  const sizes = await measure(flat.map((item) => item.url));
  const items = flat.map((item, index) =>
    sizes[index].error
      ? { ...item, width: 0, height: 0, error: sizes[index].error }
      : { ...item, width: sizes[index].width, height: sizes[index].height }
  );

  const project = makeDefaultProject();
  if (flags.name) project.name = flags.name;

  if (flags.client) {
    const profile = await loadProfile(flags.client);
    project.settings = settingsFromProfile(profile, project.settings);
    project.profile = profileSnapshot(profile);
    log(`Perfil: ${profile.name}`);
  }
  if (flags.campaign) project.settings.utm.campaign = flags.campaign;

  const linkMode = flags.link || (project.settings.baseUrl ? "utm-global" : "none");
  if (!["utm-global", "none"].includes(linkMode)) throw new Error('--link deve ser "utm-global" ou "none".');

  const { artWidth, groups } = proposeLayout(items);
  project.blocks = layoutToBlocks(groups, {
    defaultWidth: project.settings.defaultWidth,
    linkMode,
    utmContentPattern: project.settings.utmContentPattern,
  });

  log(`Largura da arte: ${artWidth}px → ${project.settings.defaultWidth}px`);
  groups.forEach((group, index) => {
    const sizesText = group.items.map((i) => (i.width ? `${i.width}×${i.height}` : "?")).join(" + ");
    log(`  ${String(index + 1).padStart(2)}. ${group.type === "single" ? "imagem" : `grupo (${group.items.length})`}  ${sizesText}${group.warning ? `  ⚠ ${group.warning}` : ""}`);
  });

  await writeOutput(`${JSON.stringify(project, null, 2)}\n`, flags.out);
}

async function cmdFill({ positional, flags }) {
  const [projectPath, urlsPath] = positional;
  if (!projectPath || !urlsPath) throw new Error("Uso: fill <projeto.json> <urls.txt|->");

  const project = await readProject(projectPath);
  const slots = listEmptyImageSlots(project.blocks);
  if (slots.length === 0) throw new Error("O projeto não tem imagens sem URL para preencher.");

  const urls = parseUrlList(await readInput(urlsPath)).flat();
  const sizes = await measure(urls);
  const items = urls.map((url, index) => ({ url, ...(sizes[index].error ? { width: 0, height: 0, error: sizes[index].error } : sizes[index]) }));

  const { by, pairs, extra } = matchUrlsToSlots(slots, items);
  log(`Casamento ${by === "filename" ? "pelo nome do arquivo" : "pela ordem"}${extra ? ` (${extra} URL(s) sobrando ignoradas)` : ""}`);
  pairs.forEach((pair) =>
    log(`  ${pair.slot.image.sliceName || pair.slot.image.id} ← ${pair.item?.url || "—"}${pair.warning ? `  ⚠ ${pair.warning}` : ""}`)
  );

  const byId = new Map(pairs.filter((p) => p.item && !p.item.error).map((p) => [p.slot.image.id, p.item]));
  project.blocks = project.blocks.map((block) =>
    block.images
      ? {
          ...block,
          images: block.images.map((image) => {
            const item = byId.get(image.id);
            return item ? { ...image, url: item.url, originalWidth: item.width, originalHeight: item.height } : image;
          }),
        }
      : block
  );

  await writeOutput(`${JSON.stringify(project, null, 2)}\n`, flags.out ?? projectPath);
}

async function cmdCheckProfile({ positional }) {
  const [path] = positional;
  if (!path) throw new Error("Informe o perfil: check-profile <pasta|zip|json>");
  const profile = await loadProfile(path);
  const describe = (s) => (s.type === "html" ? `HTML (${s.html.length} caracteres)` : s.type === "contentBlock" ? `bloco do SFMC "${s.key}"` : "nenhum");
  log(`✔ Perfil válido: ${profile.name} (id: ${profile.id})`);
  log(`  largura ${profile.settings.defaultWidth}px · base URL ${profile.settings.baseUrl || "—"}`);
  log(`  utm_source=${profile.settings.utm.source} utm_medium=${profile.settings.utm.medium} · utm_content: ${profile.settings.utmContentPattern}`);
  log(`  header: ${describe(profile.header)}`);
  log(`  footer: ${describe(profile.footer)}`);
  log(`  layout: ${profile.layout ? `HTML (${profile.layout.html.length} caracteres, com {{EMAIL}})` : "nenhum"}`);
  if (profile.sfmc.contentBuilderFolder) log(`  pasta no Content Builder: ${profile.sfmc.contentBuilderFolder}`);
}

const COMMANDS = {
  generate: cmdGenerate,
  layout: cmdLayout,
  fill: cmdFill,
  "check-profile": cmdCheckProfile,
};

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help" || !COMMANDS[command]) {
    log(USAGE);
    process.exit(command && command !== "help" && command !== "--help" ? 1 : 0);
  }
  await COMMANDS[command](parseArgs(rest));
}

main().catch((error) => {
  log(`✖ ${error.message}`);
  process.exit(1);
});
