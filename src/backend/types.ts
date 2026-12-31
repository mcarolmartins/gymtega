import type { Checkin, Comment, Data, FeedCursor } from '../types.ts';
import type { PasswordLink } from './link.ts';

export type NewCheckin = { seasonId: number; activity: string; caption: string; photo: Blob };

export type Backend = {
  demo: boolean;
  /** como o app foi aberto: normal, pelo link de nova senha, ou por um link vencido */
  passwordLink: PasswordLink;
  sendPasswordReset(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  isSignedIn(): Promise<boolean>;
  signUp(email: string, password: string, name: string, avatar: Blob | null): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  load(): Promise<Data>;
  /**
   * Check-ins completos para o feed, do mais novo para o mais antigo.
   * after: os `limit` seguintes a esse post. upTo: todos do topo até esse post, inclusive.
   * userId: só os posts dessa pessoa.
   */
  feed(page: { after?: FeedCursor; upTo?: FeedCursor; limit?: number; userId?: string }): Promise<Checkin[]>;
  /** Todos os check-ins completos de um dia (AAAA-MM-DD), do mais novo para o mais antigo. */
  day(day: string): Promise<Checkin[]>;
  photoUrls(paths: string[]): Promise<Record<string, string>>;
  motivationImages(member: string): Promise<string[]>;
  motivationImage(member: string, image: string): Promise<Blob | null>;
  createCheckin(input: NewCheckin): Promise<void>;
  vote(checkinId: number, value: 1 | -1 | 0): Promise<void>;
  /** Apaga um check-in da própria pessoa, com os votos e a foto. */
  deleteCheckin(checkinId: number): Promise<void>;
  /** Comentários de um post, do mais antigo para o mais novo. */
  comments(checkinId: number): Promise<Comment[]>;
  /** Com imagem, o texto pode ser vazio. */
  addComment(checkinId: number, body: string, image?: Blob): Promise<Comment>;
  /** Apaga um comentário da própria pessoa. */
  deleteComment(commentId: number): Promise<void>;
  closeSeason(): Promise<void>;
  openSeason(): Promise<void>;
  approveMember(userId: string): Promise<void>;
  rejectMember(userId: string): Promise<void>;
  updateProfile(changes: { name?: string; avatar?: Blob }): Promise<void>;
  savePush(subscription: PushSubscriptionJSON): Promise<void>;
  removePush(endpoint: string): Promise<void>;
};
