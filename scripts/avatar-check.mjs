// Verificacao do avatar no app: roda o mesmo codigo de src/lib/avatar.ts e src/lib/avatar-render.ts
// (transpilado na hora com o TypeScript do projeto) contra o catalogo publicado em public/avatar.
//
// Uso: npm run avatar:check        (rode antes npm run avatar:assets se o kit mudou)
//
// Confere: quantidade de opcoes, arquivos publicados, ordem das camadas, encaixe das barbas por rosto,
// cores (base/sombra/profunda por familia, sobrancelha e barba separadas), ids internos sem conflito,
// compatibilidade com avatares salvos pela versao anterior e o vao transparente entre bracos e abdomen
// em todas as roupas (rasterizando com sharp).

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");
const sharp = require("sharp");

/* ----------------------------- Carrega o codigo do app ---------------------------- */

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "coreup-avatar-"));
const manifestFile = path.join(root, "src/lib/avatar-manifest.json");
async function transpile(name) {
  const source = await fs.readFile(path.join(root, "src/lib", `${name}.ts`), "utf8");
  let out = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  out = out
    .replace(
      /import manifestJson from "@\/lib\/avatar-manifest\.json";/,
      `import { readFileSync } from "node:fs";\nconst manifestJson = JSON.parse(readFileSync(${JSON.stringify(manifestFile)}, "utf8"));`
    )
    .replace(/from "@\/lib\/avatar"/g, 'from "./avatar.mjs"');
  await fs.writeFile(path.join(tmp, `${name}.mjs`), out);
}
await transpile("avatar");
await transpile("avatar-render");
const A = await import(pathToFileURL(path.join(tmp, "avatar.mjs")).href);
const R = await import(pathToFileURL(path.join(tmp, "avatar-render.mjs")).href);
const M = A.avatarManifest;

let checks = 0;
const ok = (condition, message) => {
  checks += 1;
  assert.ok(condition, message);
};

const fileOf = (src) => path.join(root, "public", src.replace(/\?.*$/, ""));
const textCache = new Map();
const read = (src) => {
  if (!textCache.has(src)) textCache.set(src, readFileSync(fileOf(src), "utf8"));
  return textCache.get(src);
};

/* ------------------------------------ Catalogo ------------------------------------ */

assert.deepEqual(M.genders, ["m", "f"]);
for (const g of ["m", "f"]) {
  const base = M.bases[g];
  ok(base.outfits.length === 30, `${g}: 30 roupas`);
  ok(base.hair.length === 27, `${g}: 27 cabelos`);
  ok(base.heads.length === 16, `${g}: 16 rostos`);
}
ok(M.eyes.length === 15 && M.brows.length === 15 && M.nose.length === 15, "15 olhos, sobrancelhas e narizes");
ok(M.mouth.length === 16 && M.beards.length === 16, "16 bocas e barbas");
ok(M.bases.m.beard && !M.bases.f.beard, "barba so no masculino (como no kit)");

const allSrcs = new Set();
for (const base of Object.values(M.bases)) {
  allSrcs.add(base.body);
  for (const item of [...base.heads, ...base.outfits]) allSrcs.add(item.src);
  for (const cut of base.hair) {
    allSrcs.add(cut.front);
    if (cut.back) allSrcs.add(cut.back);
  }
}
for (const list of [M.eyes, M.brows, M.nose, M.mouth, M.beards]) for (const item of list) allSrcs.add(item.src);
for (const fits of Object.values(M.beardFits)) for (const src of Object.values(fits)) allSrcs.add(src);
ok(allSrcs.size === 354, `354 camadas no catalogo (achei ${allSrcs.size})`);
for (const src of allSrcs) {
  ok(/\?v=[0-9a-f]{8}$/.test(src), `URL versionada: ${src}`);
  ok(existsSync(fileOf(src)), `arquivo publicado: ${src}`);
  const text = read(src);
  ok(text.includes('viewBox="0 0 1024 1024"'), `viewBox 1024: ${src}`);
  ok(!/<script|<image|<use|on\w+=|javascript:/i.test(text), `sem conteudo ativo: ${src}`);
}

