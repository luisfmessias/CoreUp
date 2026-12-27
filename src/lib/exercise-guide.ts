import { normalizeText } from "@/lib/text";
import type { Exercise } from "@/types/fitness";

export type ExerciseGuide = {
  // Família do movimento: o gerador usa para não repetir variações do mesmo exercício no mesmo dia.
  movement: string;
  compound: boolean;
  timed: boolean;
  secondary: string[];
  steps: string[];
  mistakes: string[];
};

type Rule = {
  movement: string;
  match: RegExp;
  group?: string;
  compound?: boolean;
  timed?: boolean;
  secondary: string[];
  steps: string[];
  mistakes: string[];
};

const breathe = "Solte o ar no esforço e puxe o ar na volta.";

// A ordem importa: vale a primeira regra que combina com o nome (sem acento e em minúsculas).
const rules: Rule[] = [
  // Peito
  {
    movement: "supino-fechado",
    match: /supino fechado/,
    compound: true,
    secondary: ["Peito", "Ombros"],
    steps: [
      "Deite no banco com os pés firmes no chão e segure a barra na largura dos ombros.",
      "Desça a barra até a parte baixa do peito com os cotovelos perto do corpo.",
      `Empurre até quase estender os cotovelos. ${breathe}`
    ],
    mistakes: ["Fechar demais as mãos, o que força os punhos.", "Abrir os cotovelos e tirar o trabalho do tríceps."]
  },
  {
    movement: "supino-inclinado",
    match: /supino inclinado/,
    compound: true,
    secondary: ["Ombros", "Tríceps"],
    steps: [
      "Ajuste o banco entre 30° e 45° e apoie bem as costas e os pés.",
      "Junte as escápulas e desça a carga até a parte alta do peito.",
      `Empurre para cima sem tirar as costas do apoio. ${breathe}`
    ],
    mistakes: ["Inclinar demais o banco, o que transfere o esforço para os ombros.", "Quicar a carga no peito."]
  },
  {
    movement: "supino-declinado",
    match: /supino declinado/,
    compound: true,
    secondary: ["Tríceps", "Ombros"],
    steps: [
      "Prenda bem os pés no banco declinado e junte as escápulas.",
      "Desça a carga até a parte baixa do peito, com controle.",
      `Empurre até quase estender os cotovelos. ${breathe}`
    ],
    mistakes: ["Usar muita carga sem alguém para ajudar.", "Descer a carga na direção do pescoço."]
  },
  {
    movement: "supino-reto",
    match: /supino|chest press/,
    compound: true,
    secondary: ["Tríceps", "Ombros"],
    steps: [
      "Apoie cabeça, costas e quadril, com os pés firmes no chão e as escápulas juntas.",
      "Desça a carga até a linha do meio do peito, com os cotovelos a cerca de 45° do tronco.",
      `Empurre até quase estender os cotovelos. ${breathe}`
    ],
    mistakes: ["Tirar o quadril do banco para empurrar mais carga.", "Abrir os cotovelos em 90°, o que sobrecarrega os ombros."]
  },
  {
    movement: "svend-press",
    match: /svend/,
    secondary: ["Ombros", "Tríceps"],
    steps: [
      "Em pé, aperte a anilha entre as mãos na altura do peito.",
      "Estenda os braços à frente sem parar de apertar a anilha.",
      "Volte devagar até o peito, mantendo a pressão."
    ],
    mistakes: ["Relaxar a pressão entre as mãos.", "Inclinar o tronco para trás."]
  },
  {
    movement: "crucifixo-inverso",
    match: /crucifixo inverso/,
    secondary: ["Costas"],
    steps: [
      "Deixe o tronco inclinado à frente ou apoiado, com a coluna neutra.",
      "Abra os braços para os lados com os cotovelos levemente flexionados.",
      "Aperte a parte de trás dos ombros no topo e volte devagar."
    ],
    mistakes: ["Usar impulso do tronco.", "Encolher os ombros em direção às orelhas."]
  },
  {
    movement: "crucifixo",
    match: /crucifixo|crossover|peck deck/,
    secondary: ["Ombros"],
    steps: [
      "Junte as escápulas e mantenha os cotovelos levemente flexionados.",
      "Abra os braços até sentir o peito alongar, sem dor nos ombros.",
      "Feche os braços como em um abraço e aperte o peito por um instante."
    ],
    mistakes: ["Dobrar e estender os cotovelos, virando um supino.", "Descer além do confortável para os ombros."]
  },
  {
    movement: "flexao",
    match: /^flexao (tradicional|inclinada|declinada|diamante|explosiva|arqueiro|com)/,
    compound: true,
    secondary: ["Tríceps", "Ombros", "Abdômen"],
    steps: [
      "Apoie as mãos um pouco além da largura dos ombros e alinhe cabeça, quadril e pés.",
      "Contraia o abdômen e desça o peito em direção ao chão.",
      `Empurre o chão até estender os braços. ${breathe}`
    ],
    mistakes: ["Deixar o quadril cair ou subir demais.", "Descer só metade do movimento."]
  },
  {
    movement: "pullover",
    match: /pullover/,
    secondary: ["Costas", "Tríceps"],
    steps: [
      "Mantenha os cotovelos levemente flexionados e fixos durante todo o movimento.",
      "Leve a carga para trás ou para cima até sentir alongar, sem arquear a lombar.",
      "Volte puxando com as costas e o peito, sem dobrar os cotovelos."
    ],
    mistakes: ["Arquear a lombar para ganhar amplitude.", "Transformar o movimento em extensão de tríceps."]
  },
  // Costas
  {
    movement: "puxada-vertical",
    match: /^barra fixa/,
    compound: true,
    secondary: ["Bíceps", "Antebraço", "Abdômen"],
    steps: [
      "Segure a barra com firmeza e comece com os braços estendidos.",
      "Desça os ombros e puxe o peito em direção à barra, levando os cotovelos para baixo.",
      `Desça devagar até estender os braços. ${breathe}`
    ],
    mistakes: ["Balançar o corpo para subir.", "Não estender os braços na descida."]
  },
  {
    movement: "puxada-vertical",
    match: /puxada|pulldown/,
    compound: true,
    secondary: ["Bíceps", "Antebraço"],
    steps: [
      "Trave as coxas no apoio e segure a barra com o peito aberto.",
      "Puxe a barra em direção ao alto do peito, levando os cotovelos para baixo.",
      "Volte devagar até sentir as costas alongarem."
    ],
    mistakes: ["Jogar o tronco para trás para puxar mais carga.", "Puxar só com os braços, sem descer os ombros."]
  },
  {
    movement: "remada-alta",
    match: /remada alta com barra/,
    secondary: ["Costas", "Bíceps"],
    steps: [
      "Em pé, segure a barra com as mãos na largura dos ombros.",
      "Puxe a barra rente ao corpo até a altura do peito, com os cotovelos guiando.",
      "Desça devagar até estender os braços."
    ],
    mistakes: ["Subir os cotovelos acima dos ombros, o que pode irritar a articulação.", "Usar impulso do quadril."]
  },
  {
    movement: "remada-inclinada",
    match: /remada (curvada|cavalinho|unilateral com halter|com peito|invertida)/,
    compound: true,
    secondary: ["Bíceps", "Ombros", "Antebraço"],
    steps: [
      "Posicione o tronco firme, com a coluna neutra e o abdômen contraído.",
      "Puxe levando os cotovelos para trás, perto do corpo, e junte as escápulas.",
      "Volte com controle até estender os braços."
    ],
    mistakes: ["Arredondar as costas.", "Subir o tronco a cada repetição para ajudar na carga."]
  },
  {
    movement: "remada-sentada",
    match: /remada/,
    compound: true,
    secondary: ["Bíceps", "Ombros", "Antebraço"],
    steps: [
      "Ajuste o apoio e sente com a coluna neutra e o peito aberto.",
      "Puxe em direção ao abdômen e junte as escápulas no final.",
      "Volte devagar, deixando as costas alongarem sem curvar a lombar."
    ],
    mistakes: ["Balançar o tronco para frente e para trás.", "Encolher os ombros durante a puxada."]
  },
  {
    movement: "levantamento-romeno",
    match: /romeno|stiff/,
    compound: true,
    secondary: ["Glúteos", "Costas"],
    steps: [
      "Em pé, segure a carga à frente das coxas com os joelhos levemente flexionados.",
      "Leve o quadril para trás e desça a carga rente às pernas, com a coluna neutra.",
      "Ao sentir o posterior alongar, contraia os glúteos e volte a ficar em pé."
    ],
    mistakes: ["Arredondar a lombar.", "Dobrar demais os joelhos e virar um agachamento."]
  },
  {
    movement: "levantamento-terra",
    match: /levantamento terra|rack pull/,
    compound: true,
    secondary: ["Glúteos", "Posterior de Coxa", "Quadríceps", "Antebraço"],
    steps: [
      "Aproxime a barra das canelas, segure firme e deixe a coluna neutra.",
      "Contraia o abdômen e empurre o chão, subindo quadril e ombros juntos.",
      "Finalize em pé, sem jogar o tronco para trás, e desça com controle."
    ],
    mistakes: ["Começar com as costas curvadas.", "Deixar a barra se afastar do corpo."]
  },
  {
    movement: "extensao-lombar",
    match: /extensao (lombar|de quadril)/,
    secondary: ["Glúteos", "Posterior de Coxa"],
    steps: [
      "Ajuste o apoio logo abaixo do quadril e trave os pés.",
      "Desça o tronco com a coluna neutra.",
      "Suba contraindo os glúteos até alinhar o corpo, sem passar do ponto."
    ],
    mistakes: ["Estender demais a coluna no topo.", "Fazer o movimento com impulso."]
  },
  // Ombros
  {
    movement: "desenvolvimento",
    match: /desenvolvimento|landmine/,
    compound: true,
    secondary: ["Tríceps", "Abdômen"],
    steps: [
      "Posicione a carga na altura dos ombros, com os punhos alinhados aos cotovelos.",
      "Contraia o abdômen e empurre para cima até quase estender os cotovelos.",
      `Desça com controle até a altura do queixo. ${breathe}`
    ],
    mistakes: ["Arquear a lombar para empurrar.", "Usar as pernas para dar impulso."]
  },
  {
    movement: "elevacao-lateral",
    match: /elevacao lateral/,
    secondary: ["Costas"],
    steps: [
      "Deixe os cotovelos levemente flexionados e os ombros longe das orelhas.",
      "Eleve os braços para os lados até a altura dos ombros.",
      "Desça devagar, sem deixar a carga cair."
    ],
    mistakes: ["Balançar o corpo para subir a carga.", "Passar da altura dos ombros encolhendo o pescoço."]
  },
  {
    movement: "elevacao-frontal",
    match: /elevacao frontal/,
    secondary: ["Peito"],
    steps: [
      "Em pé, com o abdômen contraído, segure a carga à frente das coxas.",
      "Eleve os braços à frente até a altura dos ombros.",
      "Desça devagar, mantendo o tronco parado."
    ],
    mistakes: ["Inclinar o tronco para trás.", "Usar carga alta demais e perder o controle."]
  },
  {
    movement: "face-pull",
    match: /face pull|y raise|cuban/,
    secondary: ["Costas"],
    steps: [
      "Comece com os ombros baixos e uma carga leve.",
      "Conduza o movimento com os cotovelos, abrindo os braços e girando os ombros para fora.",
      "Segure um instante no final e volte devagar."
    ],
    mistakes: ["Usar carga alta e compensar com a lombar.", "Encolher os ombros."]
  },
  // Antebraço (antes das roscas de bíceps)
  {
    movement: "punho",
    match: /rosca punho|rolo de punho/,
    secondary: [],
    steps: [
      "Apoie os antebraços e deixe só as mãos para fora do apoio.",
      "Mova apenas os punhos, em amplitude completa.",
      "Volte devagar e repita sem tirar os antebraços do apoio."
    ],
    mistakes: ["Mexer os cotovelos.", "Usar carga que impede o movimento completo."]
  },
  {
    movement: "rotacao-antebraco",
    match: /(pronacao|supinacao) de antebraco/,
    secondary: ["Bíceps"],
    steps: [
      "Deixe o cotovelo flexionado em 90° e colado ao corpo.",
      "Gire o antebraço devagar, sem mexer o ombro.",
      "Volte com controle à posição inicial."
    ],
    mistakes: ["Girar o ombro junto.", "Fazer rápido demais."]
  },
  {
    movement: "pegada",
    match: /pegada em pinca|hand grip|suspensao|hammer hold|plate hold/,
    timed: true,
    secondary: ["Ombros"],
    steps: [
      "Segure com firmeza, com os ombros baixos e o corpo estável.",
      "Mantenha a força pelo tempo previsto, respirando normalmente.",
      "Solte com controle antes de perder a pegada."
    ],
    mistakes: ["Prender a respiração.", "Continuar depois de sentir dor no punho."]
  },
  {
    movement: "carregamento",
    match: /farmer walk|carry/,
    timed: true,
    compound: true,
    secondary: ["Antebraço", "Abdômen", "Ombros"],
    steps: [
      "Pegue a carga com a coluna neutra e fique em pé, com o peito aberto.",
      "Caminhe com passos curtos e firmes, sem balançar o tronco.",
      "Pare e apoie a carga no chão dobrando os joelhos."
    ],
    mistakes: ["Inclinar o tronco para um dos lados.", "Dar passos longos e perder a estabilidade."]
  },
  // Bíceps
  {
    movement: "rosca-martelo",
    match: /rosca (martelo|inversa|zottman)/,
    secondary: ["Antebraço"],
    steps: [
      "Em pé, deixe os cotovelos colados ao corpo e o abdômen contraído.",
      "Flexione os cotovelos sem girar nem balançar o tronco.",
      "Desça devagar até quase estender os braços."
    ],
    mistakes: ["Levar os cotovelos para frente.", "Usar impulso do quadril."]
  },
  {
    movement: "rosca-apoiada",
    match: /rosca (scott|spider|concentrada)/,
    secondary: ["Antebraço"],
    steps: [
      "Apoie bem o braço para o cotovelo não se mover.",
      "Suba a carga apertando o bíceps no topo.",
      "Desça devagar até quase estender o cotovelo."
    ],
    mistakes: ["Soltar a carga na descida.", "Tirar o braço do apoio."]
  },
  {
    movement: "rosca",
    match: /rosca/,
    secondary: ["Antebraço"],
    steps: [
      "Fique com o tronco firme e os cotovelos perto do corpo.",
      "Flexione os cotovelos até contrair bem o bíceps.",
      "Desça em cerca de dois segundos, até quase estender os braços."
    ],
    mistakes: ["Balançar o tronco para subir a carga.", "Encurtar a descida."]
  },
  // Tríceps
  {
    movement: "mergulho",
    match: /mergulho|triceps banco/,
    compound: true,
    secondary: ["Peito", "Ombros"],
    steps: [
      "Apoie as mãos com firmeza e deixe os ombros longe das orelhas.",
      "Desça flexionando os cotovelos até cerca de 90°.",
      `Empurre até estender os braços. ${breathe}`
    ],
    mistakes: ["Descer demais e forçar os ombros.", "Abrir os cotovelos para os lados."]
  },
  {
    movement: "triceps-acima",
    match: /frances|acima da cabeca/,
    group: "Tríceps",
    secondary: ["Ombros"],
    steps: [
      "Leve a carga acima da cabeça, com os cotovelos apontados para frente.",
      "Dobre os cotovelos e desça a carga atrás da cabeça.",
      "Estenda os braços sem mexer os ombros."
    ],
    mistakes: ["Abrir os cotovelos.", "Arquear a lombar."]
  },
  {
    movement: "triceps-testa",
    match: /testa|deitado unilateral/,
    group: "Tríceps",
    secondary: ["Ombros"],
    steps: [
      "Deite no banco e segure a carga acima dos ombros.",
      "Dobre só os cotovelos e desça a carga em direção à testa.",
      "Estenda os braços sem mexer a parte de cima."
    ],
    mistakes: ["Mover os ombros junto.", "Descer rápido demais perto do rosto."]
  },
  {
    movement: "triceps-coice",
    match: /triceps coice/,
    secondary: ["Ombros"],
    steps: [
      "Incline o tronco e deixe o braço paralelo ao chão, colado ao corpo.",
      "Estenda o cotovelo até o braço ficar reto.",
      "Volte devagar, mantendo o cotovelo no mesmo lugar."
    ],
    mistakes: ["Deixar o cotovelo cair.", "Usar impulso do ombro."]
  },
  {
    movement: "triceps-polia",
    match: /triceps/,
    secondary: ["Antebraço"],
    steps: [
      "Fique de frente para a polia, com os cotovelos colados ao corpo.",
      "Estenda os braços para baixo até contrair bem o tríceps.",
      "Volte devagar até cerca de 90°, sem mexer os cotovelos."
    ],
    mistakes: ["Afastar os cotovelos do corpo.", "Jogar o peso do tronco sobre a barra."]
  },
  // Pernas
  {
    movement: "agachamento-salto",
    match: /agachamento com salto/,
    timed: true,
    compound: true,
    secondary: ["Quadríceps", "Glúteos", "Panturrilhas"],
    steps: [
      "Agache até a metade, com o peito aberto e o peso no meio dos pés.",
      "Salte estendendo quadril e joelhos.",
      "Aterrisse suave, já amortecendo com os joelhos flexionados."
    ],
    mistakes: ["Cair com as pernas esticadas.", "Deixar os joelhos entrarem para dentro."]
  },
  {
    movement: "wall-sit",
    match: /wall sit/,
    timed: true,
    secondary: ["Glúteos", "Abdômen"],
    steps: [
      "Encoste as costas na parede e desça até as coxas ficarem quase paralelas ao chão.",
      "Mantenha os joelhos alinhados aos tornozelos.",
      "Segure pelo tempo previsto, respirando normalmente."
    ],
    mistakes: ["Apoiar as mãos nas coxas.", "Prender a respiração."]
  },
  {
    movement: "agachamento-unilateral",
    match: /bulgar|unilateral assistido|agachamento unilateral|pistol|step up/,
    compound: true,
    secondary: ["Glúteos", "Posterior de Coxa", "Abdômen"],
    steps: [
      "Coloque o peso na perna da frente, ou na perna de apoio, com o pé inteiro no chão.",
      "Desça com controle, mantendo o joelho alinhado ao pé.",
      "Empurre o chão para subir, sem impulso da outra perna."
    ],
    mistakes: ["Deixar o joelho cair para dentro.", "Perder o equilíbrio por descer rápido demais."]
  },
  {
    movement: "afundo",
    match: /afundo|passada/,
    compound: true,
    secondary: ["Glúteos", "Posterior de Coxa", "Abdômen"],
    steps: [
      "Dê um passo firme e mantenha o tronco reto.",
      "Desça até os dois joelhos ficarem perto de 90°.",
      "Empurre com o calcanhar da frente para voltar ou avançar."
    ],
    mistakes: ["Dar um passo curto demais.", "Bater o joelho de trás no chão."]
  },
  {
    movement: "leg-press",
    match: /^leg press/,
    compound: true,
    secondary: ["Glúteos", "Posterior de Coxa"],
    steps: [
      "Apoie as costas e o quadril por inteiro e os pés na largura dos ombros.",
      "Desça a plataforma até onde o quadril não sair do apoio.",
      "Empurre com o pé inteiro, sem travar os joelhos no final."
    ],
    mistakes: ["Tirar o quadril do banco.", "Travar os joelhos com carga."]
  },
  {
    movement: "agachamento-maquina",
    match: /^hack squat|agachamento hack/,
    compound: true,
    secondary: ["Glúteos", "Posterior de Coxa"],
    steps: [
      "Posicione os pés um pouco à frente e apoie bem as costas ou a barra.",
      "Desça com controle até onde conseguir manter o quadril estável.",
      `Empurre com o pé inteiro para subir. ${breathe}`
    ],
    mistakes: ["Descer rápido demais.", "Deixar os joelhos entrarem para dentro."]
  },
  {
    movement: "agachamento",
    match: /agachamento|squat/,
    compound: true,
    secondary: ["Glúteos", "Posterior de Coxa", "Abdômen"],
    steps: [
      "Deixe os pés na largura dos ombros, com as pontas levemente para fora.",
      "Contraia o abdômen e desça levando o quadril para trás e para baixo.",
      `Suba empurrando o chão com o pé inteiro. ${breathe}`
    ],
    mistakes: ["Tirar os calcanhares do chão.", "Deixar os joelhos entrarem ou a coluna curvar."]
  },
  {
    movement: "extensora",
    match: /extensora/,
    secondary: [],
    steps: [
      "Ajuste o banco para o joelho ficar alinhado ao eixo da máquina.",
      "Estenda os joelhos até contrair bem a coxa.",
      "Segure um instante e volte devagar."
    ],
    mistakes: ["Tirar o quadril do banco.", "Soltar a carga na descida."]
  },
  {
    movement: "flexora",
    match: /flexora|nordic|flexao nordica|glute ham/,
    secondary: ["Panturrilhas", "Glúteos"],
    steps: [
      "Trave as pernas ou os pés no apoio e contraia o abdômen.",
      "Trabalhe só a dobra dos joelhos, sem mexer o quadril.",
      "Controle bem a volta, que é a parte mais importante."
    ],
    mistakes: ["Levantar o quadril para ajudar.", "Fazer a volta rápido demais."]
  },
  {
    movement: "dobradica-quadril",
    match: /good morning|pull through|kettlebell swing/,
    compound: true,
    secondary: ["Glúteos", "Costas"],
    steps: [
      "Em pé, deixe os joelhos levemente flexionados e a coluna neutra.",
      "Leve o quadril para trás até sentir o posterior alongar.",
      "Volte contraindo os glúteos até ficar em pé."
    ],
    mistakes: ["Arredondar as costas.", "Agachar em vez de levar o quadril para trás."]
  },
  {
    movement: "hip-thrust",
    match: /hip thrust|ponte de gluteo|elevacao pelvica|frog pump/,
    compound: true,
    secondary: ["Posterior de Coxa", "Abdômen"],
    steps: [
      "Apoie as costas no banco ou no chão, com os pés firmes e perto do quadril.",
      "Suba o quadril apertando os glúteos até alinhar tronco e coxas.",
      "Segure um instante no topo e desça devagar."
    ],
    mistakes: ["Arquear a lombar no topo.", "Empurrar com a ponta dos pés."]
  },
  {
    movement: "abducao",
    match: /abducao|fire hydrant/,
    secondary: [],
    steps: [
      "Deixe o tronco e o quadril estáveis.",
      "Afaste a perna, ou os joelhos, contraindo a lateral do glúteo.",
      "Volte devagar, sem deixar a carga bater."
    ],
    mistakes: ["Girar o quadril para ganhar amplitude.", "Usar impulso."]
  },
  {
    movement: "coice-gluteo",
    match: /coice|donkey kick/,
    secondary: ["Posterior de Coxa"],
    steps: [
      "Apoie o corpo e contraia o abdômen para o quadril não girar.",
      "Leve a perna para trás apertando o glúteo.",
      "Volte devagar, sem relaxar o abdômen."
    ],
    mistakes: ["Arquear a lombar.", "Chutar com impulso."]
  },
  {
    movement: "tibial",
    match: /tibial/,
    secondary: [],
    steps: [
      "Deixe os calcanhares apoiados e as pernas quase estendidas.",
      "Puxe a ponta dos pés em direção às canelas.",
      "Desça devagar, sem deixar os pés caírem."
    ],
    mistakes: ["Dobrar os joelhos para ajudar.", "Fazer rápido demais."]
  },
  {
    movement: "panturrilha-sentado",
    match: /panturrilha sentado/,
    secondary: [],
    steps: [
      "Sente com a ponta dos pés no apoio e a carga sobre as coxas.",
      "Desça os calcanhares até sentir alongar.",
      "Suba o máximo que conseguir e segure um instante."
    ],
    mistakes: ["Fazer só metade da amplitude.", "Quicar no ponto mais baixo."]
  },
  {
    movement: "panturrilha",
    match: /panturrilha|calf raise|ponta dos pes/,
    secondary: [],
    steps: [
      "Apoie a ponta dos pés e mantenha o corpo alinhado.",
      "Desça os calcanhares até sentir alongar.",
      "Suba o máximo que conseguir e segure um instante."
    ],
    mistakes: ["Dobrar os joelhos para ajudar.", "Quicar no ponto mais baixo."]
  },
  // Abdômen
  {
    movement: "prancha",
    match: /prancha|hollow hold/,
    timed: true,
    secondary: ["Ombros", "Glúteos"],
    steps: [
      "Monte a posição com o corpo em linha reta e o abdômen contraído.",
      "Aperte os glúteos e mantenha o pescoço alinhado.",
      "Segure pelo tempo previsto, respirando normalmente."
    ],
    mistakes: ["Deixar o quadril cair.", "Prender a respiração."]
  },
  {
    movement: "elevacao-pernas",
    match: /elevacao de (pernas|joelhos)|crunch inverso|dragon flag|v-up|toe touch/,
    secondary: ["Quadríceps"],
    steps: [
      "Estabilize o tronco e contraia o abdômen antes de começar.",
      "Suba as pernas ou os joelhos enrolando o quadril.",
      "Desça devagar, sem deixar a lombar perder o apoio ou o corpo balançar."
    ],
    mistakes: ["Usar impulso das pernas.", "Arquear a lombar na descida."]
  },
  {
    movement: "antirrotacao",
    match: /pallof|dead bug/,
    secondary: ["Ombros", "Glúteos"],
    steps: [
      "Contraia o abdômen e mantenha a coluna neutra.",
      "Estenda os braços, ou braço e perna opostos, sem deixar o tronco girar.",
      "Volte devagar e repita, sempre com controle."
    ],
    mistakes: ["Deixar o tronco girar.", "Tirar a lombar da posição neutra."]
  },
  {
    movement: "rotacao-tronco",
    match: /russian|wood chop|bicicleta$/,
    group: "Abdômen",
    secondary: ["Ombros"],
    steps: [
      "Contraia o abdômen e alongue a coluna.",
      "Gire o tronco com controle, sem puxar com os braços.",
      "Volte devagar e repita para o outro lado."
    ],
    mistakes: ["Girar rápido demais.", "Curvar as costas."]
  },
  {
    movement: "roda-abdominal",
    match: /roda abdominal/,
    secondary: ["Ombros", "Costas"],
    steps: [
      "Ajoelhe, segure a roda e contraia abdômen e glúteos.",
      "Role para frente até onde conseguir manter a lombar neutra.",
      "Volte puxando com o abdômen."
    ],
    mistakes: ["Deixar a lombar afundar.", "Ir longe demais antes de ter força."]
  },
  {
    movement: "crunch",
    match: /crunch|sit up|abdominal/,
    group: "Abdômen",
    secondary: [],
    steps: [
      "Apoie a lombar e contraia o abdômen.",
      "Enrole o tronco, levando as costelas em direção ao quadril.",
      "Volte devagar, sem relaxar por completo."
    ],
    mistakes: ["Puxar o pescoço com as mãos.", "Subir com impulso."]
  },
  // Cardio
  {
    movement: "bicicleta",
    match: /bike|bicicleta/,
    group: "Cardio",
    timed: true,
    secondary: ["Quadríceps", "Glúteos", "Panturrilhas"],
    steps: [
      "Ajuste o banco para o joelho ficar quase estendido no ponto mais baixo.",
      "Comece leve por alguns minutos e aumente o ritmo aos poucos.",
      "Termine diminuindo o ritmo até a respiração voltar ao normal."
    ],
    mistakes: ["Usar o banco baixo demais.", "Começar forte sem aquecer."]
  },
  {
    movement: "corrida",
    match: /corrida|caminhada|sprint|shuttle/,
    timed: true,
    secondary: ["Quadríceps", "Panturrilhas", "Glúteos"],
    steps: [
      "Aqueça em ritmo leve por alguns minutos.",
      "Mantenha o tronco alto, os ombros soltos e passos curtos.",
      "Siga no ritmo previsto e diminua aos poucos no final."
    ],
    mistakes: ["Começar rápido demais.", "Segurar no apoio da esteira."]
  },
  {
    movement: "cardio-maquina",
    match: /remo|eliptico|escada/,
    group: "Cardio",
    timed: true,
    secondary: ["Quadríceps", "Glúteos", "Costas"],
    steps: [
      "Ajuste o aparelho e comece com intensidade baixa.",
      "Mantenha o tronco firme e um movimento contínuo.",
      "Diminua o ritmo nos últimos minutos."
    ],
    mistakes: ["Curvar as costas quando cansar.", "Apoiar o peso do corpo nos braços."]
  },
  {
    movement: "saltos",
    match: /corda|jumping|polichinelo|skater|saltos/,
    group: "Cardio",
    timed: true,
    secondary: ["Panturrilhas", "Ombros"],
    steps: [
      "Fique com os joelhos levemente flexionados e o abdômen firme.",
      "Salte baixo e aterrisse com a parte da frente dos pés.",
      "Mantenha um ritmo que você consiga sustentar."
    ],
    mistakes: ["Saltar alto demais.", "Aterrissar com as pernas esticadas."]
  },
  {
    movement: "burpee",
    match: /burpee|mountain climber|man maker|devil press/,
    timed: true,
    compound: true,
    secondary: ["Peito", "Ombros", "Quadríceps", "Abdômen"],
    steps: [
      "Agache, apoie as mãos e leve os pés para trás, mantendo o corpo alinhado.",
      "Faça o movimento no seu ritmo, sem perder a postura.",
      "Volte os pés para perto das mãos e levante com o abdômen contraído."
    ],
    mistakes: ["Deixar o quadril cair na prancha.", "Acelerar e perder a técnica."]
  },
  // Corpo inteiro
  {
    movement: "olimpico",
    match: /clean|snatch|push press|thruster/,
    compound: true,
    secondary: ["Ombros", "Quadríceps", "Glúteos", "Costas"],
    steps: [
      "Comece leve, com a coluna neutra e a carga perto do corpo.",
      "Gere força com as pernas e o quadril, em um movimento contínuo.",
      "Receba a carga com os joelhos flexionados e o abdômen firme."
    ],
    mistakes: ["Puxar só com os braços.", "Usar carga alta antes de dominar a técnica."]
  },
  {
    movement: "turkish",
    match: /turkish/,
    compound: true,
    secondary: ["Ombros", "Abdômen", "Glúteos"],
    steps: [
      "Deitado, estenda o braço com a carga e mantenha os olhos nela.",
      "Suba por etapas: cotovelo, mão, quadril, joelho e em pé.",
      "Volte pelas mesmas etapas, sem pressa."
    ],
    mistakes: ["Dobrar o cotovelo que segura a carga.", "Pular etapas."]
  },
  {
    movement: "condicionamento",
    match: /bear crawl|battle rope|slam/,
    timed: true,
    compound: true,
    secondary: ["Ombros", "Abdômen", "Costas"],
    steps: [
      "Fique com os joelhos flexionados, a coluna neutra e o abdômen contraído.",
      "Faça o movimento com ritmo constante e respiração controlada.",
      "Pare quando não conseguir mais manter a postura."
    ],
    mistakes: ["Curvar as costas.", "Prender a respiração."]
  }
];

const cache = new Map<string, ExerciseGuide>();

export function exerciseGuide(exercise: Pick<Exercise, "nome" | "grupoMuscular">): ExerciseGuide {
  const key = `${exercise.grupoMuscular}|${exercise.nome}`;
  const cached = cache.get(key);

  if (cached) {
    return cached;
  }

  const name = normalizeText(exercise.nome);
  const rule = rules.find((item) => (!item.group || item.group === exercise.grupoMuscular) && item.match.test(name));
  const guide: ExerciseGuide = {
    movement: rule?.movement ?? `outro-${name}`,
    compound: rule?.compound ?? false,
    timed: rule?.timed ?? exercise.grupoMuscular === "Cardio",
    secondary: (rule?.secondary ?? []).filter((group) => group !== exercise.grupoMuscular),
    steps: rule?.steps ?? [
      "Monte a posição inicial com a coluna neutra e o abdômen contraído.",
      "Faça o movimento completo, com controle na ida e na volta.",
      breathe
    ],
    mistakes: rule?.mistakes ?? ["Usar impulso.", "Encurtar o movimento."]
  };

  cache.set(key, guide);
  return guide;
}
