# Pedido de arte: camadas do avatar do CoreUp

Preciso das camadas de um avatar montável para um app de academia (CoreUp). O usuário monta o próprio boneco escolhendo gênero, tipo de corpo, pele, cabelo, partes do rosto, acessórios, roupa de academia e pose. O app empilha as camadas e pinta pele, cabelo e roupa na cor escolhida. Por isso as regras técnicas abaixo são obrigatórias: sem elas, as peças não encaixam.

## 1. Estilo

- Cartoon 2D estilizado, de app fitness moderno: contorno escuro uniforme (cerca de 6 px na tela de 1024), sombreado em 2 tons (cel shading), formas limpas.
- Boneco simpático e confiante, levemente estilizado (cabeça um pouco maior que o realista), da **cintura para cima**.
- Todos os arquivos no **mesmo estilo e mesma espessura de traço**, como se fossem do mesmo jogo.
- **Proibido:** marcas, logotipos, textos ou estampas de marcas reais (nada de Nike, Adidas, Under Armour, Gymshark etc.).
- **Sem nudez:** o corpo sem roupa é uma forma lisa de manequim, sem mamilos nem detalhes íntimos. Ele sempre fica coberto pela roupa no app.

## 2. Regras técnicas (obrigatórias)

1. **SVG com `viewBox="0 0 1024 1024"`**, fundo transparente (sem retângulo de fundo). Use só formas: `path`, `ellipse`, `circle`, `rect`, `line`, `polyline`, `polygon`, `g`, gradientes, `clipPath` e `mask`. **Arquivos com texto, imagem embutida (PNG/JPG dentro do SVG), script, `<style>`, `<use>`, filtros ou links externos são recusados** pelo app.
2. **Todo arquivo usa o quadro inteiro de 1024 × 1024**, com a peça **exatamente na posição em que fica no boneco montado**. Nunca recorte, centralize ou amplie a peça sozinha. Empilhando todos os arquivos de um boneco, ele aparece pronto.
3. **Mesma câmera e mesma posição em tudo.** Guia de posição na tela de 1024:
   - centro horizontal do boneco: x = 512
   - cabeça (sem cabelo): de y ≈ 60 (topo) até y ≈ 400 (queixo); olhos em y ≈ 220, nariz em y ≈ 260, boca em y ≈ 320
   - o cabelo pode subir até y ≈ 10
   - ombros começam em y ≈ 420
   - **corte reto na cintura em y ≈ 963** (nada abaixo disso)
   - a cabeça fica na mesma posição em todos os corpos e poses. Só o corpo muda de largura.
4. **Todas as variações são desenhadas por cima do mesmo boneco base.** Primeiro faça o boneco completo de cada corpo e pose; depois separe cada peça numa camada, sem mover nada.
5. **Complete o que fica escondido:** a cabeça por baixo do cabelo, o peito por baixo da roupa. Ao trocar de peça, essas áreas aparecem.
6. **Cada camada tem só o que é dela** (ver lista na seção 4).

## 3. Cores

**Pintadas pelo app, com variáveis CSS:** pele (corpo e cabeça), cabelo, barba, sobrancelha e roupas. O app troca as variáveis pela cor escolhida; o valor depois da vírgula é só o cinza de prévia.
- pele: `var(--skin-base, #C8C8C8)`, `var(--skin-shadow, #9A9A9A)`, `var(--skin-deep, #7A7A7A)`
- cabelo, barba e sobrancelha: `var(--hair-base, …)`, `var(--hair-shadow, …)`, `var(--hair-deep, …)`
- roupa: `var(--clothing-base, …)`, `var(--clothing-shadow, …)`, `var(--clothing-deep, …)`
- contorno: #2E2E2E fixo
- não use outras cores nessas peças (no máximo um brilho branco bem discreto).

