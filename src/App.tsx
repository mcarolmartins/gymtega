import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { backend } from './backend/index.ts';
import { Approvals } from './screens/Approvals.tsx';
import { Auth } from './screens/Auth.tsx';
import { Calendar, parseView, todayView, type View } from './screens/Calendar.tsx';
import { Checkin } from './screens/Checkin.tsx';
import { Celebration } from './screens/Celebration.tsx';
import { Feed } from './screens/Feed.tsx';
import { MotivationBanner } from './screens/MotivationBanner.tsx';
import { InstallBanner } from './screens/InstallBanner.tsx';
import { AskNotifications, askAgainAfterLogin } from './screens/AskNotifications.tsx';
import { Profile, type Section } from './screens/Profile.tsx';
import { NewPassword } from './screens/NewPassword.tsx';
import { Rules } from './screens/Rules.tsx';
import { clearPasswordLink } from './backend/link.ts';
import { Season } from './screens/Season.tsx';
import { Skeleton } from './screens/Skeleton.tsx';
import { Table } from './screens/Table.tsx';
import { Waiting } from './screens/Waiting.tsx';
import { Icon } from './icons.tsx';
import { disablePush, refreshPush } from './push.ts';
import type { Data } from './types.ts';
import { message } from './ui.tsx';

const tabs = { table: 'Tabela', feed: 'Feed', checkin: 'Check-in', calendar: 'Calendário', profile: 'Perfil' } as const;
type Tab = keyof typeof tabs;

// aberto pelo toque numa notificação (?abrir=feed&checkin=12[&ver=comentarios]): lido uma vez e tirado da barra
const launch = (() => {
  const params = new URLSearchParams(location.search);
  if (params.get('abrir') !== 'feed') return null;
  history.replaceState(null, '', location.pathname + location.hash);
  return { checkinId: Number(params.get('checkin')) || null, comments: params.get('ver') === 'comentarios' };
})();

// onde a pessoa estava, para recarregar (puxar para baixo) sem voltar para a tabela.
// sessionStorage dura enquanto o app está aberto; o feed de uma pessoa fica no próprio histórico
const SCREEN = 'gymtega:tela';
const saved = (() => {
  try {
    const s = JSON.parse(sessionStorage.getItem(SCREEN) ?? 'null');
    if (!s || !(s.tab in tabs)) return null;
    const section: Section | null = ['rules', 'season', 'approvals'].includes(s.section) ? s.section : null;
    return { tab: s.tab as Tab, section: s.tab === 'profile' ? section : null, calendar: parseView(s.calendar) };
  } catch {
    return null;
  }
})();
// a gaveta de comentários e as telas da foto não sobrevivem ao recarregar: tira a marca deles do passo atual
if (history.state?.comments || history.state?.photo) {
  const { comments: _, photo: __, ...rest } = history.state;
  history.replaceState(Object.keys(rest).length ? rest : null, '');
}
const startPerson: string | null = launch ? null : history.state?.person ?? null;

