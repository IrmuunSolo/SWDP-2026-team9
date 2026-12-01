import { useState } from 'react';
import {
  CATEGORY_LABELS,
  LOCATION_LABELS,
  commentSchema,
  chatSchema,
  photoSchema,
  type z,
  type PostView,
  type PublicUser,
} from '@campusfind/contracts';
import { ActionForm, FeedFooter, useAction, useFeed } from '../workflow';
import { api } from '../../api/client';
import { photoSelectionError, localToday } from './shared/postUi';

function Comments({ post }: { post: PostView }) {
  const feed = useFeed<z.infer<typeof commentSchema>>('listComments', { postId: post.id });
  return (
    <section>
      <h2>Нийтийн сэтгэгдэл</h2>
      {feed.items
        .filter((c) => c.postId === post.id)
        .map((c) => (
          <p key={c.id}>
            <strong>
              {c.author.displayName} · {c.author.studentCodeMasked}
            </strong>
            <br />
            {c.body}
          </p>
        ))}
      {!feed.items.length && !feed.busy && !feed.error && <p>Сэтгэгдэл алга.</p>}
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
            <textarea name="body" required maxLength={1000} />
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
    <section>
      <details>
        <summary>Зарын мэдээлэл засах</summary>
        <ActionForm
          id="updatePost"
          params={{ postId: post.id }}
          label="Өөрчлөлт хадгалах"
          onDone={update}
        >
          <label>
            Гарчиг
            <input name="title" defaultValue={post.title} required maxLength={120} />
          </label>
          <label>
            Тайлбар
            <textarea
              name="description"
              defaultValue={post.description}
              required
              maxLength={3000}
            />
          </label>
          <label>
            Ангилал
            <select name="category" defaultValue={post.category}>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Байршил
            <select name="location" defaultValue={post.location}>
              {Object.entries(LOCATION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Огноо
            <input
              name="occurredOn"
              type="date"
              defaultValue={post.occurredOn}
              required
              max={localToday()}
            />
          </label>
        </ActionForm>
      </details>
      {closing ? (
        <ActionForm
          id="closePost"
          params={{ postId: post.id }}
          label="Архивлахыг батлах"
          onDone={update}
        >
          <p>Зарыг жагсаалтаас хасна. Эд зүйл хүлээлцсэнийг хоёр тал чатдаа тусдаа батална.</p>
          <button type="button" onClick={() => setClosing(false)}>
            Болих
          </button>
        </ActionForm>
      ) : (
        <button onClick={() => setClosing(true)}>Зар архивлах</button>
      )}
    </section>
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
    <section>
      <h3>Зураг удирдах ({photos.length}/3)</h3>
      {photos.map((p, i) => (
        <button
          key={p.id}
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
    </section>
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
    <div className="workflow">
      <button className="secondary-button" onClick={reload}>
        Зарын төлөв шинэчлэх
      </button>
      {author && active && (
        <>
          <EditPost post={post} update={update} />
          <Photos post={post} update={update} />
        </>
      )}
      {author && active && post.type === 'FOUND' && (
        <details>
          <summary>Нууц асуулт тохируулах</summary>
          <ActionForm id="setSecret" params={params} label="Асуулт хадгалах" reset>
            <label>
              Нууц асуулт
              <input name="question" maxLength={200} required />
            </label>
            <label>
              Зөв хариу
              <input type="password" autoComplete="off" name="answer" maxLength={200} required />
            </label>
          </ActionForm>
        </details>
      )}
      {!author && active && post.type === 'FOUND' && (
        <ActionForm<z.infer<typeof chatSchema>>
          id="createChat"
          body={() => ({ postId: post.id })}
          label="Нийтлэгчтэй чатлах"
          onDone={(c) => window.location.assign('/chats/' + c.id)}
        >
          {null}
        </ActionForm>
      )}
      {post.status === 'CLOSED' && (
        <p>
          {post.closedReason === 'AUTHOR_ARCHIVED'
            ? 'Нийтлэгч зарыг архивласан.'
            : 'Зар хаагдсан. Хүлээлцсэн эсэхийг чатын баталгаанаас шалгана уу.'}
        </p>
      )}
      <Comments post={post} />
      {!author && active && (
        <details>
          <summary>Зөрчил мэдээлэх</summary>
          <ActionForm id="reportPost" params={params} label="Мэдээлэл илгээх" reset>
            <label>
              Шалтгаан
              <textarea name="reason" required minLength={5} maxLength={1000} />
            </label>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
