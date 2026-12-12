// Avisos por push:
// - { checkinId }: alguém publicou um check-in, avisa o grupo todo (menos quem treinou)
// - { kind: 'anulado', checkinId }: o VAR anulou o check-in, avisa só o dono do post
// - { kind: 'comentario', commentId }: alguém comentou, avisa só o dono do post
// Cada aviso sai uma vez só: o servidor marca o que já avisou e confere tudo antes.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const serviceKey = () =>
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;

// comentário longo vira "começo…" na notificação
const short = (text: string) => (text.length > 120 ? `${text.slice(0, 119).trimEnd()}…` : text);

// o que aparece no aviso: o texto, com 📷 se veio imagem junto; só imagem vira "Enviou uma imagem"
const commentText = (body: string, hasImage: boolean) => {
  const text = body.trim();
  if (!text) return '📷 Enviou uma imagem';
  return `${hasImage ? '📷 ' : ''}“${short(text)}”`;
};

const recent = () => new Date(Date.now() - 5 * 60 * 1000).toISOString();

type Message = { title: string; body: string; checkinId: number; comments?: true };
type Push = { to: { all: true; except: string } | { only: string }; message: Message } | null;

const nameOf = async (db: SupabaseClient, id: string) =>
  (await db.from('profiles').select('name').eq('id', id).single()).data?.name ?? 'Alguém';

// alguém publicou: só o próprio check-in, recém-criado e ainda não avisado
async function newCheckin(db: SupabaseClient, me: string, checkinId: number): Promise<Push> {
  const { data: checkin, error } = await db
    .from('checkins')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', checkinId)
    .eq('user_id', me)
    .is('notified_at', null)
    .gte('created_at', recent())
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!checkin) return null;
  return {
    to: { all: true, except: me },
    message: { title: `${await nameOf(db, me)} treinou! 💪🏽`, body: 'Vem ver e votar.', checkinId: checkin.id },
  };
}

// o VAR anulou: quem chama deu dislike no post, e o post está mesmo anulado agora
async function annulled(db: SupabaseClient, me: string, checkinId: number): Promise<Push> {
  const { data: isAnnulled, error } = await db.rpc('is_annulled', { checkin: checkinId });
  if (error) throw error;
  if (!isAnnulled) return null;
  const { data: vote } = await db
    .from('votes').select('value').eq('checkin_id', checkinId).eq('user_id', me).eq('value', -1).maybeSingle();
  if (!vote) return null;
  const { data: checkin, error: claimError } = await db
    .from('checkins')
    .update({ annul_notified_at: new Date().toISOString() })
    .eq('id', checkinId)
    .neq('user_id', me)
    .is('annul_notified_at', null)
    .select('id, user_id')
    .maybeSingle();
  if (claimError) throw claimError;
  if (!checkin) return null;
  return {
    to: { only: checkin.user_id },
    message: { title: '❌ Seu check-in foi anulado!', body: 'O VAR pegou. Bora treinar de verdade amanhã?', checkinId: checkin.id },
  };
}

// alguém comentou: só o próprio comentário, recém-feito, em post de outra pessoa
async function comment(db: SupabaseClient, me: string, commentId: number): Promise<Push> {
  const { data: made, error } = await db
    .from('comments')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', commentId)
    .eq('user_id', me)
    .is('notified_at', null)
    .gte('created_at', recent())
    .select('checkin_id, body, image_path')
    .maybeSingle();
  if (error) throw error;
  if (!made) return null;
  const { data: checkin } = await db.from('checkins').select('id, user_id').eq('id', made.checkin_id).single();
  if (!checkin || checkin.user_id === me) return null;
  return {
    to: { only: checkin.user_id },
    message: {
      title: `💬 ${await nameOf(db, me)} comentou no seu check-in`,
      body: commentText(made.body, !!made.image_path),
      checkinId: checkin.id,
      comments: true, // o app abre a conversa do post
    },
  };
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
  const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return reply(401, { error: 'sem login' });
  const me = auth.user.id;

  const { kind, checkinId, commentId } = await request.json().catch(() => ({}));

  let push: Push;
  try {
    push =
      kind === 'anulado' ? await annulled(db, me, Number(checkinId))
      : kind === 'comentario' ? await comment(db, me, Number(commentId))
      : await newCheckin(db, me, Number(checkinId));
  } catch (error) {
    return reply(500, { error: (error as Error).message });
  }
  if (!push) return reply(200, { sent: 0 });

  const query = db.from('push_subscriptions').select('*');
  const { data: subscriptions } = await ('only' in push.to ? query.eq('user_id', push.to.only) : query.neq('user_id', push.to.except));
  if (!subscriptions?.length) return reply(200, { sent: 0 });

  webpush.setVapidDetails(
    'https://mcarolmartins.github.io/gymtega/',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );
  const message = JSON.stringify(push.message); // checkinId: o app abre o feed já nesse post (comments: e a conversa dele)

  const results = await Promise.allSettled(
    (subscriptions ?? []).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, { TTL: 86400 }),
    ),
  );

  // aparelhos que desinstalaram o app saem da lista
  const gone = (subscriptions ?? []).filter((_, i) => {
    const r = results[i];
    return r.status === 'rejected' && [404, 410].includes(r.reason?.statusCode);
  });
  if (gone.length) await db.from('push_subscriptions').delete().in('endpoint', gone.map((s) => s.endpoint));

  const failed = results.filter((r) => r.status === 'rejected');
  failed.forEach((r) => console.error('falha no envio', (r as PromiseRejectedResult).reason?.statusCode));
  return reply(200, { sent: results.length - failed.length, failed: failed.length });
});
