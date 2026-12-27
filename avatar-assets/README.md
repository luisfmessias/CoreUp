# CoreUp • Avatares em SVG v2

Abra **coreup-provador.html** em um navegador com JavaScript para experimentar as peças, trocar cores, ampliar o rosto e exportar a composição em SVG, PNG ou a seleção em JSON. Funciona sem servidor e sem rede. O fundo e o círculo pertencem à interface. A exportação do avatar preserva a transparência e o enquadramento de 1024 × 1024.

## Substituição no projeto

1. Mantenha uma cópia do pacote anterior. Troque o conjunto inteiro de pastas de arte de uma vez. A base antiga tinha preenchimento contínuo no vão dos braços. Misturar corpo, mangas ou cabeça de versões diferentes compromete o encaixe.
2. Copie as pastas de arte, inclusive **ajustes**, e **catalogo.json** para a mesma raiz dos assets. Os 40 caminhos SVG do pacote anterior existem aqui. Os desenhos foram refeitos. Atualize o cache e remova listas fixas de opções na interface.
3. Leia as opções de `bases.m` e `bases.f` no catálogo. Cada opção tem `id`, `nome` e `arquivo`. Para os cortes com volume posterior, `tras` aponta para o segundo SVG. Prefira os caminhos do JSON, pois alguns cortes são compartilhados. Cabelo e barba aceitam `null` para desativar.
4. Ao trocar de gênero, carregue uma das escolhas iniciais compatíveis e mantenha apenas as opções que aparecem também na nova lista. O provador mantém uma seleção separada por gênero. A coleção cobre a base atlética em pose relaxada, uma por gênero.
5. Não use as imagens do provador como arquivos de produção. Os SVGs individuais e o montador já estão prontos para integração. A página incorpora uma cópia da coleção e pode ficar fora do aplicativo.

## Conteúdo

| Categoria | Opções |
| --- | --- |
| Corpo | Atlético e atlética, pose relaxada |
| Roupas | 30 masculinas e 30 femininas |
| Cortes | 27 por gênero, com 14 compartilhados e 13 exclusivos por gênero |
| Cabeça | 16 formatos por gênero |
| Olhos, sobrancelhas e nariz | 15 de cada |
| Bocas e barbas | 16 de cada |
| Ajustes de barba | 120 encaixes, selecionados automaticamente para 8 estilos em 15 rostos além do oval |

São 354 arquivos SVG. Os 40 cortes diferentes usam 40 camadas dianteiras e 23 traseiras. Os ajustes de mandíbula são variações técnicas. A lista de barbas na interface deve ter 16 opções e o botão para removê-la.

## Montagem

O arquivo **montador.mjs** funciona sem dependências. A função `caminhos(catalogo, escolha)` devolve os caminhos em ordem de pintura. `compor(catalogo, escolha, fontes)` usa um mapa de caminhos para texto SVG e devolve o SVG completo. `montar` faz a mesma composição com uma função assíncrona de leitura. As funções recebem apenas os SVGs confiáveis deste pacote.

Ordem a partir do fundo

1. Cabelo de trás, quando houver
2. Corpo
3. Roupa, incluindo o cós para tops e croppeds
4. Cabeça
5. Barba, caso selecionada
6. Olhos, sobrancelhas, nariz e boca
7. Cabelo da frente

A barba de rosto oval está em `barba/m/`. Para os outros formatos, procure `ajustesBarba[rosto]?.[barba]` antes de usar o caminho padrão. O montador faz essa seleção. Ele resolve as cores no XML e diferencia os identificadores dos recortes de tecido para permitir diversas miniaturas no mesmo documento.

### Exemplo local em JavaScript

Extraia o pacote e rode `node validar.mjs` para verificar as referências. Para gerar um mapa de strings a partir dos arquivos individuais, use `node gerar-mapa.mjs`. O script cria um novo arquivo sem substituir mapas existentes.

```js
import { catalogo, fontes } from './camadas.mjs'
import { inicial, compor } from './montador.mjs'

const escolha = inicial(catalogo, 'm')
escolha.roupa = 'regata'
escolha.cabelo = 'topete'
escolha.rosto = 'angular'
escolha.barba = 'curta'
escolha.corRoupa = '#317361'
const xml = compor(catalogo, escolha, fontes)
```

Use o XML diretamente em um componente que renderize SVG. Em um app com `react-native-svg`, um ponto de partida é `<SvgXml xml={xml} width={280} height={280} />`. Na web, também é possível servir as pastas como arquivos estáticos e buscar somente as camadas ativas.

```js
import { inicial, montar } from './montador.mjs'

const raiz = '/avatar-assets/'
const carregar = async (nome) => {
  const r = await fetch(raiz + nome)
  if (!r.ok) throw new Error('Falha ao carregar ' + nome)
  return r.text()
}
const catalogo = JSON.parse(await carregar('catalogo.json'))
const escolha = inicial(catalogo, 'f')
const xml = await montar(catalogo, escolha, carregar)
```

Para uma seleção restaurada de JSON, use `genero`, `roupa`, `cabelo`, `rosto`, `olhos`, `sobrancelhas`, `nariz`, `boca`, `barba`, `pele`, `corCabelo` e `corRoupa`. Salve as cores no formato `#RRGGBB`. Use IDs existentes no catálogo e ignore conteúdo SVG externo.

## Cores e enquadramento

As camadas têm fundo transparente, contorno escuro, centro em x = 512 e corte inferior em y = 963. O cabelo inclui brilhos neutros discretos. A pele, o cabelo, as sobrancelhas, a barba e a roupa usam as famílias de variáveis CSS `--skin-`, `--hair-` e `--clothing-`, com os sufixos `base`, `shadow` e `deep`. Os tons padrão são `#C8C8C8`, `#9A9A9A` e `#7A7A7A`. O contorno é `#2E2E2E`. Use `paleta(escolha)` ou o montador para resolver as sombras. Preserve os grupos, transformações, opacidades e os recortes `defs/clipPath` ao importar ou otimizar.

Todos os arquivos usam `viewBox="0 0 1024 1024"`. Empilhe as camadas no mesmo quadrado, sem aplicar escala, deslocamento, margens ou recortes por peça. Aplique a janela de visualização apenas ao SVG completo. O provador usa `105 0 814 963` na prévia vertical e `216 -30 592 592` na miniatura circular. Para exportar, mantenha o quadrado original.

As verificações locais cobrem os arquivos e a composição. O funcionamento do fluxo de edição e salvamento no aplicativo depende da integração do projeto.
