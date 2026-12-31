export const captions = [
  'Você marcou às seis. Deu seis.',
  'Sem desculpas. É só fazer o check-in.',
  'No dia de descanso, deixe a balança quieta.',
  'Ritmo, amplitude e pegada.',
  'Faça o aquecimento. A máquina é você.',
  'Treino de perna bem feito.',
  'Meta de proteína batida.',
  'Palpite que ninguém pediu? Passo.',
  'O lanche pós-treino está garantido.',
  'As pernas depois do agachamento.',
  'Vai até a última repetição.',
  'Primeiro dia da fase de definição.',
  'Deixe o ego de lado e alivie a carga.',
  'A carga não subiu, mas ficou a lição.',
  'Treinou e nem precisou postar.',
  'De volta depois de duas semanas.',
  'Foco na última série.',
  'Sacolas de mercado também treinam a pegada.',
  'Cuide da sua sequência.',
  'O dia foi ruim, mas você apareceu.',
  'Cabeça baixa e trabalho feito.',
  'Sexta hora de descanso. Bora caminhar.',
  'Do sofá pra academia.',
  'Treino humilde também conta.',
  'Cardio na zona 5.',
  'Fone ligado no vestiário.',
  'Um recorde de mais um quilo também conta.',
  'Um treino de cada vez.',
  'Parceiro pra ajudar na série.',
  'A academia não levou sua ausência pro lado pessoal.',
  'Mesma academia, mesmo horário.',
  'Treino feito. Salve pra galera.',
  'Chame alguém pra treinar junto.',
  'A dupla das seis já está esperando.',
  'O que fica é o hábito.',
  'Sem companhia, a sequência acaba em fevereiro.',
  'A primeira barra fixa.',
  'Treine por quem está em casa.',
  'De volta depois de três meses.',
  'Hoje é dia de desacelerar as repetições.',
  'Pare de renegociar consigo mesmo.',
  'Vinte minutos lá fora, sem podcast.',
  'Você é mais que seu recorde antigo.',
  'Ninguém ficou forte em duas semanas.',
  'Só conte as repetições bem feitas.',
  'Quarta semana sem quebrar a sequência.',
  'A parte sem glamour de criar um hábito.',
  'Todo corpo, todo nível.',
  'Pergunte pra quem treina.',
  'Próxima série em noventa segundos.',
] as const;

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
