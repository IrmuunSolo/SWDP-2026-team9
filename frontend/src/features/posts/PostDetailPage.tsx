import { useEffect, useState } from 'react';
import {
  CATEGORY_LABELS,
  idSchema,
  LOCATION_LABELS,
  type PublicUser,
  type PostView,
} from '@campusfind/contracts';
import { api, demoMode } from '../../api/client';
import { Icon } from '../../Icon';
import { ErrorNotice } from '../auth/Feedback';
import { UploadedPhoto } from './shared/UploadedPhoto';
import { postError } from './shared/postUi';
import { PostActions, PostContact } from './PostActions';
import './postDetail.css';

function PostGallery({ photos }: { photos: NonNullable<PostView['photos']> }) {
  const [selectedId, setSelectedId] = useState<string>();
  const selected = photos.find((photo) => photo.id === selectedId) ?? photos[0];
  if (!selected) return null;
  return (
    <div className="post-detail-gallery" role="group" aria-label="Зарын зураг">
      <div className="photo-item post-detail-photo">
        <UploadedPhoto key={selected.id} photoId={selected.id} />
      </div>
      {photos.length > 1 && (
        <div className="post-detail-gallery-controls">
          {photos.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              className="secondary-button"
              aria-label={`${index + 1}-р зураг`}
              aria-pressed={selected.id === photo.id}
              onClick={() => setSelectedId(photo.id)}
            >
              {index + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PostOverview({ post, user }: { post: PostView; user: PublicUser }) {
  const found = post.type === 'FOUND';
  const active = post.status === 'ACTIVE';
  const status = active
    ? 'Идэвхтэй'
    : post.status === 'HIDDEN'
      ? 'Нуусан'
      : post.closedReason === 'AUTHOR_ARCHIVED'
        ? 'Архивласан'
        : 'Хаагдсан';
  const photos = post.photos ?? [];
  return (
    <article
      className="post-detail-overview"
      data-gallery={photos.length > 0}
      aria-labelledby="post-title"
    >
      <div className="post-detail-copy">
        <div className="post-detail-badges">
          <span data-kind={post.type}>
            <Icon name="tag" /> {found ? 'Олдсон' : 'Гээгдсэн'}
          </span>
          <span data-status={post.status}>
            <Icon name={active ? 'check' : 'archive'} /> {status}
          </span>
        </div>
        <h1 id="post-title">{post.title}</h1>
        <p className="post-description">{post.description}</p>
        <dl className="post-detail-meta">
          <div>
            <dt>
              <Icon name="posts" /> Ангилал
            </dt>
            <dd>{CATEGORY_LABELS[post.category]}</dd>
          </div>
          <div>
            <dt>
              <Icon name="pin" /> Байршил
            </dt>
            <dd>{LOCATION_LABELS[post.location]}</dd>
          </div>
          <div>
            <dt>
              <Icon name="calendar" /> Огноо
            </dt>
            <dd>
              <time dateTime={post.occurredOn}>{post.occurredOn}</time>
            </dd>
          </div>
          {found && (
            <div>
              <dt>
                <Icon name="handover" /> Хүлээлцэх
              </dt>
              <dd>
                {post.handoverMethod === 'GUARD'
                  ? `Жижүүрт өгсөн${post.guardLocation ? ': ' + LOCATION_LABELS[post.guardLocation] : ''}`
                  : 'Эзэнтэй биечлэн уулзана'}
              </dd>
            </div>
          )}
        </dl>
        <div className="post-detail-contact">
          <div className="post-detail-author">
            <span className="post-detail-avatar" aria-hidden="true">
              {post.author.displayName.trim().charAt(0).toLocaleUpperCase('mn')}
            </span>
            <div>
              <strong>{post.author.displayName}</strong>
              <small>{post.author.studentCodeMasked}</small>
            </div>
          </div>
          <PostContact post={post} user={user} />
        </div>
      </div>
      <PostGallery photos={photos} />
    </article>
  );
}

export function PostDetailPage({ postId, user }: { postId: string; user: PublicUser }) {
  const [post, setPost] = useState<PostView>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setPost(undefined);
    setError('');
    setLoading(true);
    if (!idSchema.safeParse(postId).success) {
      setError('Зарын холбоос буруу байна.');
      setLoading(false);
      return;
    }
    void api<PostView>('getPost', { params: { postId }, signal: controller.signal })
      .then((data) => {
        if (live) setPost(data);
      })
      .catch((e) => {
        if (live) setError(postError(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [postId, retry]);
  const fromMine = demoMode && new URLSearchParams(window.location.search).get('from') === 'mine';
  return (
    <div className="post-detail-page">
      <a className="post-detail-back" href={fromMine ? '/my-posts' : '/posts'}>
        <Icon name="arrowLeft" /> {fromMine ? 'Миний зарууд' : 'Зарын жагсаалт'}
      </a>
      {loading && (
        <p className="post-detail-state" role="status">
          Зарыг ачаалж байна…
        </p>
      )}
      {error && (
        <div className="post-detail-state">
          <ErrorNotice message={error} />
          <button className="secondary-button" onClick={() => setRetry((n) => n + 1)}>
            Дахин оролдох
          </button>
        </div>
      )}
      {post && (
        <>
          <PostOverview post={post} user={user} />
          <PostActions
            post={post}
            user={user}
            update={setPost}
            reload={() => setRetry((n) => n + 1)}
          />
        </>
      )}
    </div>
  );
}
