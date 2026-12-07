import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { commentInputSchema, type PublicUser } from '@campusfind/contracts';
import { Icon } from '../../Icon';
import { api, ApiError } from '../../api/client';
import { Notice, problem, useAction, useFeed } from '../workflow';
import type { Chat, Message } from './api';
import { Claim, Identity } from './ChatTools';

const time = new Intl.DateTimeFormat('mn-MN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const day = (value: string) => new Date(value).toDateString();
function calendarDate(value: string, includeYear = false) {
  const date = new Date(value);
  const monthDay = [date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('.');
  return includeYear ? date.getFullYear() + '.' + monthDay : monthDay;
}

export const formatChatTime = (value: string) =>
  day(value) === new Date().toDateString() ? time.format(new Date(value)) : calendarDate(value);

export function isParticipant(chat: Chat, user: PublicUser) {
  return (
    chat.participants[0].id !== chat.participants[1].id &&
    chat.participants.some((participant) => participant.id === user.id)
  );
}

export function Avatar({ user }: { user: PublicUser }) {
  return (
    <span className="chat-avatar" aria-hidden="true">
      {Array.from(user.displayName.trim())[0]?.toLocaleUpperCase('mn') ?? '–'}
    </span>
  );
}

export function ChatState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="chat-state">
      <span className="chat-state-icon">
        <Icon name="chat" />
      </span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

type Back = (event: MouseEvent<HTMLAnchorElement>) => void;
type Latest = (chatId: string, message: Message | undefined) => void;
type Tool = 'identity' | 'handover';

function BackLink({ onBack }: { onBack: Back }) {
  return (
    <a href="/chats" className="chat-back" onClick={onBack} aria-label="Ярианы жагсаалт руу">
      <Icon name="arrowLeft" />
    </a>
  );
}

export function ChatConversation({
  chatId,
  user,
  onLatest,
  onBack,
}: {
  chatId: string;
  user: PublicUser;
  onLatest: Latest;
  onBack: Back;
}) {
  const [chat, setChat] = useState<Chat>();
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((previous) => previous + 1);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    void api<Chat>('getChat', { params: { chatId }, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.id !== chatId || !isParticipant(data, user)) {
          setChat(undefined);
          setError('Энэ чатыг харах эрхгүй.');
        } else {
          setChat(data);
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setChat(undefined);
          setError(
            cause instanceof ApiError && cause.status === 403
              ? 'Энэ чатыг харах эрхгүй.'
              : problem(cause),
          );
        }
      });
    return () => controller.abort();
  }, [chatId, user, version]);

  if (!chat)
    return (
      <>
        <div className="chat-state-back">
          <BackLink onBack={onBack} />
        </div>
        <ChatState title={error ? 'Чатыг нээж чадсангүй' : 'Чат ачаалж байна…'}>
          {error && <Notice error={error} reload={refresh} />}
        </ChatState>
      </>
    );

  return <Thread chat={chat} user={user} refresh={refresh} onLatest={onLatest} onBack={onBack} />;
}

