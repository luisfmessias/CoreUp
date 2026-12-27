/* CoreUp · composição independente do framework. Os caminhos são relativos à raiz do kit. */
export function inicial(catalogo, genero = 'm') {
  const corpo = catalogo.bases[genero]
  if (!corpo) throw new Error('Gênero inválido')
  return {genero, ...corpo.inicial}
}

export function caminhos(catalogo, escolha) {
  const { genero, rosto, cabelo, roupa, barba } = escolha
  const base = catalogo.bases[genero]
  if (!base) throw new Error('Gênero inválido')
  const item = (lista, id) => {
    const achado = lista.find(registro => registro.id === id)
    if (!achado) throw new Error('Opção ausente no catálogo (' + id + ')')
    return achado
  }
  const corte = cabelo ? item(base.cabelos, cabelo) : null
  const pelos = genero === 'm' && barba
    ? catalogo.ajustesBarba[rosto]?.[barba] ?? item(catalogo.barbas, barba).arquivo
    : null
  return [
    corte?.tras, base.corpo, item(base.roupas, roupa).arquivo,
    item(base.rostos, rosto).arquivo, pelos,
    ...['olhos','sobrancelhas','nariz','boca'].map(k => item(catalogo[k], escolha[k]).arquivo),
    corte?.arquivo
  ].filter(Boolean)
}

export function paleta(escolha) {
  const saida = {}
  const entradas = {skin: escolha.pele, hair: escolha.corCabelo, clothing: escolha.corRoupa}
  for (const [nome,cor] of Object.entries(entradas)) {
    if (!/^#[0-9a-f]{6}$/i.test(cor)) throw new Error('Informe cores em #RRGGBB')
    const tom = (...fatores) => '#' + fatores.map((f,i) => {
      const canal = parseInt(cor.slice(1+2*i,3+2*i),16)
      return Math.round(canal*f).toString(16).padStart(2,'0')
    }).join('')
    saida[nome+'-base'] = cor
    saida[nome+'-shadow'] = nome === 'skin' ? tom(.84,.701,.654) : tom(.71,.694,.73)
    saida[nome+'-deep'] = nome === 'skin' ? tom(.611,.456,.44) : tom(.47,.45,.51)
  }
  return saida
}

let sequencia = 0
/** Use exclusivamente o conteúdo SVG confiável do kit. Retorna XML sem variáveis CSS. */
export function compor(catalogo, escolha, fontes, prefixo) {
  const cores = paleta(escolha)
  const instancia = String(prefixo ?? 'cu' + ++sequencia).replace(/[^a-z0-9_-]/gi,'')
  const partes = caminhos(catalogo, escolha).map(arquivo => {
    const conteudo = fontes[arquivo]
    if (!conteudo) throw new Error('Falta o arquivo ' + arquivo)
    return conteudo.trim().replace(/^<svg\b[^>]*>/,'').replace(/<\/svg>$/,'')
      .replace(/var\(--([a-z-]+),\s*(#[0-9a-fA-F]{6})\)/g, (_, chave, padrao) => cores[chave] ?? padrao)
      .replace(/cu2-cut-/g, instancia + '-cu2-cut-')
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">' + partes.join('') + '</svg>'
}

/** O leitor é injetável. Pode usar fetch, mapa estático do bundler ou arquivo local. */
export async function montar(catalogo, escolha, lerArquivo, prefixo) {
  const arquivos = await Promise.all(caminhos(catalogo,escolha).map(async chave => [chave, await lerArquivo(chave)]))
  return compor(catalogo, escolha, Object.fromEntries(arquivos), prefixo)
}
