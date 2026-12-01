import { useState } from 'react';
import {
  chatSchema,
  chatMessageSchema,
  handoverSchema,
  type PostView,
  type PublicUser,
  type z,
} from '@campusfind/contracts';
import { ActionForm, FeedFooter, Notice, useFeed, useResource } from '../workflow';
type Chat = z.infer<typeof chatSchema>;
type Handover = z.infer<typeof handoverSchema>;
function member(chat: Chat, user: PublicUser) {
  return (
    chat.participants[0].id !== chat.participants[1].id &&
    chat.participants.some((p) => p.id === user.id)
  );
}
export function ChatsPage({ user }: { user: PublicUser }) {
  const list = useResource<Chat[]>('listChats');
  const chats = list.data?.filter((c) => member(c, user));
  return (
    <section className="workflow">
      <h1>Миний чатууд</h1>
      {chats ? (
        chats.length ? (
          chats.map((c) => (
            <article key={c.id}>
              <a href={'/chats/' + c.id}>
                {c.participants.find((p) => p.id !== user.id)?.displayName} · Чат нээх
              </a>
            </article>
          ))
        ) : (
          <p>Чат алга. Олдсон зар дээрээс нийтлэгчтэй холбогдоорой.</p>
        )
      ) : (
        <Notice {...list} />
      )}
    </section>
  );
}
function Identity({ chat }: { chat: Chat }) {
  const codes = useResource<{ userId: string; studentCode: string }[]>('chatIdentity', {
    chatId: chat.id,
  });
  return codes.data ? (
    <ul>
      {codes.data.map((c) => {
        const p = chat.participants.find((p) => p.id === c.userId);
        return (
          p && (
            <li key={p.id}>
              {p.displayName} · {c.studentCode}
            </li>
          )
        );
      })}
    </ul>
  ) : (
    <Notice {...codes} />
  );
}
function Confirm({ handoverId, chat, user }: { handoverId: string; chat: Chat; user: PublicUser }) {
  const state = useResource<Handover>('getHandover', { handoverId });
  const h = state.data;
  if (!h) return <Notice {...state} />;
  if (
    h.id !== handoverId ||
    h.postId !== chat.postId ||
    h.ownerId === h.finderId ||
    !chat.participants.every((p) => [h.ownerId, h.finderId].includes(p.id))
  )
    return <p role="alert">Хүлээлцэх мэдээлэл энэ чаттай тохирохгүй байна.</p>;
  const confirmed = h.ownerId === user.id ? h.ownerConfirmed : h.finderConfirmed;
  return (
    <section>
      <h3>Эд зүйл хүлээлцэх</h3>
      <p>
        Эзэн · {h.ownerConfirmed ? 'Баталсан' : 'Хүлээгдэж байна'}
        <br />
        Олсон хүн · {h.finderConfirmed ? 'Баталсан' : 'Хүлээгдэж байна'}
      </p>
      {h.completedAt ? (
        <p role="status">Хоёр тал хүлээлцэж дууссан.</p>
      ) : (
        !confirmed && (
          <ActionForm
            id="confirmHandover"
            params={{ handoverId }}
            label="Хүлээлцсэнээ батлах"
            onDone={state.reload}
          >
            <p>Эд зүйлээ биечлэн хүлээлцсэний дараа батална уу.</p>
          </ActionForm>
        )
      )}
      <button onClick={state.reload}>Баталгааг шинэчлэх</button>
    </section>
  );
}
function Claim({ chat, user }: { chat: Chat; user: PublicUser }) {
  const params = { chatId: chat.id };
  const post = useResource<PostView>('getPost', { postId: chat.postId });
  const secret = useResource<{ hasSecret: boolean; question: string | null }>('getSecret', params);
  const [assigned, setAssigned] = useState(''),
    [result, setResult] = useState<boolean>();
  if (chat.handoverId || assigned)
    return <Confirm chat={chat} user={user} handoverId={chat.handoverId || assigned} />;
  if (!post.data) return <Notice {...post} />;
  if (post.data.type !== 'FOUND' || post.data.status !== 'ACTIVE')
    return <p>Энэ зар дээр хүлээлцэх ажиллагаа нээх боломжгүй.</p>;
  if (!secret.data) return <Notice {...secret} />;
  const finder = post.data.author.id === user.id,
    has = secret.data.hasSecret;
  return (
    <section>
      <h3>Эзэмшил нотлох</h3>
      {has ? (
        <p>{secret.data.question}</p>
      ) : (
        <p>Нууц асуулт тохируулаагүй. Эзэмшлийн нотолгоог чатдаа хувиар тохирно уу.</p>
      )}
      {has && !finder && result !== true && !chat.claimVerified && (
        <ActionForm<{ verified: boolean }>
          id="verifyClaim"
          params={params}
          label="Хариугаа шалгуулах"
          reset
          success=""
          onDone={(v) => setResult(v.verified)}
        >
          <label>
            Таны хариу
            <input name="answer" type="password" autoComplete="off" required maxLength={200} />
          </label>
        </ActionForm>
      )}
      {(has || result !== undefined) && (
        <p role="status">
          {result || chat.claimVerified
            ? 'Эзэмшил баталгаажсан.'
            : result === false
              ? 'Хариу буруу байна.'
              : finder
                ? 'Нэхэмжлэгчийн баталгааг хүлээж байна.'
                : ''}
        </p>
      )}
      {finder && (!has || chat.claimVerified) && (
        <ActionForm<Handover>
          id="assignOwner"
          params={{ postId: chat.postId }}
          body={() => ({ chatId: chat.id })}
          label="Энэ хүнийг эзэмшигчээр сонгох"
          onDone={(h) => setAssigned(h.id)}
        >
          <p>Нэхэмжлэгч · {chat.participants.find((p) => p.id !== user.id)?.displayName}</p>
        </ActionForm>
      )}
    </section>
  );
}
function Conversation({
  chat,
  user,
  refresh,
}: {
  chat: Chat;
  user: PublicUser;
  refresh: () => void;
}) {
  const feed = useFeed<z.infer<typeof chatMessageSchema>>(
    'listMessages',
    { chatId: chat.id },
    true,
  );
  const [identity, setIdentity] = useState(false);
  return (
    <>
      <a href={'/posts/' + chat.postId}>Холбогдох зар</a>
      <h2>{chat.participants.find((p) => p.id !== user.id)?.displayName}</h2>
      <button aria-expanded={identity} onClick={() => setIdentity((v) => !v)}>
        {identity ? 'Оюутны код нуух' : 'Оролцогчдын код харах'}
      </button>
      {identity && <Identity chat={chat} />}
      <section>
        <h3>Мессежүүд</h3>
        {feed.items
          .filter((m) => m.chatId === chat.id && chat.participants.some((p) => p.id === m.senderId))
          .map((m) => (
            <p key={m.id}>
              <strong>
                {m.senderId === user.id
                  ? 'Та'
                  : chat.participants.find((p) => p.id === m.senderId)?.displayName}
              </strong>
              <br />
              {m.body}
            </p>
          ))}
        {!feed.items.length && !feed.busy && !feed.error && <p>Мессеж алга.</p>}
        <FeedFooter {...feed} />
        <ActionForm<z.infer<typeof chatMessageSchema>>
          id="sendMessage"
          params={{ chatId: chat.id }}
          label="Мессеж илгээх"
          reset
          onDone={feed.load}
        >
          <label>
            Мессеж
            <textarea name="body" maxLength={1000} required />
          </label>
        </ActionForm>
      </section>
      <Claim chat={chat} user={user} />
      <button onClick={refresh}>Чатын төлөв шинэчлэх</button>
    </>
  );
}
export function ChatPage({ chatId, user }: { chatId: string; user: PublicUser }) {
  const resource = useResource<Chat>('getChat', { chatId });
  const chat = resource.data;
  return (
    <section className="workflow">
      <a href="/chats">← Миний чатууд</a>
      <h1>Хувийн чат</h1>
      {chat ? (
        chat.id === chatId && member(chat, user) ? (
          <Conversation key={chat.id} chat={chat} user={user} refresh={resource.reload} />
        ) : (
          <p role="alert">Энэ чатыг харах эрхгүй.</p>
        )
      ) : (
        <Notice {...resource} />
      )}
    </section>
  );
}
