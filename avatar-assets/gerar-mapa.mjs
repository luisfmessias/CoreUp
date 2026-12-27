import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = dirname(fileURLToPath(import.meta.url))
const catalogo = JSON.parse(await readFile(join(raiz,'catalogo.json'),'utf8'))
const fontes = {}
async function carregar(subpasta) {
  for (const arq of await readdir(join(raiz,subpasta), {withFileTypes:true})) {
    const chave = subpasta + '/' + arq.name
    if (arq.isDirectory()) await carregar(chave)
    else if (arq.isFile() && arq.name.endsWith('.svg')) fontes[chave] = await readFile(join(raiz,chave),'utf8')
  }
}
for (const pasta of ['corpo','roupa','cabeca','olhos','sobrancelhas','nariz','boca','barba','cabelo-frente','cabelo-tras','ajustes']) await carregar(pasta)
const codigo = 'export const catalogo = ' + JSON.stringify(catalogo) + '\nexport const fontes = ' + JSON.stringify(fontes) + '\n'
await writeFile(join(raiz,'camadas.mjs'), codigo, {flag:'wx'})
console.log('Mapa gerado com',Object.keys(fontes).length,'camadas.')
