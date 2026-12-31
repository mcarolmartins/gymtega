export type Caption = readonly [line: string, parodyTitle: string, personalized?: boolean];

export const captions: readonly Caption[] = [
  ['Regra número um: nunca mude o combinado. Hoje é perna.', 'Carga Explosiva de Whey'],
  ['A encomenda é frágil. A desculpa pro treino nem chegou inteira.', 'Carga Explosiva: Entrega de Anilhas'],
  ['Levo a carga sem abrir o pacote. O whey eu confiro.', 'Carga Explosiva: Pacote de Proteína'],
  ['A entrega é no chão. Desce a barra sem arremessar.', 'Carga Explosiva: Frete Terra'],
  ['Proibido passageiro. Alguém avisa isso ao cara pendurado na minha barra.', 'Carga Explosiva: Lotação na Barra'],
  ['Enfrentei um tubarão de 23 metros e você tá com medo do agachamento?', 'Mega-Agachamento', true],
  ['O tubarão dá a volta no barco. Eu dou a volta no supino até vagar.', 'Megatubarão: Cerco ao Supino'],
  ['Saí da fossa oceânica. Sair do fundo do agachamento é a mesma ideia.', 'Megatubarão: Agachamento Abissal'],
  ['Vi uma barbatana na piscina. Bati meu recorde até a borda.', 'Megatubarão: Raia Reservada'],
  ['Me disseram pra remar sem fazer barulho. O tubarão pode esperar até eu acabar a série.', 'Megatubarão: Remada de Alto-Mar'],
  ['Se o coração desacelerar, eu apago. Finalmente uma justificativa pro burpee.', 'Adrenalina: Protocolo Burpee'],
  ['Preciso de adrenalina. O pessoal que joga a barra no chão já resolveu.', 'Adrenalina: Impacto no Piso'],
  ['Meu coração é elétrico. Se eu remar mais dez minutos, carrego até o celular.', 'Adrenalina 2: Alta Voltagem no Remo'],
  ['O veneno era pra me parar. Podia ter sido só a escada depois de perna.', 'Adrenalina: Veneno na Panturrilha'],
  ['Se eu parar, acabou. Por isso o cronômetro do descanso fica comigo.', 'Adrenalina: Descanso Sob Suspeita'],
  ['Vieram mexer na colmeia. Tinham deixado as anilhas espalhadas também.', 'Beekeeper: Operação Colmeia de Ferro'],
  ['Me ofereceram whey por telefone. A abelha-rainha mandou bloquear o número.', 'Beekeeper: Golpe do Whey'],
  ['Na colmeia eu uso luvas. Na academia, o mel já dá pegada.', 'Beekeeper: Pegada de Mel'],
  ['Tem oito mil abelhas atrás de mim. O relógio chamou de caminhada leve.', 'Beekeeper: Fuga na Esteira', true],
  ['A colmeia trabalha em equipe. Aqui a equipe é você e quem segura a barra.', 'Beekeeper: Operação Parceiro de Série'],
  ['A família toda veio treinar. A discussão agora é quem ficou com o único banco.', 'Velozes e Furiosos: Família no Supino'],
  ['Meteram nitro no carro. Na esteira eu só pedi a inclinação dois.', 'Velozes e Furiosos: Nitro na Esteira'],
  ['Dirigi um carro no gelo. Escorreguei mesmo foi no vestiário.', 'Velozes e Furiosos: Derrapagem no Vestiário', true],
  ['A família arrastou um cofre pelo Rio. Eu arrasto o trenó e ainda pago mensalidade.', 'Velozes e Furiosos: Trenó do Rio'],
  ['Corri um quarto de milha em menos tempo do que levei pra escolher a música.', 'Velozes e Furiosos: Descanso em Ponto Morto'],
  ['A missão era em equipe. O rádio calou quando eu pedi ajuda pra desmontar a barra.', 'Os Mercenários: Resgate das Anilhas'],
  ['A ordem era saltar do avião. A caixa do funcional pareceu mais alta.', 'Os Mercenários: Circuito de Extração'],
  ['Levei uma faca pra missão. Era pra cortar a banana do pré-treino.', 'Os Mercenários: Lâmina de Pré-Treino'],
  ['O plano de fuga era curto. Ninguém mencionou a escada depois do leg press.', 'Os Mercenários: Rota do Leg Press', true],
  ['A equipe entrou em formação. Três no banco, dois olhando o celular.', 'Os Mercenários: Cerco ao Banco'],
  ['Tratei o supino como um serviço limpo. Quando saí, a barra já tava vazia.', 'O Mecânico: Serviço Limpo no Supino'],
  ['Me contrataram pra fazer parecer acidente. Até a falha no bíceps foi planejada.', 'O Mecânico: Falha Calculada'],
  ['Deixei tudo no lugar. A cena do treino não vai dar trabalho pra perícia.', 'O Mecânico: Anilhas sem Vestígios'],
  ['O diamante sumiu em Londres. Aqui sumiu um dos halteres de oito. De novo.', 'Snatch: O Halter Roubado'],
  ['A luta era clandestina. O gemido no leg press anunciou pra rua inteira.', 'Snatch: Aposta no Leg Press'],
  ['O cachorro engoliu o diamante. Agora só falta explicar onde foi parar o scoop.', 'Snatch: O Scoop Perdido'],
  ['Escoltei um carro-forte. Meu cadeado de academia abre com um puxão.', 'Infiltrado: Cofre do Vestiário'],
  ['Todo mundo de olho no carro-forte. Eu só vim ver se guardaram as anilhas.', 'Infiltrado: Comboio de Anilhas'],
  ['Vesti o uniforme pra passar despercebido. Erro meu: levei a garrafa que apita.', 'Infiltrado: Garrafa Sob Disfarce'],
  ['Decorei o código inteiro. A senha do armário, claro, ficou no celular trancado lá dentro.', 'Código de Segurança: Armário Blindado'],
  ['A cidade inteira atrás do código. Eu teria começado pelo papel grudado no cadeado.', 'Código de Segurança: Senha do Vestiário'],
  ['Fiz pose de agente secreto. O disfarce durou até eu pedir ajuda pra regular o banco.', 'A Espiã que Sabia Demais: Banco Sob Disfarce'],
  ['Derrubei o rastreador no chão. Agora ele contabiliza passos de quem tá varrendo.', 'A Espiã que Sabia Demais: Operação Passômetro'],
  ['A equipe levou ouro de Veneza. Eu mal trouxe três anilhas sem fazer barulho.', 'Um Treino à Italiana: Roubo de Anilhas'],
  ['Fugi num Mini Cooper. Difícil mesmo é estacionar o carrinho de halteres.', 'Uma Saída à Italiana de Halteres'],
  ['Cavei um túnel pra chegar ao banco. Já tinha um cara perguntando se podia revezar.', 'Efeito Dominó: Assalto ao Supino'],
  ['Na prisão, vencer a corrida dá liberdade. Na esteira, dá mais cinco minutos.', 'Corrida Mortal: Pena de Cardio'],
  ['Armaram o carro até os dentes. Eu só queria uma esteira com porta-garrafa.', 'Corrida Mortal: Suporte Tático de Garrafa'],
  ['O atirador esperou a janela certa. Eu esperei a série de quem tava filmando.', 'Assassinos de Elite: Janela do Supino'],
  ['Me aposentei numa cidade tranquila. O barulho das anilhas me achou.', 'Linha de Frente: Aposentadoria no Ferro', true],
];

export function captionText(caption: Caption, displayName?: string) {
  const [line, , personalized] = caption;
  if (!personalized) return line;

  const name = displayName?.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
  if (!name) return line;

  const characters = Array.from(name);
  const nickname = characters.length > 22 ? characters.slice(0, 21).join('') + '…' : name;
  return nickname + ', ' + line[0].toLocaleLowerCase('pt-BR') + line.slice(1);
}

export type BannerHistory = { seen: number[]; lastCaption?: number; lastImage?: string };

export function nextMotivation(images: string[], history: BannerHistory, random = Math.random) {
  if (!images.length) return null;
  const unseen = captions.map((_, index) => index).filter((index) => !history.seen.includes(index));
  const captionPool = unseen.length ? unseen : captions.map((_, index) => index)
    .filter((index) => index !== history.lastCaption);
  const imagePool = images.length > 1 ? images.filter((image) => image !== history.lastImage) : images;
  const caption = captionPool[Math.floor(random() * captionPool.length)];
  const image = imagePool[Math.floor(random() * imagePool.length)];
  return {
    image,
    caption: captions[caption],
    history: { seen: [...(unseen.length ? history.seen : []), caption], lastCaption: caption, lastImage: image },
  };
}