**Nas cores finais (o app não pinta):**
- **Olhos:** branco do olho, íris castanho-escura, brilhinho branco.
- **Nariz e boca:** linhas e sombras em marrom-escuro **semitransparente** (#3A2418 com 35 a 60% de opacidade), para servir em qualquer tom de pele. Dentes brancos e língua rosa podem ser sólidos. Confira nos tons de pele mais escuros: a linha precisa continuar visível (traço mais grosso ou um brilho claro ajudam).
- **Acessórios:** nas cores reais (dourado ou prateado, cada um num arquivo).

## 4. O que cada camada contém

| Camada | Contém | NÃO contém |
| --- | --- | --- |
| corpo | pescoço completo, ombros, tronco, braços e mãos na pose | cabeça, roupa |
| cabeça | rosto liso, orelhas, mandíbula (pode ter o início do pescoço) | cabelo, olhos, sobrancelhas, nariz, boca |
| cabelo-frente | franja, topo e laterais na frente do rosto | nada atrás do corpo |
| cabelo-tras | parte que fica atrás da cabeça e do corpo (cabelo longo, rabo, coque baixo) | a frente |
| olhos | os dois olhos | sobrancelhas |
| barba | só a barba | **a área da boca precisa ficar transparente** |
| roupa | só o tecido **visível naquela pose**, com mangas e (em tops e cropped) o cós da legging na cintura | braços, pele, pescoço |

**Roupa por pose:** a roupa de cada pose é exatamente o que aparece do tecido. Na pose de braços cruzados, recorte a roupa onde os braços passam na frente do peito.

## 5. Pastas e nomes

Nomes em minúsculas, sem acento e sem espaço (use hífen). `{g}` é `m` (masculino) ou `f` (feminino).

```
corpo/{g}/{tipo-de-corpo}/{pose}.svg
roupa/{g}/{tipo-de-corpo}/{pose}/{peca}.svg
cabeca/{g}/{formato}.svg
cabelo-frente/{corte}.svg        (serve para os dois gêneros)
cabelo-frente/{g}/{corte}.svg    (só para um gênero)
cabelo-tras/...                  (mesma regra, mesmo nome do corte da frente)
olhos/{tipo}.svg   sobrancelhas/{tipo}.svg   nariz/{tipo}.svg   boca/{tipo}.svg
barba/m/{tipo}.svg
acessorios/{grupo}/{tipo}.svg
acessorios/{grupo}/{g}/{tipo-de-corpo}/{tipo}.svg   (quando muda com o corpo)
```

## 6. Lista completa

### Tipos de corpo (5 por gênero)
- **m:** `magro`, `atletico`, `musculoso`, `forte` (largo e encorpado), `plus` (acima do peso)
- **f:** `magra`, `atletica`, `musculosa`, `curvilinea`, `plus`

### Poses (3, para cada corpo)
- `relaxado`: braços soltos ao lado do corpo
- `bracos-cruzados`: braços cruzados na frente do peito
- `biceps`: os dois braços levantados mostrando o bíceps

### Formatos de rosto (cabeça, 4 por gênero)
`oval`, `redondo`, `quadrado`, `fino`

### Roupas de academia (para cada corpo e pose)
- **m (7):** `regata`, `regata-cavada`, `camiseta`, `camiseta-raglan`, `compressao-manga-longa`, `moletom-sem-manga` (com capuz), `jaqueta-ziper`
- **f (8):** `top-esportivo`, `top-alcas-cruzadas`, `regata`, `regata-nadador`, `cropped`, `camiseta`, `compressao-manga-longa`, `jaqueta-ziper`

### Cabelos (frente e, quando houver, trás)
- **Os dois gêneros:** `raspado`, `curto`, `cacheado`, `black-power`, `dreads`, `coque`
- **m:** `topete`, `lateral` (com risca), `degrade`, `medio-ondulado`
- **f:** `rabo-de-cavalo`, `coque-alto`, `longo-liso`, `longo-ondulado`, `chanel`, `joaozinho`, `trancas-box-braids`, `duas-trancas`

### Rosto (servem para os dois gêneros)
- **olhos (8):** `padrao`, `amendoado`, `redondo`, `sorrindo` (fechados, em arco), `focado`, `sonolento`, `com-cilios`, `piscando`
- **sobrancelhas (6):** `padrao`, `grossa`, `fina`, `arqueada`, `reta`, `determinada` (franzida)
- **nariz (6):** `padrao`, `pequeno`, `arredondado`, `largo`, `fino`, `empinado`
- **boca (8):** `padrao` (sorriso leve), `sorriso-aberto` (com dentes), `gargalhada`, `seria`, `de-lado`, `na-forca` (dentes cerrados), `surpresa`, `lingua-de-fora`
- **barba (só m, 6):** `por-fazer`, `curta`, `cheia`, `cavanhaque`, `bigode`, `lenhador` (longa)

### Acessórios
- `acessorios/brincos/`: `ponto-de-luz-dourado`, `ponto-de-luz-prateado`, `argola-dourada`, `argola-prateada`
- `acessorios/oculos/`: `redondo`, `quadrado`, `esportivo-escuro`
- `acessorios/cabeca/`: `faixa` (cinza), `fone-de-ouvido`
- `acessorios/colar/{g}/{tipo-de-corpo}/`: `corrente-dourada`, `corrente-prateada`, `pingente` (um por corpo, porque a largura do pescoço muda)

## 7. Ordem de entrega

**Fase 1 (para lançar)**
- m: corpos `magro`, `atletico`, `forte`; f: corpos `magra`, `atletica`, `curvilinea`
- poses `relaxado` e `bracos-cruzados`
- 5 roupas por gênero: m `regata`, `regata-cavada`, `camiseta`, `compressao-manga-longa`, `moletom-sem-manga`; f `top-esportivo`, `regata`, `cropped`, `camiseta`, `jaqueta-ziper`
- 2 formatos de rosto por gênero, 6 cabelos por gênero, 4 de cada parte do rosto, 3 barbas, brincos e óculos

**Fase 2 (variedade completa):** todo o resto da lista.

Antes de produzir tudo, entregue **um boneco completo da Fase 1** (1 corpo, 1 pose, 2 roupas, 2 cabelos) para validar o encaixe no app.
