// Valida e publica as camadas do avatar (SVG, viewBox 0 0 1024 1024, todas alinhadas entre si) em public/avatar
// e gera o catalogo src/lib/avatar-manifest.json, que o app e a API usam.
//
// Uso: npm run avatar:assets [-- pasta-de-origem]   (padrao: avatar-assets)
//
// Estrutura esperada na origem ({g} = m ou f, {corpo} = tipo de corpo, ex.: atletico):
//   corpo/{g}/{corpo}/{pose}.svg             roupa/{g}/{corpo}/{pose}/{peca}.svg
//   cabeca/{g}/{formato}.svg
//   cabelo-frente/ cabelo-tras/ olhos/ sobrancelhas/ nariz/ boca/ barba/  -> [{g}/[{corpo}/]]{tipo}.svg
//   acessorios/{grupo}/[{g}/[{corpo}/]]{tipo}.svg
//   nomes.json (opcional): { "id-do-arquivo": "Nome exibido", "f/id": "Nome so no feminino" }
//
// Cores: as partes pintaveis usam var(--skin-*), var(--hair-*) e var(--clothing-*) (base, shadow, deep);
// o app define essas variaveis com a cor escolhida. O resto fica na cor do arquivo.
//
// Seguranca: os arquivos sao servidos publicamente, entao so passam tags e atributos de desenho (lista abaixo).
// Script, eventos, links externos, imagens embutidas, texto e CSS com url() externo fazem o arquivo ser recusado.

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

const CANVAS = 1024;
const GENDERS = ["m", "f"];
const source = path.resolve(process.argv[2] ?? "avatar-assets");
const outDir = path.resolve("public/avatar");
const manifestPath = path.resolve("src/lib/avatar-manifest.json");

const partFolders = {
  "cabelo-frente": "hairFront",
  "cabelo-tras": "hairBack",
  olhos: "eyes",
  sobrancelhas: "brows",
  nariz: "nose",
  boca: "mouth",
  barba: "beard"
};

const allowedTags = new Set([
  "svg",
  "g",
  "path",
  "ellipse",
  "circle",
  "rect",
  "line",
  "polyline",
  "polygon",
  "defs",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "mask"
]);
const allowedAttributes = new Set([
  "id",
  "d",
  "fill",
  "fill-opacity",
  "fill-rule",
  "clip-rule",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-opacity",
  "opacity",
  "transform",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "fx",
  "fy",
  "width",
  "height",
  "points",
  "offset",
  "stop-color",
  "stop-opacity",
  "gradientUnits",
  "gradientTransform",
  "spreadMethod",
  "clip-path",
  "mask",
  "maskUnits",
  "clipPathUnits",
  "style"
]);
// Atributos que podem receber var(): viram style="..." para funcionar em qualquer navegador.
const styleable = new Set(["fill", "stroke", "stop-color", "opacity", "fill-opacity", "stroke-opacity"]);

const warnings = [];
const labels = existsSync(path.join(source, "nomes.json")) ? JSON.parse(await fs.readFile(path.join(source, "nomes.json"), "utf8")) : {};

function labelFor(id, gender) {
  if (gender && labels[`${gender}/${id}`]) return labels[`${gender}/${id}`];
  if (labels[id]) return labels[id];
  const text = id.replace(/[-_]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const byName = (a, b) => (a === "padrao" ? -1 : b === "padrao" ? 1 : a.localeCompare(b, "pt-BR"));

async function svgs(dir) {
  if (!existsSync(dir)) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && /\.(png|webp|jpe?g)$/i.test(entry.name)) {
      warnings.push(`${path.relative(source, path.join(dir, entry.name))} não é SVG. Ignorado.`);
    }
  }
  return entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".svg"))
    .map((entry) => entry.name.slice(0, -4))
    .sort(byName);
}

async function dirs(dir) {
  if (!existsSync(dir)) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(byName);
}

