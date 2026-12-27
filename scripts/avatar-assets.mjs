// Valida e publica as camadas do avatar em public/avatar e gera o catalogo do app (src/lib/avatar-manifest.json)
// a partir do catalogo.json do kit de arte.
//
// Uso: npm run avatar:assets [-- pasta-do-kit]   (padrao: avatar-assets)
//
// O kit (ver avatar-assets/README.md) traz as pastas de arte e um catalogo.json com:
//   bases.{m,f}: corpo, cabelos [{id, nome, arquivo, tras?}], rostos, roupas e a escolha inicial
//   olhos, sobrancelhas, nariz, boca, barbas: [{id, nome, arquivo}]
//   ajustesBarba: { rosto: { barba: arquivo } }  (encaixe da barba em cada formato de rosto)
// Para incluir uma peca nova: coloque o SVG no kit, registre no catalogo.json e rode este script.
// Nenhum componente tem lista fixa de opcoes: tudo sai do catalogo gerado.
//
// Todas as camadas usam viewBox 0 0 1024 1024 e ficam na posicao final do boneco. Nada e recortado,
// centralizado ou escalado aqui: so o enquadramento do avatar completo muda no app.
//
// Cores: as partes pintaveis usam var(--skin-*), var(--hair-*) e var(--clothing-*) (base, shadow, deep);
// o app troca essas variaveis pelas cores escolhidas ao montar o avatar.
//
// Seguranca: os arquivos sao servidos publicamente, entao so passam tags e atributos de desenho (lista abaixo).
// Script, eventos, links externos, imagens embutidas, texto e CSS com url() externo fazem o arquivo ser recusado.

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

const CANVAS = 1024;
const source = path.resolve(process.argv[2] ?? "avatar-assets");
const outDir = path.resolve("public/avatar");
const manifestPath = path.resolve("src/lib/avatar-manifest.json");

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

