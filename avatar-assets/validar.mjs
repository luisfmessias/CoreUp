import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { inicial, caminhos, compor, montar } from './montador.mjs'

const ler = arq => readFile(new URL(arq, import.meta.url),'utf8')
const cat = JSON.parse(await ler('catalogo.json'))
const usados = new Set()
for (const sexo of ['m','f']) {
  const base = cat.bases[sexo]
  const config = inicial(cat, sexo)
  const escolhas = {roupa:base.roupas, cabelo:base.cabelos, rosto:base.rostos, olhos:cat.olhos, sobrancelhas:cat.sobrancelhas, nariz:cat.nariz, boca:cat.boca, barba:sexo==='m'?cat.barbas:[]}
  assert.equal(base.roupas.length,30)
  assert.equal(base.cabelos.length,27)
  for (const [grupo, opcoes] of Object.entries(escolhas)) {
    assert.equal(new Set(opcoes.map(a=>a.id)).size,opcoes.length)
    for (const o of opcoes) for (const p of caminhos(cat,{...config,[grupo]:o.id})) usados.add(p)
  }
  if(sexo==='m') for(const rosto of base.rostos) for(const barba of cat.barbas) {
    for(const p of caminhos(cat,{...config,rosto:rosto.id,barba:barba.id})) usados.add(p)
  }
}
assert.equal(usados.size,354)
const fontes = {}
for (const p of usados) {
  const xml = fontes[p] = await ler(p)
  assert(xml.includes('viewBox="0 0 1024 1024"'),p)
  assert(!/<image|<script|NaN|undefined/.test(xml),p)
}
for (const sexo of ['m','f']) {
  for(const roupa of cat.bases[sexo].roupas){
    const config = {...inicial(cat,sexo),roupa:roupa.id}
    const pronto = compor(cat,config,fontes,'teste')
    assert.equal(pronto, await montar(cat,config,ler,'teste'))
    assert(!pronto.includes('var('))
    assert(pronto.includes(config.corRoupa))
  }
}
console.log('Verificação concluída com', usados.size, 'SVGs e 60 roupas.')
