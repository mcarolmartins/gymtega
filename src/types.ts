export type Member = { id: string; name: string; avatarUrl: string | null; isAdmin: boolean; createdAt: string };
export type Season = { id: number; number: number; startsOn: string; closedAt: string | null };
export type Checkin = {
  id: number;
  seasonId: number;
  userId: string;
  day: string;
  createdAt: string;
  activity: string;
  caption: string;
  photoPath: string;
  annulled: boolean;
  needed: number;
  likes: string[];
  dislikes: string[];
  /** quantos comentários o post tem */
  comments: number;
};
export type Comment = { id: number; checkinId: number; userId: string; body: string; /** imagem anexada, se tiver */ imagePath: string | null; createdAt: string };
/** O mínimo de cada check-in que a pontuação precisa; o feed busca o resto aos poucos. */
export type CheckinSummary = Pick<Checkin, 'id' | 'seasonId' | 'userId' | 'day' | 'createdAt' | 'annulled'>;
/**
 * members: só quem já foi aprovado (createdAt = quando entrou no grupo).
 * pending: quem pediu para entrar; só a admin recebe essa lista.
 * waiting: eu mesmo ainda estou esperando aprovação.
 */
export type Data = {
  meId: string;
  waiting: boolean;
  members: Member[];
  pending: Member[];
  seasons: Season[];
  checkins: CheckinSummary[];
};
/** Posição no feed (mais novo primeiro): data de criação e, no empate, o id. */
export type FeedCursor = Pick<Checkin, 'createdAt' | 'id'>;