export function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>(launch ? 'feed' : saved?.tab ?? 'table');
  const [error, setError] = useState('');
  const [back, setBack] = useState(false);
  const [section, setSection] = useState<Section | null>(launch ? null : saved?.section ?? null);
  const [celebration, setCelebration] = useState<{ point: boolean } | null>(null);
  const [focus, setFocus] = useState<number | null>(launch?.checkinId ?? null);
  const [focusComments, setFocusComments] = useState(launch?.comments ?? false);
  // feed de uma pessoa, aberto por cima da aba atual (que continua montada, no mesmo ponto da rolagem)
  const [person, setPerson] = useState<string | null>(startPerson);

  // mês, dia e pessoa escolhidos no calendário
  const [calendar, setCalendar] = useState<View>(() => saved?.calendar ?? todayView());

  useEffect(() => {
    try {
      sessionStorage.setItem(SCREEN, JSON.stringify({ tab, section, calendar }));
    } catch {
      // sem armazenamento: só não lembra a tela
    }
  }, [tab, section, calendar]);
  const [recovering, setRecovering] = useState(backend.passwordLink === 'recovering');

  // link vencido: a mensagem já foi lida pelo login, o endereço pode ser limpo
  useEffect(() => {
    if (backend.passwordLink === 'expired') clearPasswordLink();
  }, []);

  const reload = useCallback(async () => {
    try {
      let ok = await backend.isSignedIn();
      const loaded = ok ? await backend.load() : null;
      // conta apagada com o celular ainda logado: sai e volta para o login
      if (loaded && !loaded.waiting && !loaded.members.some((m) => m.id === loaded.meId)) {
        await disablePush().catch(() => {});
        await backend.signOut().catch(() => {});
        ok = false;
      }
      setSignedIn(ok);
      setData(ok ? loaded : null);
      setError('');
    } catch (e) {
      setError(message(e));
    }
  }, []);

  useEffect(() => {
    void reload();
    // atualiza quando a pessoa volta para o app
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  // avisos só para quem já está no grupo
  const member = signedIn === true && data !== null && !data.waiting;
  useEffect(() => {
    if (member) refreshPush().catch(() => {});
  }, [member]);

  // toque numa notificação com o app já aberto: vai para o feed, no post avisado
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'open-feed') return;
      setBack(false);
      setTab('feed');
      setSection(null);
      returnTo.current = null;
      setPerson(null);
      setFocus(event.data.checkinId ?? null);
      setFocusComments(event.data.comments === true);
      window.scrollTo(0, 0);
      void reload();
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [reload]);

  // o voltar do celular também fecha o feed da pessoa
  useEffect(() => {
    // a gaveta de comentários também usa o histórico: o feed da pessoa segue aberto se ainda estiver nele
    const onPop = () => setPerson(history.state?.person ?? null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ao fechar, volta para onde estava na aba de baixo
  const returnTo = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (person || returnTo.current === null) return;
    window.scrollTo(0, returnTo.current);
    returnTo.current = null;
  }, [person]);

  const showPerson = (id: string) => {
    history.pushState({ person: id }, '');
    returnTo.current = window.scrollY;
    setBack(false);
    setPerson(id);
    window.scrollTo(0, 0);
  };
  const closePerson = () => {
    if (history.state?.person) history.back();
    else setPerson(null);
  };

  const go = (next: Tab) => {
    const order = Object.keys(tabs);
    if (next !== tab) setBack(order.indexOf(next) < order.indexOf(tab));
    else if (section) setBack(true);
    setTab(next);
    setSection(null);
    setFocus(null);
    // entrar no calendário (ou tocar de novo na aba) volta para hoje, com a galera toda
    setCalendar(todayView());
    returnTo.current = null;
    setPerson(null);
    window.scrollTo(0, 0);
    void reload();
  };

  const showCalendar = (who: string) => {
    // aberto do feed de uma pessoa: o voltar do celular retorna para ele
    if (person) history.pushState(null, '');
    setBack(false);
    setTab('calendar');
    setSection(null);
    setCalendar({ ...todayView(), who });
    returnTo.current = null;
    setPerson(null);
    window.scrollTo(0, 0);
  };

  const open = (next: Section | null) => {
    setBack(next === null);
    setSection(next);
    window.scrollTo(0, 0);
  };

  if (recovering && signedIn) {
    return (
      <main>
        <NewPassword fromEmail onDone={() => { clearPasswordLink(); setRecovering(false); }} />
      </main>
    );
  }

  if (signedIn === false) return <Auth onDone={() => { askAgainAfterLogin(); setTab('table'); setSection(null); void reload(); }} />;

  if (data?.waiting) return <Waiting onCheck={reload} />;

  if (!data) {
    if (!error) return <Skeleton />;
    return (
      <main>
        <p className="error">{error}</p>
        <button className="primary" onClick={reload}>Tentar de novo</button>
      </main>
    );
  }

  // temporada aberta ou, se não houver, a última encerrada
  const season = data.seasons.find((s) => !s.closedAt) ?? data.seasons.at(-1);

  const bannerMember = data.members.find((profile) => profile.id === data.meId);
  return (
    <>
      <main>
        {backend.demo && <p className="banner">Modo demonstração: os dados ficam só neste aparelho.</p>}
        {error && <p className="error">{error}</p>}
        <InstallBanner />
        {tab === 'table' && !person && bannerMember && (
          <MotivationBanner key={bannerMember.id} member={bannerMember.id} displayName={bannerMember.name} />
        )}
        {/* a key refaz o elemento a cada aba, o que dispara a animação */}
        {person && (
          <div key={`pessoa-${person}`} className="page person-feed">
            <Feed data={data} onChange={reload} person={person} onBack={closePerson} onCalendar={showCalendar} />
          </div>
        )}
        <div key={`${tab}-${section}`} className={back ? 'page back' : 'page'} hidden={!!person}>
          {tab === 'table' && season && (
            <Table
              data={data}
              season={season}
              onCheckin={() => go('checkin')}
              onPending={() => { setBack(false); setTab('profile'); setSection('approvals'); window.scrollTo(0, 0); }}
              onPerson={showPerson}
            />
          )}
          {tab === 'feed' && <Feed data={data} onChange={reload} onPerson={showPerson} focus={focus} focusComments={focusComments} onFocused={() => { setFocus(null); setFocusComments(false); }} />}
          {tab === 'calendar' && (
            <Calendar data={data} view={calendar} onView={setCalendar} onChange={reload} onPerson={showPerson} onCheckin={() => go('checkin')} />
          )}
          {tab === 'checkin' && season && <Checkin data={data} season={season} onDone={(point) => { setCelebration({ point }); go('feed'); }} />}
          {tab === 'profile' && !section && <Profile data={data} season={season} onOpen={open} onCalendar={() => showCalendar(data.meId)} onChange={reload} />}
          {tab === 'profile' && section && (
            <>
              <button className="link back-link" onClick={() => open(null)}>‹ Perfil</button>
              {section === 'rules' && <Rules />}
              {section === 'season' && <Season data={data} onChange={reload} />}
              {section === 'approvals' && <Approvals data={data} onChange={reload} />}
              {section === 'password' && <NewPassword fromEmail={false} onDone={() => open(null)} />}
            </>
          )}
        </div>
      </main>
      {!backend.demo && <AskNotifications />}
      {celebration && <Celebration point={celebration.point} onDone={() => setCelebration(null)} />}
      <nav>
        {(Object.keys(tabs) as Tab[]).map((key) => (
          <button key={key} className={key === tab ? 'on' : ''} aria-current={key === tab} onClick={() => go(key)}>
            <Icon name={key} />
            {tabs[key]}
          </button>
        ))}
      </nav>
    </>
  );
}
