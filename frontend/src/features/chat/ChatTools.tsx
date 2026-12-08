import { useId, useState } from 'react';
import { handoverSchema, type PostView, type PublicUser, type z } from '@campusfind/contracts';
import { ActionForm, Notice, useResource } from '../workflow';
import type { Chat } from './api';

type Handover = z.infer<typeof handoverSchema>;

export function Identity({ chat }: { chat: Chat }) {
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
export function Claim({
  chat,
  user,
  refresh,
}: {
  chat: Chat;
  user: PublicUser;
  refresh: () => void;
}) {
  const params = { chatId: chat.id };
  const post = useResource<PostView>('getPost', { postId: chat.postId });
  const secret = useResource<{ hasSecret: boolean; question: string | null }>('getSecret', params);
  const [assigned, setAssigned] = useState(''),
    [result, setResult] = useState<boolean>();
  const answerId = useId();
  const [showAnswer, setShowAnswer] = useState(false);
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
          onDone={(v) => {
            setShowAnswer(false);
            setResult(v.verified);
            if (v.verified) refresh();
          }}
        >
          <div className="form-field">
            <label htmlFor={answerId}>Таны хариу</label>
            <div className="password-input">
              <input
                id={answerId}
                name="answer"
                type={showAnswer ? 'text' : 'password'}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={200}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showAnswer ? 'Хариуг нуух' : 'Хариуг харуулах'}
                aria-controls={answerId}
                onClick={() => setShowAnswer((visible) => !visible)}
              >
                {showAnswer ? 'Нуух' : 'Харах'}
              </button>
            </div>
          </div>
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
          onDone={(h) => {
            setAssigned(h.id);
            refresh();
          }}
        >
          <p>Нэхэмжлэгч · {chat.participants.find((p) => p.id !== user.id)?.displayName}</p>
        </ActionForm>
      )}
    </section>
  );
}
