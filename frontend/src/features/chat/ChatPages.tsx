import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { idSchema, z, type PublicUser } from '@campusfind/contracts';
import { Icon } from '../../Icon';
import { api } from '../../api/client';
import { Notice, useResource } from '../workflow';
import {
  ChatConversation,
  ChatState,
  Avatar,
  formatChatTime,
  isParticipant,
} from './ChatConversation';
import type { Chat, Message } from './api';
import './chat.css';

function fromLocation() {
  const path = window.location.pathname;
  const id = path.startsWith('/chats/') ? path.slice('/chats/'.length) : '';
  return idSchema.safeParse(id).success ? id : undefined;
}

function readSeen(userId: string): Record<string, string> {
  try {
    const value = JSON.parse(sessionStorage.getItem('campusfind-chat-seen:' + userId) ?? '{}');
    const result = z.record(idSchema, idSchema).safeParse(value);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

function isPlainNavigation(event: MouseEvent<HTMLAnchorElement>) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function ChatWorkspace({
  user,
  initialChatId,
}: {
  user: PublicUser;
  initialChatId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialChatId);
  const [search, setSearch] = useState('');
  const [previews, setPreviews] = useState<Record<string, Message | null>>({});
  const [seen, setSeen] = useState(() => readSeen(user.id));
  const list = useResource<Chat[]>('listChats');
  const chats = useMemo(
    () => list.data?.filter((chat) => isParticipant(chat, user)),
    [list.data, user],
  );

  useEffect(() => {
    const onPop = () => setSelectedId(fromLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    document.title = (selectedId ? 'Хувийн чат' : 'Миний чатууд') + ' · CampusFind';
  }, [selectedId]);
  useEffect(() => {
    try {
      sessionStorage.setItem('campusfind-chat-seen:' + user.id, JSON.stringify(seen));
    } catch {
      // Keep the current tab's unread state when storage is unavailable.
    }
  }, [seen, user.id]);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      for (const chat of chats ?? []) {
        if (chat.id === selectedId) continue;
        void api<Message[]>('listMessages', {
          params: { chatId: chat.id },
          query: { limit: 1 },
          signal: controller.signal,
        })
          .then((messages) => {
            if (controller.signal.aborted) return;
            const latest = [...messages]
              .reverse()
              .find(
                (message) =>
                  message.chatId === chat.id &&
                  chat.participants.some((participant) => participant.id === message.senderId),
              );
            setPreviews((old) => ({ ...old, [chat.id]: latest ?? null }));
          })
          .catch(() => {
            // The list and participant names stay usable without a preview.
          });
      }
    });
    return () => controller.abort();
  }, [chats, selectedId]);

  const onLatest = useCallback((chatId: string, message: Message | undefined) => {
    setPreviews((old) =>
      old[chatId]?.id === message?.id && chatId in old
        ? old
        : { ...old, [chatId]: message ?? null },
    );
    if (message)
      setSeen((old) => (old[chatId] === message.id ? old : { ...old, [chatId]: message.id }));
  }, []);

  function select(event: MouseEvent<HTMLAnchorElement>, chatId?: string) {
    if (!isPlainNavigation(event)) return;
    event.preventDefault();
    if (selectedId === chatId) return;
    window.history.pushState(null, '', chatId ? '/chats/' + chatId : '/chats');
    setSelectedId(chatId);
  }

  const query = search.trim().toLocaleLowerCase('mn');
  const rows = (chats ?? [])
    .flatMap((chat) => {
      const peer = chat.participants.find((person) => person.id !== user.id);
      if (!peer) return [];
      const latest = previews[chat.id];
      if (
        query &&
        !peer.displayName.toLocaleLowerCase('mn').includes(query) &&
        !latest?.body.toLocaleLowerCase('mn').includes(query)
      )
        return [];
      return [{ chat, peer, latest }];
    })
    .sort((a, b) =>
      (b.latest?.createdAt ?? b.chat.createdAt).localeCompare(
        a.latest?.createdAt ?? a.chat.createdAt,
      ),
    );

  return (
    <section className="chat-page">
      <h1>Чат</h1>
      <div className="chat-workspace" data-selected={Boolean(selectedId)}>
        <aside className="chat-sidebar" aria-labelledby="chat-list-title">
          <div className="chat-sidebar-head">
            <h2 id="chat-list-title">Ярианууд</h2>
            <div className="chat-search">
              <Icon name="search" />
              <input
                type="search"
                aria-label="Чат хайх"
                placeholder="Чат хайх"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
          <div className="chat-sidebar-scroll">
            {!chats ? (
              <Notice {...list} />
            ) : rows.length ? (
              <nav aria-label="Чатны жагсаалт">
                {rows.map(({ chat, peer, latest }) => {
                  const active = chat.id === selectedId;
                  const unread =
                    !active && latest && latest.senderId !== user.id && seen[chat.id] !== latest.id;
                  return (
                    <a
                      key={chat.id}
                      className="chat-row"
                      href={'/chats/' + chat.id}
                      onClick={(event) => select(event, chat.id)}
                      aria-current={active ? 'page' : undefined}
                    >
                      <Avatar user={peer} />
                      <span className="chat-row-copy">
                        <strong>{peer.displayName}</strong>
                        <span className="chat-preview">
                          {latest && latest.senderId === user.id ? 'Та: ' : ''}
                          {latest?.body ?? (latest === null ? 'Мессеж алга.' : 'Хувийн чат')}
                        </span>
                      </span>
                      <span className="chat-row-meta">
                        <time dateTime={latest?.createdAt ?? chat.createdAt}>
                          {formatChatTime(latest?.createdAt ?? chat.createdAt)}
                        </time>
                        {unread && (
                          <span className="chat-unread" role="img" aria-label="Уншаагүй мессеж" />
                        )}
                      </span>
                    </a>
                  );
                })}
              </nav>
            ) : (
              <p className="chat-sidebar-empty">
                {query
                  ? 'Тохирох чат олдсонгүй.'
                  : 'Чат алга. Олдсон зар дээрээс нийтлэгчтэй холбогдоорой.'}
              </p>
            )}
          </div>
        </aside>
        <div className="chat-pane">
          {selectedId ? (
            <ChatConversation
              key={selectedId}
              chatId={selectedId}
              user={user}
              onLatest={onLatest}
              onBack={(event) => select(event)}
            />
          ) : (
            <ChatState title="Чат сонгоно уу">
              {chats && !chats.length ? (
                <a href="/posts">Зарууд харах</a>
              ) : (
                <p>Ярианы жагсаалтаас чатаа сонгоод үргэлжлүүлээрэй.</p>
              )}
            </ChatState>
          )}
        </div>
      </div>
    </section>
  );
}
