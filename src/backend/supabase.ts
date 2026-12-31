import { createClient } from '@supabase/supabase-js';
import type { Checkin, Comment, Data, FeedCursor } from '../types.ts';
import { readPasswordLink } from './link.ts';
import type { Backend } from './types.ts';

const PAGE = 1000;

const messages: Record<string, string> = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'User already registered': 'Esse e-mail já tem conta. Toque em "Já tenho conta".',
  'New password should be different from the old password.': 'A senha nova precisa ser diferente da antiga.',
  'Password should be at least 6 characters.': 'A senha precisa ter pelo menos 6 caracteres.',
  'Email rate limit exceeded': 'Muitos pedidos de e-mail agora. Tente de novo daqui a pouco.',
  'Auth session missing!': 'O link expirou. Peça outro em "Esqueci minha senha".',
};

const translate = (text: string) =>
  messages[text] ??
  (/not authorized/i.test(text) ? 'O envio de e-mail ainda não está ligado. Fale com a admin.' : null) ??
  (/only request this after (\d+) seconds/.test(text)
    ? `Espere ${/(\d+) seconds/.exec(text)![1]} segundos para pedir de novo.`
    : text);

type Result = { data?: unknown; error: { message: string } | null };

function check<R extends Result>(result: R): R['data'] {
  if (result.error) throw new Error(translate(result.error.message));
  return result.data;
}