/* ------------------------------------ Montagem ------------------------------------ */

const order = ["hair-back", "body", "outfit", "head", "beard", "eyes", "brows", "nose", "mouth", "hair-front"];

function checkComposition(character, label) {
  const layers = R.layersFor(character);
  const slots = layers.map((layer) => layer.slot);
  const expected = order.filter((slot) => slots.includes(slot));
  assert.deepEqual(slots, expected, `${label}: ordem das camadas`);
  for (const slot of ["body", "outfit", "head", "eyes", "brows", "nose", "mouth"]) ok(slots.includes(slot), `${label}: camada ${slot}`);
  const svg = R.composeAvatar(character, "full", read, "t");
  ok(!svg.includes("var("), `${label}: todas as cores resolvidas`);
  ok(svg.includes(`viewBox="${R.framings.full}"`), `${label}: enquadramento so no SVG externo`);
  ok((svg.match(/<svg\b/g) ?? []).length === 1, `${label}: um unico <svg>`);
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  ok(new Set(ids).size === ids.length, `${label}: ids internos unicos`);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) ok(ids.includes(ref), `${label}: referencia #${ref} existe`);
  return { layers, svg };
}

let compositions = 0;
for (const g of ["m", "f"]) {
  const base = M.bases[g];
  const start = A.defaultCharacter(g);
  for (const outfit of base.outfits) {
    const { svg } = checkComposition({ ...start, outfit: outfit.id }, `${g}/roupa/${outfit.id}`);
    ok(svg.includes(start.outfitColor), `${g}/roupa/${outfit.id}: cor da roupa aplicada`);
    compositions += 1;
  }
  for (const cut of [...base.hair, { id: A.NONE }]) {
    const { layers } = checkComposition({ ...start, hair: cut.id }, `${g}/cabelo/${cut.id}`);
    const slots = layers.map((layer) => layer.slot);
    ok(slots.includes("hair-front") === (cut.id !== A.NONE), `${g}/cabelo/${cut.id}: frente`);
    ok(slots.includes("hair-back") === Boolean(cut.back), `${g}/cabelo/${cut.id}: parte de tras`);
    compositions += 1;
  }
  for (const head of base.heads) {
    for (const beard of g === "m" ? [...M.beards, { id: A.NONE }] : [{ id: A.NONE }]) {
      const character = { ...start, head: head.id, beard: beard.id };
      const { layers } = checkComposition(character, `${g}/rosto/${head.id}/barba/${beard.id}`);
      const layer = layers.find((item) => item.slot === "beard");
      if (beard.id === A.NONE) ok(!layer, "sem barba");
      else ok(layer?.src === (M.beardFits[head.id]?.[beard.id] ?? beard.src), `${head.id}/${beard.id}: encaixe da barba no rosto`);
      compositions += 1;
    }
  }
  for (const key of ["eyes", "brows", "nose", "mouth"]) {
    for (const item of M[key]) {
      checkComposition({ ...start, [key]: item.id }, `${g}/${key}/${item.id}`);
      compositions += 1;
    }
  }
}

// Fitas de barba que mudam de fato com o rosto: 8 estilos em 15 rostos alem do oval.
const fitted = Object.entries(M.beardFits).filter(([head]) => head !== "oval");
ok(fitted.length === 15 && fitted.every(([, fits]) => Object.keys(fits).length === 8), "120 encaixes de barba fora do rosto oval");

/* -------------------------------------- Cores ------------------------------------- */

