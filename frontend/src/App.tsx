import { useEffect, useRef, useState } from 'react';
import { idSchema, type PublicUser } from '@campusfind/contracts';
import { api, ApiError, announceSessionChange, demoMode, sessionPageId } from './api/client';
import { AuthPage, VerifyPage } from './features/auth/AuthPage';
import { authError, ErrorNotice } from './features/auth/Feedback';
import { PostsPage } from './features/posts/PostsPage';
import { MyPostsPage } from './features/posts/MyPostsPage';
import { PostDetailPage } from './features/posts/PostDetailPage';
import { LostPostPage } from './features/posts/lost/LostPostPage';
import { FoundPostPage } from './features/posts/found/FoundPostPage';
import { HomePage } from './features/home/HomePage';

import { ChatWorkspace } from './features/chat/ChatPages';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { ModerationPage } from './features/ModerationPage';

import { Icon } from './Icon';
export function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutPending = useRef(false);
  const path = window.location.pathname;
  const chatId =
    path.startsWith('/chats/') && idSchema.safeParse(path.slice(7)).success
      ? path.slice(7)
      : undefined;
  const featureTitle = chatId
    ? 'Хувийн чат'
    : (
        {
          '/chats': 'Миний чатууд',
          '/notifications': 'Мэдэгдэл',
          '/admin/reports': 'Зөрчлийн мэдээлэл',
          ...(demoMode ? { '/my-posts': 'Миний зарууд' } : {}),
        } as Record<string, string>
      )[path];
  const authPath = path === '/login' || path === '/register';
  const publicPath = path === '/' || authPath || path === '/verify-email';
  const knownPath =
    [
      '/',
      '/posts',
      '/login',
      '/register',
      '/verify-email',
      '/posts/new/lost',
      '/posts/new/found',
    ].includes(path) ||
    !!featureTitle ||
    /^\/posts\/[^/]+$/.test(path);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    void api<PublicUser>('me')
      .then((u) => {
        if (live) setUser(u);
      })
      .catch((e) => {
        if (!live) return;
        setUser(null);
        if (!(e instanceof ApiError && e.status === 401)) setError(authError(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [retry]);

  useEffect(() => {
    if (!loading && user && authPath) window.location.replace('/posts');
  }, [loading, user, authPath]);

  useEffect(() => {
    function expired() {
      window.location.replace('/login?reason=session-expired');
    }
    const channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('campusfind-session');
    if (channel)
      channel.onmessage = (event) => {
        if (event.data !== sessionPageId) window.location.reload();
      };
    function restore(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener('pageshow', restore);
    window.addEventListener('campusfind:session-expired', expired);
    return () => {
      channel?.close();
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('campusfind:session-expired', expired);
    };
  }, []);

  useEffect(() => {
    const title =
      path === '/register'
        ? 'Бүртгүүлэх'
        : path === '/login'
          ? 'Нэвтрэх'
          : path === '/verify-email'
            ? 'И-мэйл баталгаажуулах'
            : path === '/'
              ? 'Нүүр хуудас'
              : 'Гээгдсэн ба олдсон эд зүйлс';
    document.title = `${featureTitle || (!knownPath ? 'Хуудас олдсонгүй' : title)} · CampusFind`;
  }, [path, featureTitle, knownPath]);

  let page;
  if (!knownPath)
    page = (
      <section className="state-card">
        <h1>Хуудас олдсонгүй</h1>
        <a href="/">Нүүр хуудас руу</a>
      </section>
    );
  else if (path === '/') page = <HomePage member={!!user} />;
  else if ((authPath && loading) || (authPath && user))
    page = <p role="status">Бүртгэлийг шалгаж байна…</p>;
  else if (path === '/register') page = <AuthPage register />;
  else if (path === '/login') page = <AuthPage />;
  else if (path === '/verify-email') page = <VerifyPage />;
  else if (loading) page = <p role="status">Бүртгэлийг шалгаж байна…</p>;
  else if (!user && error)
    page = (
      <section className="state-card">
        <h1>Холболтыг шалгана уу</h1>
        <ErrorNotice message={error} />
        <button onClick={() => setRetry((n) => n + 1)}>Дахин оролдох</button>
        <p>
          <a href="/login">Нэвтрэх хуудас руу</a>
        </p>
      </section>
    );
  else if (!user)
    page = (
      <section className="state-card">
        <h1>Нэвтрэх шаардлагатай</h1>
        <p>Зар харах, нийтлэхийн тулд сургуулийн и-мэйлээр баталгаажсан бүртгэлээр нэвтэрнэ үү.</p>
        <div className="actions">
          <a className="button-link" href="/login">
            Нэвтрэх
          </a>
          <a href="/register">Бүртгэл үүсгэх</a>
        </div>
      </section>
    );
  else if (chatId || path === '/chats')
    page = <ChatWorkspace key={user.id} user={user} initialChatId={chatId} />;
  else if (path === '/notifications') page = <NotificationsPage key={user.id} />;
  else if (path === '/admin/reports') page = <ModerationPage user={user} />;
  else if (demoMode && path === '/my-posts') page = <MyPostsPage key={user.id} />;
  else if (path === '/posts/new/lost') page = <LostPostPage />;
  else if (path === '/posts/new/found') page = <FoundPostPage />;
  else if (/^\/posts\/[^/]+$/.test(path))
    page = <PostDetailPage user={user} postId={path.split('/')[2]} />;
  else page = <PostsPage />;

  async function logout() {
    if (logoutPending.current) return;
    logoutPending.current = true;
    setLoggingOut(true);
    setError('');
    try {
      await api('logout');
      announceSessionChange();
      window.location.replace('/login');
    } catch (e) {
      setError(authError(e));
      logoutPending.current = false;
      setLoggingOut(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">
        Үндсэн агуулга руу
      </a>
      <header className="site-header">
        <a className="brand" href="/" aria-label="CampusFind нүүр хуудас">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="pin" />
          </span>
          CampusFind
        </a>
        <nav aria-label="Үндсэн цэс">
          <a href="/" aria-current={path === '/' ? 'page' : undefined}>
            <Icon name="home" /> Нүүр
          </a>
          {loading ? (
            <span className="muted">Түр хүлээнэ үү…</span>
          ) : user ? (
            <>
              <a href="/posts" aria-current={path.startsWith('/posts') ? 'page' : undefined}>
                <Icon name="posts" /> Зарууд
              </a>
              {demoMode && (
                <a href="/my-posts" aria-current={path === '/my-posts' ? 'page' : undefined}>
                  <Icon name="folder" /> Миний зарууд
                </a>
              )}
              <a href="/chats" aria-current={path.startsWith('/chats') ? 'page' : undefined}>
                <Icon name="chat" /> Чат
              </a>
              <a
                href="/notifications"
                aria-current={path === '/notifications' ? 'page' : undefined}
              >
                <Icon name="bell" /> Мэдэгдэл
              </a>
              {user.role === 'ADMIN' && <a href="/admin/reports">Зөрчил</a>}
              <div className="user-summary">
                <strong>{user.displayName}</strong>
                <small>{user.studentCodeMasked}</small>
              </div>
              <button className="secondary-button" disabled={loggingOut} onClick={logout}>
                {loggingOut ? 'Гарч байна…' : 'Гарах'}
              </button>
            </>
          ) : (
            <>
              <a href="/login" aria-current={path === '/login' ? 'page' : undefined}>
                Нэвтрэх
              </a>
              <a
                className="button-link"
                href="/register"
                aria-current={path === '/register' ? 'page' : undefined}
              >
                Бүртгүүлэх
              </a>
            </>
          )}
        </nav>
      </header>
      <main id="main-content" tabIndex={-1}>
        {user && error && !publicPath && <ErrorNotice message={error} />}
        {path === '/' && error && (
          <div className="home-session-notice">
            <p role="status">
              Нэвтрэх төлөвийг шалгаж чадсангүй. Та нүүр хуудастай танилцах боломжтой.
            </p>
            <button className="secondary-button" onClick={() => setRetry((n) => n + 1)}>
              Дахин шалгах
            </button>
          </div>
        )}
        {page}
      </main>
      <footer className="site-footer">
        <strong>CampusFind</strong>
        <a href="/#faq">Түгээмэл асуултууд</a>
        <span>Баг 9 · Сургуулийн гээгдсэн, олдсон эд зүйлс</span>
      </footer>
    </>
  );
}