function ChatToolDialog({
  tool,
  chat,
  user,
  refresh,
  close,
}: {
  tool: Tool;
  chat: Chat;
  user: PublicUser;
  refresh: () => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const identity = tool === 'identity';
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog className="chat-tool-dialog" ref={ref} aria-labelledby={id} onClose={close}>
      <header>
        <h2 id={id}>{identity ? 'Оролцогчдын код' : 'Эзэмшил ба хүлээлцэх'}</h2>
        <button
          type="button"
          className="chat-icon-button"
          aria-label={identity ? 'Оюутны код нуух' : 'Хаах'}
          onClick={() => ref.current?.close()}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="chat-tool-body">
        {identity ? (
          <Identity chat={chat} />
        ) : (
          <>
            <Claim chat={chat} user={user} refresh={refresh} />
            <button type="button" className="chat-tool-refresh" onClick={refresh}>
              Чатын төлөв шинэчлэх
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}

function Thread({
  chat,
  user,
  refresh,
  onLatest,
  onBack,
}: {
  chat: Chat;
  user: PublicUser;
  refresh: () => void;
  onLatest: Latest;
  onBack: Back;
}) {
  const peer = chat.participants.find((person) => person.id !== user.id)!;
  const feed = useFeed<Message>('listMessages', { chatId: chat.id }, true);
  const [tool, setTool] = useState<Tool>();
  const [draft, setDraft] = useState('');
  const composer = useAction();
  const scroll = useRef<HTMLDivElement>(null);
  const contactHeading = useRef<HTMLHeadingElement>(null);
  const followLatest = useRef(true);
  const messages = useMemo(
    () =>
      feed.items
        .filter(
          (message) =>
            message.chatId === chat.id &&
            chat.participants.some((person) => person.id === message.senderId),
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [chat.id, chat.participants, feed.items],
  );
  const latest = messages.at(-1);

  useLayoutEffect(() => {
    contactHeading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!feed.busy && !feed.error) onLatest(chat.id, latest);
  }, [chat.id, feed.busy, feed.error, latest, onLatest]);
  useLayoutEffect(() => {
    if (scroll.current && followLatest.current)
      scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [latest?.id]);

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = commentInputSchema.safeParse({ body: draft });
    if (!result.success) return;
    void composer.run(async (signal) => {
      const sent = await api<Message>('sendMessage', {
        params: { chatId: chat.id },
        body: result.data,
        signal,
      });
      if (signal.aborted) return;
      followLatest.current = true;
      setDraft('');
      feed.setItems((items) =>
        items.some((item) => item.id === sent.id) ? items : [...items, sent],
      );
      feed.load();
    });
  }

  return (
    <section className="chat-thread" aria-label="Хувийн чат">
      <header className="chat-thread-head">
        <div className="chat-peer">
          <BackLink onBack={onBack} />
          <Avatar user={peer} />
          <h2 ref={contactHeading} tabIndex={-1}>
            {peer.displayName}
          </h2>
        </div>
        <div className="chat-toolbar">
          <a href={'/posts/' + chat.postId} aria-label="Холбогдох зар" title="Холбогдох зар">
            <Icon name="link" />
            <span>Холбогдох зар</span>
          </a>
          <button
            type="button"
            aria-label="Оролцогчдын код харах"
            title="Оролцогчдын код харах"
            onClick={() => setTool('identity')}
          >
            <Icon name="userCode" />
            <span>Оролцогчдын код харах</span>
          </button>
          <button
            type="button"
            className="chat-claim-button"
            aria-label="Эзэмшил ба хүлээлцэх"
            title="Эзэмшил ба хүлээлцэх"
            onClick={() => setTool('handover')}
          >
            <Icon name="handover" />
            <span>Хүлээлцэх</span>
          </button>
        </div>
      </header>

      <div
        className="chat-transcript"
        ref={scroll}
        tabIndex={0}
        role="log"
        aria-label="Мессежүүд"
        onScroll={(event) => {
          const target = event.currentTarget;
          followLatest.current = target.scrollHeight - target.scrollTop - target.clientHeight < 56;
        }}
      >
        {!messages.length && !feed.error && (
          <ChatState title={feed.busy ? 'Мессеж ачаалж байна…' : 'Мессеж алга.'}>
            {!feed.busy && <p>Доорх талбарт эхний мессежээ бичээрэй.</p>}
          </ChatState>
        )}
        {messages.map((message, index) => (
          <Fragment key={message.id}>
            {(index === 0 || day(messages[index - 1].createdAt) !== day(message.createdAt)) && (
              <div className="chat-date">
                <time dateTime={message.createdAt}>{calendarDate(message.createdAt, true)}</time>
              </div>
            )}
            <div className="chat-message" data-own={message.senderId === user.id}>
              <div className="chat-bubble">
                <span className="chat-sr-only">
                  {message.senderId === user.id ? 'Та' : peer.displayName}
                </span>
                <p>{message.body}</p>
                <time dateTime={message.createdAt}>{time.format(new Date(message.createdAt))}</time>
              </div>
            </div>
          </Fragment>
        ))}
        {feed.error && <Notice error={feed.error} reload={feed.load} />}
        {feed.more && !feed.error && (
          <button
            type="button"
            className="chat-tool-refresh"
            onClick={feed.load}
            disabled={feed.busy}
          >
            Цааш унших
          </button>
        )}
      </div>

      <form className="chat-composer" onSubmit={send}>
        <div className="chat-composer-controls">
          <textarea
            name="body"
            aria-label="Мессеж"
            placeholder="Мессеж бичих…"
            rows={1}
            maxLength={1000}
            required
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (draft.trim() && !composer.pending) event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            aria-label="Мессеж илгээх"
            title="Мессеж илгээх"
            disabled={composer.pending || !draft.trim()}
          >
            <Icon name="send" />
          </button>
        </div>
        {composer.pending && (
          <span className="chat-sr-only" role="status">
            Илгээж байна…
          </span>
        )}
        {composer.message && <p role="alert">{composer.message}</p>}
      </form>
      {tool && (
        <ChatToolDialog
          tool={tool}
          chat={chat}
          user={user}
          refresh={refresh}
          close={() => setTool(undefined)}
        />
      )}
    </section>
  );
}