// Mesmos tons que a paleta() do montador do kit, para qualquer cor.
const kit = await import(pathToFileURL(path.join(root, "avatar-assets/montador.mjs")).href);
for (const [pele, corCabelo, corRoupa] of [
  ["#ECA36A", "#58392F", "#317361"],
  ["#FFE1CA", "#E8C074", "#F4F1E7"],
  ["#492E25", "#27212A", "#22272B"]
]) {
  const expected = kit.paleta({ pele, corCabelo, corRoupa });
  const mine = { ...R.shades(pele, "skin"), hair: R.shades(corCabelo, "hair"), clothing: R.shades(corRoupa, "clothing") };
  for (const [kind, tones] of [
    ["skin", mine],
    ["hair", mine.hair],
    ["clothing", mine.clothing]
  ]) {
    for (const level of ["base", "shadow", "deep"]) {
      ok(tones[level].toUpperCase() === expected[`${kind}-${level}`].toUpperCase(), `${kind}-${level} igual ao montador do kit`);
    }
  }
}

{
  const character = {
    ...A.defaultCharacter("m"),
    hairColor: "#E8C074",
    browColor: "#27212A",
    beard: "cheia",
    beardColor: "#864227",
    skin: "#643A2A",
    outfitColor: "#C34154"
  };
  const layers = R.layersFor(character);
  const one = (slot) => R.composeAvatar({ ...character }, "full", (src) => (layers.find((layer) => layer.slot === slot)?.src === src ? read(src) : undefined));
  const hairFront = one("hair-front");
  const brows = one("brows");
  const beard = one("beard");
  const body = one("body");
  const outfit = one("outfit");
  const eyes = one("eyes");
  const fam = (color, kind) => Object.values(R.shades(color, kind));
  ok(fam("#E8C074", "hair").some((tone) => hairFront.includes(tone)), "cabelo usa a cor do cabelo");
  ok(fam("#27212A", "hair").some((tone) => brows.includes(tone)) && !fam("#E8C074", "hair").some((tone) => brows.includes(tone)), "sobrancelha com cor propria");
  ok(fam("#864227", "hair").some((tone) => beard.includes(tone)) && !fam("#E8C074", "hair").some((tone) => beard.includes(tone)), "barba com cor propria");
  ok(fam("#643A2A", "skin").filter((tone) => body.includes(tone)).length >= 2, "pele com base e sombras");
  ok(fam("#C34154", "clothing").filter((tone) => outfit.includes(tone)).length >= 2, "roupa com base e sombras");
  ok(body.includes("#2E2E2E") && eyes.includes("#FFFFFF"), "contorno escuro e branco dos olhos preservados");
  const linked = R.composeAvatar({ ...character, browColor: null }, "full", (src) => (layers.find((layer) => layer.slot === "brows")?.src === src ? read(src) : undefined));
  ok(fam("#E8C074", "hair").some((tone) => linked.includes(tone)), "sobrancelha acompanha o cabelo quando nao tem cor propria");
}

/* ----------------------------- Persistencia e legado ------------------------------ */

const legacy = {
  mode: "character",
  letter: "",
  background: "ocean",
  character: {
    gender: "m",
    body: "atletico",
    pose: "relaxado",
    head: "oval",
    skin: "s5",
    hair: "topete",
    hairColor: "auburn",
    eyes: "padrao",
    brows: "padrao",
    nose: "aquilino",
    mouth: "padrao",
    beard: "curta",
    outfit: "camiseta",
    outfitColor: "navy",
    accessories: {}
  }
};
const restored = A.readAvatar(legacy);
assert.deepEqual(
  restored.character,
  {
    gender: "m",
    head: "oval",
    skin: "#BB7C50",
    hair: "topete",
    hairColor: "#B0582F",
    browColor: null,
    eyes: "padrao",
    brows: "padrao",
    nose: "aquilino",
    mouth: "padrao",
    beard: "curta",
    beardColor: null,
    outfit: "camiseta",
    outfitColor: "#2C4170"
  },
  "avatar salvo na versao anterior continua igual"
);
ok(restored.mode === "character" && restored.background === "ocean", "modo e fundo preservados");
ok(A.readAvatar({ ...legacy, character: { ...legacy.character, beard: "none", hair: "none" } }).character.beard === "none", "sem barba preservado");

