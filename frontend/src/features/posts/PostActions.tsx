import { useState } from 'react';
import {
  commentSchema,
  chatSchema,
  photoSchema,
  type z,
  type PostView,
  type PublicUser,
} from '@campusfind/contracts';
import { ActionForm, FeedFooter, useAction, useFeed } from '../workflow';
import { api } from '../../api/client';
import { Icon } from '../../Icon';
import { PostEditForm } from './shared/PostEditForm';
import { photoSelectionError } from './shared/postUi';

function Comments({ post }: { post: PostView }) {
  const feed = useFeed<z.infer<typeof commentSchema>>('listComments', { postId: post.id });
  const comments = feed.items.filter((comment) => comment.postId === post.id);
  return (
    <section
      className="post-detail-panel post-detail-discussion"
      aria-labelledby="post-comments-title"
    >
      <h2 id="post-comments-title">Нийтийн сэтгэгдэл</h2>
      {comments.length > 0 && (
        <ul className="post-detail-comments">
          {comments.map((c) => (
            <li key={c.id}>
              <span className="post-detail-avatar" aria-hidden="true">
                {c.author.displayName.trim().charAt(0).toLocaleUpperCase('mn')}
              </span>
              <div>
                <strong>{c.author.displayName}</strong> <small>{c.author.studentCodeMasked}</small>
                <p>{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!comments.length && !feed.busy && !feed.error && <p className="muted">Сэтгэгдэл алга.</p>}
      <FeedFooter {...feed} />
      {post.status === 'ACTIVE' && (
        <ActionForm<z.infer<typeof commentSchema>>
          id="createComment"
          params={{ postId: post.id }}
          label="Сэтгэгдэл нэмэх"
          reset
          onDone={(c) => feed.setItems((old) => [c, ...old.filter((i) => i.id !== c.id)])}
        >
          <label>
            Сэтгэгдэл
            <textarea name="body" required maxLength={1000} rows={3} />
          </label>
          <small>Нууц асуулт, хариу, эзэмшлийн нотолгоог нийтэд бүү бичээрэй.</small>
        </ActionForm>
      )}
    </section>
  );
}
function EditPost({ post, update }: { post: PostView; update: (post: PostView) => void }) {
  const [closing, setClosing] = useState(false);
  return (
    <div className="post-detail-edit">
      <details>
        <summary>Зарын мэдээлэл засах</summary>
        <PostEditForm post={post} onDone={update} />
      </details>
      {closing ? (
        <ActionForm
          id="closePost"
          params={{ postId: post.id }}
          label="Архивлахыг батлах"
          onDone={update}
        >
          <p>Зарыг жагсаалтаас хасна. Эд зүйл хүлээлцсэнийг хоёр тал чатдаа тусдаа батална.</p>
          <button type="button" className="secondary-button" onClick={() => setClosing(false)}>
            Болих
          </button>
        </ActionForm>
      ) : (
        <button className="secondary-button" onClick={() => setClosing(true)}>
          <Icon name="archive" /> Зар архивлах
        </button>
      )}
    </div>
  );
}
function Photos({ post, update }: { post: PostView; update: (p: PostView) => void }) {
  const action = useAction();
  const photos = post.photos;
  const [selection, setSelection] = useState<{ file: File; key: string }>();
  function upload(file: File, key: string) {
    void action.run(async (signal) => {
      const error = photoSelectionError([file], photos?.length ?? 0);
      if (error) throw new Error(error);
      const body = new FormData();
      body.append('file', file);
      const photo = await api<z.infer<typeof photoSchema>>('uploadPhoto', {
        params: { postId: post.id },
        body,
        signal,
        uploadKey: key,
      });
      if (!signal.aborted) {
        setSelection(undefined);
        update({ ...post, photos: [...(photos ?? []).filter((p) => p.id !== photo.id), photo] });
      }
    });
  }
  if (!photos) return null;
  return (
    <div className="post-detail-photo-admin">
      <h3>Зураг удирдах ({photos.length}/3)</h3>
      <div className="post-detail-photo-buttons">
        {photos.map((p, i) => (
          <button
            key={p.id}
            className="secondary-button"
            disabled={action.pending}
            onClick={() =>
              void action.run(async (signal) => {
                await api('deletePhoto', { params: { postId: post.id, photoId: p.id }, signal });
                if (!signal.aborted)
                  update({ ...post, photos: photos.filter((other) => other.id !== p.id) });
              })
            }
          >
            {i + 1}-р зургийг устгах
          </button>
        ))}
      </div>
      {photos.length < 3 && (
        <label>
          Зураг нэмэх
          <input
            type="file"
            accept="image/jpeg,image/png"
            disabled={action.pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const key = crypto.randomUUID();
              setSelection({ file, key });
              upload(file, key);
            }}
          />
        </label>
      )}
      {selection && !action.pending && (
        <button onClick={() => upload(selection.file, selection.key)}>
          Сонгосон зургийг дахин илгээх
        </button>
      )}
      <p role="status">{action.pending ? 'Зургийг шинэчилж байна…' : action.message}</p>
    </div>
  );
}
export function PostContact({ post, user }: { post: PostView; user: PublicUser }) {
  if (post.author.id === user.id || post.status !== 'ACTIVE' || post.type !== 'FOUND') return null;
  return (
    <ActionForm<z.infer<typeof chatSchema>>
      id="createChat"
      body={() => ({ postId: post.id })}
      label={
        <>
          <Icon name="chat" /> Нийтлэгчтэй чатлах
        </>
      }
      onDone={(chat) => window.location.assign('/chats/' + chat.id)}
    >
      {null}
    </ActionForm>
  );
}
export function PostActions({
  post,
  user,
  update,
  reload,
}: {
  post: PostView;
  user: PublicUser;
  update: (p: PostView) => void;
  reload: () => void;
}) {
  const author = post.author.id === user.id,
    active = post.status === 'ACTIVE',
    params = { postId: post.id };
  return (
    <div className="workflow post-detail-workflow">
      {author && active && (
        <section className="post-detail-panel post-detail-owner" aria-labelledby="post-owner-title">
          <h2 id="post-owner-title">Зар удирдах</h2>
          <EditPost post={post} update={update} />
          <Photos post={post} update={update} />
          {post.type === 'FOUND' && (
            <details>
              <summary>Нууц асуулт тохируулах</summary>
              <ActionForm id="setSecret" params={params} label="Асуулт хадгалах" reset>
                <label>
                  Нууц асуулт
                  <input name="question" maxLength={200} required />
                </label>
                <label>
                  Зөв хариу
                  <input
                    type="password"
                    autoComplete="off"
                    name="answer"
                    maxLength={200}
                    required
                  />
                </label>
              </ActionForm>
            </details>
          )}
        </section>
      )}
      {post.status === 'CLOSED' && (
        <p className="post-detail-state">
          {post.closedReason === 'AUTHOR_ARCHIVED'
            ? 'Нийтлэгч зарыг архивласан.'
            : 'Зар хаагдсан. Хүлээлцсэн эсэхийг чатын баталгаанаас шалгана уу.'}
        </p>
      )}
      <Comments post={post} />
      <div className="post-detail-secondary">
        {!author && active && (
          <details>
            <summary>
              <Icon name="flag" /> Зөрчил мэдээлэх
            </summary>
            <ActionForm id="reportPost" params={params} label="Мэдээлэл илгээх" reset>
              <label>
                Шалтгаан
                <textarea name="reason" required minLength={5} maxLength={1000} />
              </label>
            </ActionForm>
          </details>
        )}
        <button className="secondary-button post-detail-refresh" onClick={reload}>
          Зарын төлөв шинэчлэх
        </button>
      </div>
    </div>
  );
}
