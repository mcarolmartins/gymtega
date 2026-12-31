// Modo demonstração: tudo fica só neste navegador. Serve para testar sem o Supabase.
import { annulment, today, votingOpen } from '../scoring.ts';
import type { Checkin, Comment, Data, FeedCursor, Member, Season } from '../types.ts';
import { readPasswordLink } from './link.ts';
import type { Backend } from './types.ts';

type Stored = {
  meId: string | null;
  members: Member[];
  pending?: Member[];
  seasons: Season[];
  checkins: Checkin[];
  photos: Record<string, string>;
  comments?: Comment[];
};

const KEY = 'gymtega-demo';

const placeholder = (text: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#2E3135"/><text x="200" y="210" font-family="sans-serif" font-size="28" fill="#A3A5A8" text-anchor="middle">${text}</text></svg>`,
  )}`;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });

function seed(): Stored {
  const createdAt = new Date(Date.now() - 7 * 86400000).toISOString();
  const members = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu'].map((name) => ({
    id: name.toLowerCase(), name, avatarUrl: null, isAdmin: false, createdAt,
  }));
  const startsOn = today(new Date(Date.now() - 3 * 86400000));
  const sample: [string, number, string][] = [
    ['ana', 3, 'Corrida'], ['ana', 2, 'Musculação'], ['ana', 1, 'Trilha'],
    ['bia', 2, 'Corrida'], ['bia', 1, 'Escalada'], ['caio', 1, 'Musculação'], ['duda', 3, 'Trilha'],
  ];
  const checkins = sample.map(([userId, ago, activity], i): Checkin => {
    const when = new Date(Date.now() - ago * 86400000);
    return {
      id: i + 1, seasonId: 1, userId, day: today(when), createdAt: when.toISOString(), activity,
      caption: '', photoPath: 'sample', annulled: false, needed: 3, likes: [], dislikes: [], comments: 0,
    };
  });
  // alguém esperando aprovação, para testar a tela da admin
  const pending = [{ id: 'fe', name: 'Fê', avatarUrl: null, isAdmin: false, createdAt: new Date().toISOString() }];
  return {
    meId: null, members, pending, checkins,
    seasons: [{ id: 1, number: 1, startsOn, closedAt: null }],
    photos: { sample: placeholder('foto de exemplo') },
  };
}

export function demoBackend(): Backend {
  const read = (): Stored => JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? seed();
  const write = (s: Stored) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      throw new Error('A demonstração encheu a memória do navegador. Limpe os dados do site.');
    }
  };
  const open = (s: Stored) => s.seasons.find((x) => !x.closedAt);

  // mesma ordem do Supabase: mais novo primeiro, id desempata
  // negativo quando a vem antes de b
  const order = (a: FeedCursor, b: FeedCursor) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id;
  /** Todos os posts como o feed mostra, com anulação e número de comentários. */
  const complete = (s: Stored) =>
    s.checkins
      .map((c) => ({
        ...c, ...annulment(c.createdAt, c.dislikes.length, s.members),
        comments: (s.comments ?? []).filter((m) => m.checkinId === c.id).length,
      }))
      .sort(order);

  const signInAs = (name: string, avatarUrl: string | null) => {
    const s = read();
    const existing = s.members.find((m) => m.id === 'eu');
    if (!existing) {
      s.members.push({ id: 'eu', name, avatarUrl, isAdmin: true, createdAt: new Date(Date.now() - 7 * 86400000).toISOString() });
    }
    s.meId = 'eu';
    write(s);
  };

  return {
    demo: true,
    passwordLink: readPasswordLink(),
    async motivationImages(member) {
      return import.meta.env.DEV && import.meta.env.VITE_GYMTEGA_BANNER_PREVIEW === '1' &&
        member === 'eu' && read().meId === member ? ['preview-a', 'preview-b'] : [];
    },
    async motivationImage(member, image) {
      if (!import.meta.env.DEV || import.meta.env.VITE_GYMTEGA_BANNER_PREVIEW !== '1' ||
        member !== 'eu' || read().meId !== member || !['preview-a', 'preview-b'].includes(image)) return null;

      const { previewArtwork } = await import('./motivation-preview.ts');
      return previewArtwork(image === 'preview-a');
    },
    async sendPasswordReset() {},
    async updatePassword(password) {
      if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
    },
    async isSignedIn() {
      return read().meId !== null;
    },
    async signUp(_email, _password, name, avatar) {
      signInAs(name, avatar ? await toDataUrl(avatar) : null);
    },
    async signIn() {
      signInAs('Você', null);
    },
    async signOut() {
      write({ ...read(), meId: null });
    },
    async load(): Promise<Data> {
      const s = read();
      return {
        meId: s.meId ?? '',
        waiting: false,
        members: s.members,
        pending: s.pending ?? [],
        seasons: s.seasons,
        checkins: s.checkins.map((c) => ({ ...c, ...annulment(c.createdAt, c.dislikes.length, s.members) })),
      };
    },
    async day(day) {
      return complete(read()).filter((c) => c.day === day);
    },
    async feed({ after, upTo, limit = 20, userId }) {
      const all = complete(read()).filter((c) => !userId || c.userId === userId);
      if (upTo) return all.filter((c) => order(c, upTo) <= 0);
      return all.filter((c) => !after || order(c, after) > 0).slice(0, limit);
    },
    async photoUrls(paths) {
      const { photos } = read();
      return Object.fromEntries(paths.map((p) => [p, photos[p]]));
    },
    async createCheckin({ seasonId, activity, caption, photo }) {
      const url = await toDataUrl(photo);
      const s = read();
      const day = today();
      const season = open(s);
      if (!season || season.id !== seasonId) throw new Error('A temporada está encerrada.');
      const already = s.checkins.some(
        (c) => c.seasonId === seasonId && c.userId === s.meId && c.day === day &&
          !annulment(c.createdAt, c.dislikes.length, s.members).annulled,
      );
      if (already) throw new Error('Você já fez o check-in de hoje.');
      const id = Math.max(0, ...s.checkins.map((c) => c.id)) + 1;
      s.photos[`p${id}`] = url;
      s.checkins.push({
        id, seasonId, userId: s.meId!, day, createdAt: new Date().toISOString(), activity, caption,
        photoPath: `p${id}`, annulled: false, needed: 0, likes: [], dislikes: [], comments: 0,
      });
      write(s);
    },
    async vote(checkinId, value) {
      const s = read();
      const c = s.checkins.find((x) => x.id === checkinId);
      if (!c || c.userId === s.meId || !votingOpen(c)) throw new Error('A votação desse check-in já fechou.');
      c.likes = c.likes.filter((id) => id !== s.meId);
      c.dislikes = c.dislikes.filter((id) => id !== s.meId);
      if (value === 1) c.likes.push(s.meId!);
      if (value === -1) c.dislikes.push(s.meId!);
      write(s);
    },
    async deleteCheckin(checkinId) {
      const s = read();
      const c = s.checkins.find((x) => x.id === checkinId);
      if (!c || c.userId !== s.meId) throw new Error('Não deu para apagar esse check-in.');
      s.checkins = s.checkins.filter((x) => x.id !== checkinId);
      s.comments = (s.comments ?? []).filter((m) => m.checkinId !== checkinId);
      delete s.photos[c.photoPath];
      write(s);
    },
    async comments(checkinId) {
      return (read().comments ?? []).filter((m) => m.checkinId === checkinId);
    },
    async addComment(checkinId, body, image) {
      const url = image ? await toDataUrl(image) : null;
      const s = read();
      const comments = s.comments ?? [];
      const id = Math.max(0, ...comments.map((m) => m.id)) + 1;
      const imagePath = url ? `c${id}` : null;
      if (imagePath && url) s.photos[imagePath] = url;
      const comment = { id, checkinId, userId: s.meId!, body, imagePath, createdAt: new Date().toISOString() };
      s.comments = [...comments, comment];
      write(s);
      return comment;
    },
    async deleteComment(commentId) {
      const s = read();
      s.comments = (s.comments ?? []).filter((m) => !(m.id === commentId && m.userId === s.meId));
      write(s);
    },
    async updateProfile({ name, avatar }) {
      const url = avatar ? await toDataUrl(avatar) : null;
      const s = read();
      const me = s.members.find((m) => m.id === s.meId);
      if (me && name) me.name = name;
      if (me && url) me.avatarUrl = url;
      write(s);
    },
    async savePush() {},
    async removePush() {},
    async closeSeason() {
      const s = read();
      const season = open(s);
      if (season) season.closedAt = new Date().toISOString();
      write(s);
    },
    async openSeason() {
      const s = read();
      if (open(s)) return;
      const number = Math.max(0, ...s.seasons.map((x) => x.number)) + 1;
      s.seasons.push({ id: number, number, startsOn: today(), closedAt: null });
      write(s);
    },
    async approveMember(userId) {
      const s = read();
      const person = s.pending?.find((m) => m.id === userId);
      if (person) s.members.push({ ...person, createdAt: new Date().toISOString() });
      s.pending = (s.pending ?? []).filter((m) => m.id !== userId);
      write(s);
    },
    async rejectMember(userId) {
      const s = read();
      s.pending = (s.pending ?? []).filter((m) => m.id !== userId);
      write(s);
    },
  };
}