const broken = A.readAvatar({ mode: "character", background: "x", character: { gender: "z", head: 1, hair: "inexistente", skin: "#12", outfit: "?" } });
assert.deepEqual(broken.character, A.defaultCharacter("m"), "dados invalidos voltam ao padrao do kit");
ok(broken.background === "mint", "fundo invalido volta ao padrao");
ok(A.readAvatar(null) === null && A.readAvatar("x") === null, "sem avatar continua null");

const female = A.readAvatar({ mode: "character", background: "mint", character: { gender: "f", beard: "cheia", hair: "topete" } }).character;
ok(female.beard === "none", "feminino sem barba");
ok(female.hair === M.bases.f.defaults.hair, "corte exclusivo do masculino volta ao padrao no feminino");

for (let index = 0; index < 200; index += 1) {
  const random = A.randomCharacter(index % 2 ? "f" : "m");
  const roundTrip = A.normalizeCharacter(JSON.parse(JSON.stringify(random)));
  assert.deepEqual(roundTrip, random, "salvar e restaurar devolve a mesma configuracao");
  checks += 1;
}

const switched = A.switchGender({ ...A.defaultCharacter("m"), hair: "curto", skin: "#492E25", outfit: "regata" }, "f");
ok(switched.gender === "f" && switched.hair === "curto" && switched.skin === "#492E25" && switched.outfit === "regata", "troca de genero mantem o que existe nos dois");
ok(switched.beard === "none", "troca para feminino remove a barba");
ok(A.switchGender({ ...A.defaultCharacter("m"), hair: "topete" }, "f").hair === M.bases.f.defaults.hair, "corte exclusivo volta ao padrao do novo genero");

/* -------------------------- Vao entre bracos e abdomen ---------------------------- */

async function alphaAt(svg, size = 512) {
  const square = svg.replace(/viewBox="[^"]+"/, 'viewBox="0 0 1024 1024"').replace("<svg ", `<svg width="${size}" height="${size}" `);
  const { data } = await sharp(Buffer.from(square)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return (x, y) => data[(Math.round((y / 1024) * size) * size + Math.round((x / 1024) * size)) * 4 + 3];
}

for (const g of ["m", "f"]) {
  const start = A.defaultCharacter(g);
  const bodySrc = M.bases[g].body;
  const bodyOnly = await alphaAt(R.composeAvatar(start, "full", (src) => (src === bodySrc ? read(src) : undefined)));
  // Pixels transparentes entre braco e tronco no corpo sem roupa (faixa da cintura), dos dois lados.
  const gap = [];
  for (let y = 700; y <= 950; y += 6) {
    for (const [from, to] of [
      [180, 512],
      [844, 512]
    ]) {
      const step = from < to ? 2 : -2;
      let state = "arm";
      for (let x = from; from < to ? x < to : x > to; x += step) {
        const solid = bodyOnly(x, y) > 0;
        if (state === "arm" && !solid) state = "gap";
        else if (state === "gap" && solid) break;
        if (state === "gap") gap.push([x, y]);
      }
    }
  }
  ok(gap.length > 200, `${g}: corpo com vao transparente entre bracos e cintura (${gap.length} amostras)`);
  const report = [];
  for (const outfit of M.bases[g].outfits) {
    const alpha = await alphaAt(R.composeAvatar({ ...start, outfit: outfit.id }, "full", read));
    const open = gap.filter(([x, y]) => alpha(x, y) === 0).length / gap.length;
    report.push(`${outfit.id} ${Math.round(open * 100)}%`);
    ok(open > Number(process.env.GAP_MIN ?? 0.4), `${g}/roupa/${outfit.id}: vao entre bracos e abdomen preservado (${Math.round(open * 100)}%)`);
  }
  if (process.env.GAP_REPORT) console.log(g, report.join(", "));
}

await fs.rm(tmp, { recursive: true, force: true });
console.log(`Avatar: ${checks} verificações ok em ${compositions} composições (60 roupas, 54 cortes + sem cabelo, 256 barbas por rosto, partes do rosto, cores, legado e vão dos braços).`);
