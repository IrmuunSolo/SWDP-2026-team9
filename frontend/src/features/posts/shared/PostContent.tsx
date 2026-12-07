import { CATEGORY_LABELS, LOCATION_LABELS, type PostView } from '@campusfind/contracts';

import { UploadedPhoto } from './UploadedPhoto';
import { Icon } from '../../../Icon';
export function PostContent({ post, detail = false }: { post: PostView; detail?: boolean }) {
  const photos = detail ? (post.photos ?? []) : (post.photos?.slice(0, 1) ?? []);
  return (
    <div className={photos.length ? 'post-layout post-layout--with-photos' : 'post-layout'}>
      <div className="post-copy">
        <div className="post-labels">
          <span data-kind={post.type}>{post.type === 'LOST' ? 'Гээгдсэн' : 'Олдсон'}</span>
          <span>
            <Icon name={post.category === 'KEYS' ? 'key' : 'tag'} />{' '}
            {CATEGORY_LABELS[post.category]}
          </span>
        </div>
        {detail ? (
          <h1>{post.title}</h1>
        ) : (
          <h2>
            <a href={`/posts/${post.id}`}>{post.title}</a>
          </h2>
        )}
        <p className="post-description">{post.description}</p>
        <p>
          {LOCATION_LABELS[post.location]} ·{' '}
          <time dateTime={post.occurredOn}>{post.occurredOn}</time>
        </p>
        <small>
          {post.author.displayName} · {post.author.studentCodeMasked}
        </small>
        {post.type === 'FOUND' && (
          <p>
            {post.handoverMethod === 'GUARD'
              ? `Жижүүрт өгсөн: ${post.guardLocation ? LOCATION_LABELS[post.guardLocation] : ''}`
              : 'Эзэнтэй биечлэн уулзана'}
          </p>
        )}
        {detail && !post.photos && (
          <p className="muted">Зураг харах боломж хараахан бэлэн болоогүй байна.</p>
        )}
      </div>
      {photos.length > 0 && (
        <div className="post-photo-rail">
          {photos.map((p) => (
            <div className="photo-item" key={p.id}>
              <UploadedPhoto photoId={p.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