export function supabaseBackend(url: string, key: string): Backend {
  // lido antes de o Supabase limpar o endereço
  const passwordLink = readPasswordLink();
  const db = createClient(url, key);

  const myId = async () => {
    const session = (await db.auth.getSession()).data.session;
    if (!session) throw new Error('Sua sessão expirou. Entre de novo.');
    return session.user.id;
  };

  // quem ainda espera aprovação só pode enviar a foto do cadastro, com esse nome
  const upload = async (blob: Blob, name: string = crypto.randomUUID()) => {
    const path = `${await myId()}/${name}.jpg`;
    check(await db.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }));
    return path;
  };

  const photoUrls = async (paths: string[]) => {
    if (!paths.length) return {};
    const signed = check(await db.storage.from('photos').createSignedUrls(paths, 60 * 60)) ?? [];
    return Object.fromEntries(signed.map((s) => [s.path ?? '', s.signedUrl ?? '']));
  };

  /** Busca de 1000 em 1000 até acabar (o Supabase devolve no máximo 1000 por vez). */
  const everything = async (query: (from: number, to: number) => PromiseLike<Result>) => {
    const rows: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = (check(await query(from, from + PAGE - 1)) as any[]) ?? [];
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  };

  // a pontuação só precisa disto; foto, legenda e votos o feed busca por página
  const summaries = () =>
    everything((from, to) =>
      db.from('checkins_view').select('id, season_id, user_id, day, created_at, annulled').order('id').range(from, to),
    );

  const toCheckin = (c: any): Checkin => ({
    id: c.id,
    seasonId: c.season_id,
    userId: c.user_id,
    day: c.day,
    createdAt: c.created_at,
    activity: c.activity,
    caption: c.caption,
    photoPath: c.photo_path,
    annulled: c.annulled,
    needed: c.needed,
    likes: c.likes,
    dislikes: c.dislikes,
    comments: c.comments ?? 0,
  });

  const toComment = (c: any): Comment => ({
    id: c.id, checkinId: c.checkin_id, userId: c.user_id, body: c.body, imagePath: c.image_path ?? null, createdAt: c.created_at,
  });

  // filtros de posição no feed, que vai do mais novo (created_at, id) ao mais antigo
  const at = (c: FeedCursor) => `created_at.eq."${c.createdAt}"`;
  const older = (c: FeedCursor) => `created_at.lt."${c.createdAt}",and(${at(c)},id.lt.${c.id})`;
  const upTo = (c: FeedCursor) => `created_at.gt."${c.createdAt}",and(${at(c)},id.gte.${c.id})`;
  const feedQuery = (userId?: string) => {
    const query = db.from('checkins_view').select('*');
    return (userId ? query.eq('user_id', userId) : query)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });
  };

  return {
    demo: false,
    passwordLink,
    async motivationImages(member) {
      if (member !== await myId()) return [];
      const bucket = db.storage.from('motivation-banners');
      const images = [];
      for (let offset = 0; ; offset += PAGE) {
        const page = check(await bucket.list(member, { limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } })) ?? [];
        images.push(...page.filter((item) => item.id && /^[a-z0-9-]+\.webp$/i.test(item.name)).map((item) => item.name));
        if (page.length < PAGE) return [...new Set(images)];
      }
    },
    async motivationImage(member, image) {
      if (member !== await myId() || !/^[a-z0-9-]+\.webp$/i.test(image)) return null;
      return check(await db.storage.from('motivation-banners').download(`${member}/${image}`)) ?? null;
    },
    async sendPasswordReset(email) {
      const redirectTo = window.location.origin + window.location.pathname;
      check(await db.auth.resetPasswordForEmail(email, { redirectTo }));
    },
    async updatePassword(password) {
      check(await db.auth.updateUser({ password }));
    },
    async isSignedIn() {
      const { data, error } = await db.auth.getSession();
      check({ error });
      return data.session !== null;
    },
    async signUp(email, password, name, avatar) {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: { name } } });
      check({ error });
      if (!data.session) throw new Error('Conta criada, mas a confirmação por e-mail está ligada no Supabase.');
      if (avatar) {
        const avatar_path = await upload(avatar, 'cadastro');
        check(await db.from('profiles').update({ avatar_path }).eq('id', await myId()));
      }
    },
    async signIn(email, password) {
      check(await db.auth.signInWithPassword({ email, password }));
    },
    async signOut() {
      check(await db.auth.signOut());
    },
    async load(): Promise<Data> {
      const meId = await myId();
      const [profiles, seasons, checkins] = await Promise.all([
        db.from('profiles').select('*').then(check),
        db.from('seasons').select('*').order('number').then(check),
        summaries(),
      ]);
      const avatars = await photoUrls((profiles ?? []).flatMap((p) => (p.avatar_path ? [p.avatar_path] : [])));
      const member = (p: any, since: string) => ({
        id: p.id,
        name: p.name,
        avatarUrl: avatars[p.avatar_path] ?? null,
        isAdmin: p.is_admin,
        createdAt: since,
      });
      const me = (profiles ?? []).find((p) => p.id === meId);
      return {
        meId,
        waiting: !!me && !me.approved_at,
        // conta no grupo a partir da aprovação
        members: (profiles ?? []).filter((p) => p.approved_at).map((p) => member(p, p.approved_at)),
        pending: (profiles ?? []).filter((p) => !p.approved_at && p.id !== meId).map((p) => member(p, p.created_at)),
        seasons: (seasons ?? []).map((s) => ({ id: s.id, number: s.number, startsOn: s.starts_on, closedAt: s.closed_at })),
        checkins: checkins.map((c) => ({
          id: c.id,
          seasonId: c.season_id,
          userId: c.user_id,
          day: c.day,
          createdAt: c.created_at,
          annulled: c.annulled,
        })),
      };
    },
    async feed({ after, upTo: until, limit = 20, userId }) {
      if (until) return (await everything((from, to) => feedQuery(userId).or(upTo(until)).range(from, to))).map(toCheckin);
      const query = after ? feedQuery(userId).or(older(after)) : feedQuery(userId);
      return ((check(await query.limit(limit)) as any[]) ?? []).map(toCheckin);
    },
    async day(day) {
      return (await everything((from, to) => feedQuery().eq('day', day).range(from, to))).map(toCheckin);
    },
    photoUrls,
    async createCheckin({ seasonId, activity, caption, photo }) {
      const photo_path = await upload(photo);
      const created = check(
        await db.from('checkins').insert({ season_id: seasonId, activity, caption, photo_path }).select('id').single(),
      ) as { id: number };
      // avisa o grupo sem segurar a tela; se o aviso falhar, o check-in continua valendo
      void db.functions.invoke('notify', { body: { checkinId: created.id } });
    },
    async vote(checkinId, value) {
      check(await db.rpc('vote', { p_checkin: checkinId, p_value: value }));
      // se esse dislike anulou o post, o servidor confere e avisa o dono (uma vez só)
      if (value === -1) void db.functions.invoke('notify', { body: { kind: 'anulado', checkinId } });
    },
    async deleteCheckin(checkinId) {
      // os votos saem junto (on delete cascade); o RLS só deixa apagar os próprios
      const deleted = check(
        await db.from('checkins').delete().eq('id', checkinId).eq('user_id', await myId()).select('photo_path'),
      ) as { photo_path: string }[] | null;
      if (!deleted?.length) throw new Error('Não deu para apagar esse check-in.');
      // a foto sai depois; se falhar, o check-in já sumiu e só sobra o arquivo
      await db.storage.from('photos').remove(deleted.map((d) => d.photo_path));
    },
    async comments(checkinId) {
      const rows = check(await db.from('comments').select('*').eq('checkin_id', checkinId).order('created_at').order('id')) as any[];
      return (rows ?? []).map(toComment);
    },
    async addComment(checkinId, body, image) {
      const image_path = image ? await upload(image) : null;
      const made = await db
        .from('comments')
        .insert({ checkin_id: checkinId, body, ...(image_path && { image_path }) })
        .select('*')
        .single();
      // sem o comentário, a imagem enviada não serve para nada
      if (made.error && image_path) await db.storage.from('photos').remove([image_path]);
      const comment = toComment(check(made));
      // avisa o dono do post sem segurar a tela (o servidor ignora comentário no próprio post)
      void db.functions.invoke('notify', { body: { kind: 'comentario', commentId: comment.id } });
      return comment;
    },
    async deleteComment(commentId) {
      const deleted = check(await db.from('comments').delete().eq('id', commentId).eq('user_id', await myId()).select('*')) as any[];
      if (!deleted?.length) throw new Error('Não deu para apagar esse comentário.');
      const images = deleted.flatMap((d) => (d.image_path ? [d.image_path] : []));
      if (images.length) await db.storage.from('photos').remove(images);
    },
    async updateProfile({ name, avatar }) {
      const changes = { ...(name && { name }), ...(avatar && { avatar_path: await upload(avatar) }) };
      check(await db.from('profiles').update(changes).eq('id', await myId()));
    },
    async savePush({ endpoint, keys }) {
      check(await db.rpc('save_push', { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth }));
    },
    async removePush(endpoint) {
      check(await db.rpc('remove_push', { p_endpoint: endpoint }));
    },
    async closeSeason() {
      check(await db.rpc('close_season'));
    },
    async openSeason() {
      check(await db.rpc('open_season'));
    },
    async approveMember(userId) {
      check(await db.rpc('approve_member', { p_user: userId }));
    },
    async rejectMember(userId) {
      check(await db.rpc('reject_member', { p_user: userId }));
    },
  };
}
