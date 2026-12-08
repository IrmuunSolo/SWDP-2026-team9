import { useEffect, useId, useRef, useState } from 'react';
import { CATEGORY_LABELS, LOCATION_LABELS, type PostView } from '@campusfind/contracts';
import { demoMyPostsRoute } from '../../api/demoRoutes';
import { Icon } from '../../Icon';
import { ActionForm, Notice, useResource } from '../workflow';
import { PostEditForm } from './shared/PostEditForm';
import { UploadedPhoto } from './shared/UploadedPhoto';
import './myPosts.css';

const filters = {
  ALL: 'Бүгд',
  ACTIVE: 'Идэвхтэй',
  CLOSED: 'Хаагдсан',
  HIDDEN: 'Нуусан',
} as const;

type Filter = keyof typeof filters;
type PostAction = { kind: 'edit' | 'archive'; post: PostView };

function statusLabel(post: PostView) {
  if (post.status !== 'CLOSED') return filters[post.status];
  if (post.closedReason === 'AUTHOR_ARCHIVED') return 'Архивласан';
  if (post.closedReason === 'HANDOVER_COMPLETED') return 'Эзэнд нь өгсөн';
  return filters.CLOSED;
}

function MyPostRow({ post, open }: { post: PostView; open: (action: PostAction) => void }) {
  const active = post.status === 'ACTIVE';
  const hidden = post.status === 'HIDDEN';
  const photoId = hidden ? undefined : post.photos?.[0]?.id;
  const fallback = <Icon name={post.category === 'KEYS' ? 'key' : 'tag'} />;
  return (
    <li className="my-post-row">
      <div className="my-post-thumbnail" aria-hidden="true">
        {photoId ? <UploadedPhoto key={photoId} photoId={photoId} fallback={fallback} /> : fallback}
      </div>
      <div className="my-post-summary">
        <h2>{post.title}</h2>
        <p className="my-post-meta">
          <span>
            <Icon name="tag" /> {post.type === 'LOST' ? 'Гээгдсэн' : 'Олдсон'} ·{' '}
            {CATEGORY_LABELS[post.category]}
          </span>
          <span>
            <Icon name="pin" /> {LOCATION_LABELS[post.location]}
          </span>
          <span>
            <Icon name="calendar" />
            <time dateTime={post.occurredOn}>{post.occurredOn}</time>
          </span>
        </p>
      </div>
      <span className="my-post-status" data-status={post.status}>
        {statusLabel(post)}
      </span>
      <div className="my-post-actions">
        {!hidden && (
          <a href={`/posts/${post.id}?from=mine`} className="my-post-view">
            <Icon name="eye" /> Үзэх
          </a>
        )}
        {active && (
          <>
            <button className="secondary-button" onClick={() => open({ kind: 'edit', post })}>
              <Icon name="edit" /> Засах
            </button>
            <button className="secondary-button" onClick={() => open({ kind: 'archive', post })}>
              <Icon name="archive" /> Архивлах
            </button>
          </>
        )}
      </div>
    </li>
  );
}

function ManagePostDialog({
  action: { kind, post },
  onClose,
  onDone,
}: {
  action: PostAction;
  onClose: () => void;
  onDone: (post: PostView) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const labelId = useId();
  const editing = kind === 'edit';
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  function busy() {
    return Boolean(dialog.current?.querySelector('fieldset:disabled'));
  }
  function saved(updated: PostView) {
    dialog.current?.close();
    onDone(updated);
  }

  return (
    <dialog
      ref={dialog}
      className="my-post-dialog"
      aria-labelledby={labelId}
      onClose={onClose}
      onCancel={(event) => {
        if (busy()) event.preventDefault();
      }}
    >
      <div className="my-post-dialog-heading">
        <h2 id={labelId}>{editing ? 'Зарын мэдээлэл засах' : 'Зар архивлах'}</h2>
        <button
          type="button"
          className="secondary-button"
          aria-label="Хаах"
          onClick={() => {
            if (!busy()) dialog.current?.close();
          }}
        >
          <Icon name="close" />
        </button>
      </div>
      <p className="my-post-dialog-name">{post.title}</p>
      {editing ? (
        <PostEditForm post={post} onDone={saved} />
      ) : (
        <ActionForm<PostView>
          id="closePost"
          params={{ postId: post.id }}
          label="Архивлахыг батлах"
          onDone={saved}
        >
          <p>Зар нийтийн жагсаалтаас хасагдаж, таны «Хаагдсан» хэсэгт үлдэнэ.</p>
          <button
            type="button"
            className="secondary-button"
            onClick={() => dialog.current?.close()}
          >
            Болих
          </button>
        </ActionForm>
      )}
    </dialog>
  );
}

export function MyPostsPage() {
  const { data, setData, error, reload } = useResource<PostView[]>(demoMyPostsRoute.id);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');
  const [action, setAction] = useState<PostAction>();
  const [feedback, setFeedback] = useState('');
  const term = query.trim().toLocaleLowerCase('mn');
  const matching = data?.filter(
    (post) =>
      (filter === 'ALL' || post.status === filter) &&
      (!term ||
        [post.title, post.description].some((text) => text.toLocaleLowerCase('mn').includes(term))),
  );

  return (
    <section className="my-posts" aria-labelledby="my-posts-title">
      <div className="my-posts-heading">
        <div>
          <h1 id="my-posts-title">Миний зарууд</h1>
          <p>Өөрийн нийтэлсэн заруудыг харах, засах, архивлах.</p>
        </div>
        <div className="my-post-create">
          <a href="/posts/new/lost" className="secondary-button">
            <Icon name="tag" /> Гээгдсэн зар
          </a>
          <a href="/posts/new/found" className="button-link">
            <Icon name="plus" /> Олдсон зар
          </a>
        </div>
      </div>
      {feedback && (
        <p role="status" className="my-post-feedback">
          {feedback}
        </p>
      )}
      <div className="my-post-list">
        <div className="my-post-toolbar">
          <div className="my-post-filters" role="group" aria-label="Зарын төлөв">
            {(Object.keys(filters) as Filter[]).map((key) => (
              <button
                className="secondary-button"
                key={key}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {filters[key]}
              </button>
            ))}
          </div>
          <label className="my-post-search">
            <Icon name="search" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Зараасаа хайх"
              aria-label="Зараасаа хайх"
            />
          </label>
        </div>
        {!matching ? (
          <div className="my-post-empty">
            <Notice error={error} reload={reload} />
          </div>
        ) : matching.length > 0 ? (
          <ul aria-label="Миний нийтэлсэн зарууд">
            {matching.map((post) => (
              <MyPostRow key={post.id} post={post} open={setAction} />
            ))}
          </ul>
        ) : (
          <div className="my-post-empty" role="status">
            <Icon name={data?.length ? 'search' : 'folder'} />
            <p>{data?.length ? 'Тохирох зар олдсонгүй.' : 'Танд нийтэлсэн зар алга.'}</p>
          </div>
        )}
      </div>
      {action && (
        <ManagePostDialog
          action={action}
          onClose={() => setAction(undefined)}
          onDone={(post) => {
            setData((current) => current?.map((row) => (row.id === post.id ? post : row)));
            setFeedback(
              action.kind === 'edit' ? 'Зарын өөрчлөлтийг хадгаллаа.' : 'Зарыг архивлалаа.',
            );
            setAction(undefined);
          }}
        />
      )}
    </section>
  );
}