const errors = [];
const unsafeValue = (value) => /javascript:|data:|expression\s*\(|@import|url\(\s*(?!['"]?#)/i.test(value);
const escapeAttr = (value) => value.replace(/&(?!(?:amp|lt|gt|quot|#\d+|#x[\da-f]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Le o SVG, recusa o que nao for desenho e devolve so o conteudo interno, reescrito a partir do que foi validado. */
function sanitize(text, relative) {
  const fail = (reason) => {
    errors.push(`${relative} recusado: ${reason}.`);
    return null;
  };
  const body = text.replace(/^﻿/, "").replace(/<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "");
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
    for (const [name, value] of Object.entries(attributes)) {
      if (!allowedAttributes.has(name)) return fail(`atributo "${name}" não permitido`);
      if (unsafeValue(value)) return fail(`valor não permitido em "${name}"`);
      kept.push(`${name}="${escapeAttr(value)}"`);
    }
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

const published = new Map();

/** Publica um arquivo do kit (uma vez so, mesmo se o catalogo o usar em varios lugares) e devolve a URL versionada. */
async function publish(relative) {
  if (typeof relative !== "string" || !relative.endsWith(".svg") || relative.includes("..")) {
    errors.push(`Caminho inválido no catálogo: ${JSON.stringify(relative)}.`);
    return null;
  }
  if (published.has(relative)) return published.get(relative);
  const file = path.join(source, relative);
  if (!existsSync(file)) {
    errors.push(`O catálogo cita ${relative}, mas o arquivo não existe.`);
    published.set(relative, null);
    return null;
  }
  const inner = sanitize(await fs.readFile(file, "utf8"), relative);
  if (inner === null) {
    published.set(relative, null);
    return null;
  }

  // Sem width/height: o app monta varias camadas no mesmo quadro e aplica o enquadramento so no avatar completo.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}">${inner}</svg>\n`;
  const target = path.join(outDir, relative);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, svg);

  const version = createHash("sha1").update(svg).digest("hex").slice(0, 8);
  const url = `/avatar/${relative}?v=${version}`;
  published.set(relative, url);
  return url;
}

/** Lista do catalogo -> [{ id, label, src }], conferindo ids repetidos. */
async function items(list, where) {
  if (!Array.isArray(list)) {
    errors.push(`${where}: lista ausente no catálogo.`);
    return [];
  }
  const out = [];
  const seen = new Set();
  for (const entry of list) {
    if (!entry || typeof entry.id !== "string" || !entry.id) {
      errors.push(`${where}: item sem id.`);
      continue;
    }
    if (seen.has(entry.id)) errors.push(`${where}: id repetido "${entry.id}".`);
    seen.add(entry.id);
    const src = await publish(entry.arquivo);
    if (src) out.push({ id: entry.id, label: entry.nome ?? entry.id, src });
  }
  return out;
}

if (!existsSync(path.join(source, "catalogo.json"))) {
  console.error(`catalogo.json não encontrado em ${source}`);
  process.exit(1);
}

const catalog = JSON.parse(await fs.readFile(path.join(source, "catalogo.json"), "utf8"));
if (catalog.viewBox && catalog.viewBox !== `0 0 ${CANVAS} ${CANVAS}`) {
  console.error(`O catálogo usa viewBox ${catalog.viewBox}; o app espera 0 0 ${CANVAS} ${CANVAS}.`);
  process.exit(1);
}

await fs.rm(outDir, { recursive: true, force: true });

const manifest = {
  canvas: CANVAS,
  version: String(catalog.versao ?? ""),
  genders: [],
  bases: {},
  eyes: await items(catalog.olhos, "olhos"),
  brows: await items(catalog.sobrancelhas, "sobrancelhas"),
  nose: await items(catalog.nariz, "nariz"),
  mouth: await items(catalog.boca, "boca"),
  beards: await items(catalog.barbas, "barbas"),
  beardFits: {}
};

const partIds = (key) => new Set(manifest[key].map((item) => item.id));

for (const [gender, base] of Object.entries(catalog.bases ?? {})) {
  const where = `bases.${gender}`;
  const body = await publish(base.corpo);
  const heads = await items(base.rostos, `${where}.rostos`);
  const outfits = await items(base.roupas, `${where}.roupas`);
  const hair = [];
  const seenHair = new Set();
  for (const cut of base.cabelos ?? []) {
    if (seenHair.has(cut.id)) errors.push(`${where}.cabelos: id repetido "${cut.id}".`);
    seenHair.add(cut.id);
    const front = await publish(cut.arquivo);
    const back = cut.tras ? await publish(cut.tras) : null;
    if (front) hair.push({ id: cut.id, label: cut.nome ?? cut.id, front, ...(back ? { back } : {}) });
  }
  if (!body || !heads.length || !outfits.length) {
    errors.push(`${where}: falta corpo, rosto ou roupa. Gênero ignorado.`);
    continue;
  }

  // A escolha inicial do kit, com os nomes de campo do app. Cabelo e barba nulos viram "none".
  const start = base.inicial ?? {};
  const hasBeard = gender === "m" && manifest.beards.length > 0;
  const has = (list, id) => list.some((item) => item.id === id);
  const defaults = {
    skin: start.pele,
    hairColor: start.corCabelo,
    outfitColor: start.corRoupa,
    head: has(heads, start.rosto) ? start.rosto : heads[0].id,
    hair: start.cabelo && has(hair, start.cabelo) ? start.cabelo : "none",
    eyes: partIds("eyes").has(start.olhos) ? start.olhos : manifest.eyes[0]?.id,
    brows: partIds("brows").has(start.sobrancelhas) ? start.sobrancelhas : manifest.brows[0]?.id,
    nose: partIds("nose").has(start.nariz) ? start.nariz : manifest.nose[0]?.id,
    mouth: partIds("mouth").has(start.boca) ? start.boca : manifest.mouth[0]?.id,
    beard: hasBeard && start.barba && partIds("beards").has(start.barba) ? start.barba : "none",
    outfit: has(outfits, start.roupa) ? start.roupa : outfits[0].id
  };
  for (const [key, value] of Object.entries(start)) {
    if (value !== null && ["rosto", "cabelo", "roupa", "olhos", "sobrancelhas", "nariz", "boca", "barba"].includes(key)) {
      const mapped = { rosto: "head", cabelo: "hair", roupa: "outfit", olhos: "eyes", sobrancelhas: "brows", nariz: "nose", boca: "mouth", barba: "beard" }[key];
      if (defaults[mapped] !== value) errors.push(`${where}.inicial.${key}: "${value}" não existe no catálogo.`);
    }
  }
  for (const key of ["skin", "hairColor", "outfitColor"]) {
    if (!/^#[0-9a-f]{6}$/i.test(defaults[key] ?? "")) errors.push(`${where}.inicial: cor inválida em ${key}.`);
    else defaults[key] = defaults[key].toUpperCase();
  }

  manifest.genders.push(gender);
  manifest.bases[gender] = { label: base.nome ?? gender, body, beard: hasBeard, heads, hair, outfits, defaults };
}

const allHeads = new Set(Object.values(manifest.bases).flatMap((base) => base.heads.map((head) => head.id)));
for (const [head, fits] of Object.entries(catalog.ajustesBarba ?? {})) {
  if (!allHeads.has(head)) errors.push(`ajustesBarba: rosto "${head}" não existe.`);
  manifest.beardFits[head] = {};
  for (const [beard, file] of Object.entries(fits)) {
    if (!partIds("beards").has(beard)) errors.push(`ajustesBarba.${head}: barba "${beard}" não existe.`);
    const src = await publish(file);
    if (src) manifest.beardFits[head][beard] = src;
  }
}

if (errors.length) {
  for (const error of errors) console.error(`Erro: ${error}`);
  console.error(`\n${errors.length} problema(s). O catálogo não foi gravado.`);
  process.exit(1);
}

await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

const count = [...published.values()].filter(Boolean).length;
console.log(`${count} camadas publicadas em public/avatar. Catálogo: src/lib/avatar-manifest.json (kit ${manifest.version || "sem versão"})`);
for (const gender of manifest.genders) {
  const base = manifest.bases[gender];
  console.log(
    `${gender} (${base.label}): ${base.outfits.length} roupas, ${base.hair.length} cabelos, ${base.heads.length} rostos${base.beard ? `, ${manifest.beards.length} barbas` : ""}`
  );
}
console.log(
  `Rosto: ${manifest.eyes.length} olhos, ${manifest.brows.length} sobrancelhas, ${manifest.nose.length} narizes, ${manifest.mouth.length} bocas; ` +
    `${Object.values(manifest.beardFits).reduce((total, fits) => total + Object.keys(fits).length, 0)} encaixes de barba`
);