const unsafeValue = (value) => /javascript:|data:|expression\s*\(|@import|url\(\s*(?!['"]?#)/i.test(value);
const escapeAttr = (value) => value.replace(/&(?!(?:amp|lt|gt|quot|#\d+|#x[\da-f]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Le o SVG, recusa o que nao for desenho e devolve so o conteudo interno, reescrito a partir do que foi validado. */
function sanitize(text, relative) {
  const fail = (reason) => {
    warnings.push(`${relative}.svg recusado: ${reason}.`);
    return null;
  };
  const body = text.replace(/^\uFEFF/, "").replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "");
  if (/<!|<\?/.test(body)) return fail("tem DOCTYPE, ENTITY ou instrução de processamento");

  const tokens = body.split(/(<[^>]*>)/);
  const out = [];
  let root = null;
  let depth = 0;

  for (const token of tokens) {
    if (!token.startsWith("<")) {
      if (token.trim()) return fail("tem texto solto (use só formas)");
      continue;
    }
    const closing = token.match(/^<\/\s*([\w:-]+)\s*>$/);
    if (closing) {
      if (!allowedTags.has(closing[1])) return fail(`tag </${closing[1]}> não permitida`);
      depth -= 1;
      if (depth > 0) out.push(`</${closing[1]}>`);
      continue;
    }
    const open = token.match(/^<\s*([\w:-]+)([\s\S]*?)(\/?)>$/);
    if (!open) return fail(`tag inválida ${token.slice(0, 40)}`);
    const [, tag, rawAttributes, selfClosing] = open;
    if (!allowedTags.has(tag)) return fail(`tag <${tag}> não permitida`);

    const attributes = {};
    const rest = rawAttributes.replace(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, name, __, double, single) => {
      attributes[name] = double ?? single;
      return "";
    });
    if (rest.trim()) return fail(`atributo malformado em <${tag}>`);

    if (tag === "svg") {
      if (depth !== 0) return fail("tem <svg> dentro de <svg>");
      root = attributes;
      depth += selfClosing ? 0 : 1;
      continue;
    }
    if (depth === 0) return fail("tem conteúdo fora do <svg>");

    const kept = [];
    const style = [];
    for (const [name, value] of Object.entries(attributes)) {
      if (!allowedAttributes.has(name)) return fail(`atributo "${name}" não permitido`);
      if (unsafeValue(value)) return fail(`valor não permitido em "${name}"`);
      if (name === "style") style.push(value.trim().replace(/;$/, ""));
      else if (styleable.has(name) && value.includes("var(")) style.push(`${name}:${value.replace(/\s+/g, "")}`);
      else kept.push(`${name}="${escapeAttr(value)}"`);
    }
    if (style.length) kept.push(`style="${escapeAttr(style.join(";"))}"`);
    out.push(`<${tag}${kept.length ? ` ${kept.join(" ")}` : ""}${selfClosing ? "/" : ""}>`);
    if (!selfClosing) depth += 1;
  }

  if (!root) return fail("não tem <svg>");
  if (depth !== 0) return fail("tags não fecham");
  const viewBox = (root.viewBox ?? "").trim().split(/[\s,]+/).map(Number);
  if (viewBox.join(" ") !== `0 0 ${CANVAS} ${CANVAS}`) {
    return fail(`viewBox é "${root.viewBox ?? ""}"; precisa ser "0 0 ${CANVAS} ${CANVAS}"`);
  }
  return out.join("");
}

async function publish(relative, id, extra = {}) {
  const inner = sanitize(await fs.readFile(path.join(source, `${relative}.svg`), "utf8"), relative);
  if (inner === null) return null;

  // Um unico <g id="l"> por arquivo: o app desenha cada camada com <use href="arquivo.svg#l">.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}"><g id="l">${inner}</g></svg>\n`;
  const target = path.join(outDir, `${relative}.svg`);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, svg);

  const version = createHash("sha1").update(svg).digest("hex").slice(0, 8);
  return {
    id,
    label: labelFor(id, extra.gender),
    src: `/avatar/${relative.split(path.sep).join("/")}.svg?v=${version}`,
    ...extra
  };
}

/** {pasta}/{tipo}.svg (todos), {pasta}/{g}/{tipo}.svg (genero) e {pasta}/{g}/{corpo}/{tipo}.svg (tipo de corpo). */
async function scopedItems(folder) {
  const items = [];
  const add = (item) => item && items.push(item);
  for (const id of await svgs(path.join(source, folder))) add(await publish(path.join(folder, id), id));
  for (const gender of GENDERS) {
    for (const id of await svgs(path.join(source, folder, gender))) add(await publish(path.join(folder, gender, id), id, { gender }));
    for (const body of await dirs(path.join(source, folder, gender))) {
      for (const id of await svgs(path.join(source, folder, gender, body))) {
        add(await publish(path.join(folder, gender, body, id), id, { gender, body }));
      }
    }
  }
  return items;
}

if (!existsSync(source)) {
  console.error(`Pasta não encontrada: ${source}`);
  process.exit(1);
}

await fs.rm(outDir, { recursive: true, force: true });

const manifest = { canvas: CANVAS, genders: [], body: {}, head: {}, outfits: {}, parts: {}, accessories: [] };

for (const gender of GENDERS) {
  const bodies = [];
  const outfits = {};

  for (const body of await dirs(path.join(source, "corpo", gender))) {
    const poses = [];
    for (const pose of await svgs(path.join(source, "corpo", gender, body))) {
      const item = await publish(path.join("corpo", gender, body, pose), pose, { gender });
      if (item) poses.push(item);
    }
    if (!poses.length) continue;
    bodies.push({ id: body, label: labelFor(body, gender), poses });
    outfits[body] = {};

    for (const pose of poses) {
      const items = [];
      for (const id of await svgs(path.join(source, "roupa", gender, body, pose.id))) {
        const item = await publish(path.join("roupa", gender, body, pose.id, id), id, { gender });
        if (item) items.push(item);
      }
      if (!items.length) warnings.push(`Nenhuma roupa em roupa/${gender}/${body}/${pose.id}/.`);
      outfits[body][pose.id] = items;
    }
  }

  const heads = [];
  for (const id of await svgs(path.join(source, "cabeca", gender))) {
    const item = await publish(path.join("cabeca", gender, id), id, { gender });
    if (item) heads.push(item);
  }

  if (!bodies.length) continue;
  if (!heads.length) {
    warnings.push(`corpo/${gender} existe, mas falta cabeca/${gender}/{formato}.svg. Gênero ignorado.`);
    continue;
  }

  manifest.genders.push(gender);
  manifest.body[gender] = bodies;
  manifest.head[gender] = heads;
  manifest.outfits[gender] = outfits;
}

for (const [folder, key] of Object.entries(partFolders)) {
  manifest.parts[key] = await scopedItems(folder);
}

for (const back of manifest.parts.hairBack) {
  if (!manifest.parts.hairFront.some((front) => front.id === back.id)) {
    warnings.push(`cabelo-tras/${back.id}.svg não tem cabelo-frente com o mesmo nome; só aparece junto de um corte com esse nome.`);
  }
}

for (const slot of await dirs(path.join(source, "acessorios"))) {
  const items = await scopedItems(path.join("acessorios", slot));
  if (items.length) manifest.accessories.push({ slot, label: labelFor(slot), items });
}

for (const required of ["eyes", "brows", "nose", "mouth"]) {
  if (!manifest.parts[required].length) warnings.push(`Nenhum arquivo para "${required}".`);
}

await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const count = existsSync(outDir) ? (await fs.readdir(outDir, { recursive: true })).filter((name) => name.endsWith(".svg")).length : 0;
console.log(`${count} camadas publicadas em public/avatar. Catálogo: src/lib/avatar-manifest.json`);
for (const gender of manifest.genders) {
  const bodies = manifest.body[gender].map((body) => `${body.id} (${body.poses.length} pose(s))`).join(", ");
  console.log(`${gender}: ${bodies}; ${manifest.head[gender].length} formato(s) de rosto`);
}
const partsSummary = Object.entries(manifest.parts)
  .map(([key, items]) => `${key} ${items.length}`)
  .join(", ");
console.log(`Partes: ${partsSummary}`);
for (const warning of warnings) console.warn(`Aviso: ${warning}`);
