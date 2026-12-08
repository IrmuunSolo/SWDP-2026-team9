import { CATEGORY_LABELS, LOCATION_LABELS, type PostView } from '@campusfind/contracts';

import { UploadedPhoto } from './UploadedPhoto';
import { Icon } from '../../../Icon';
export function PostContent({ post }: { post: PostView }) {
  const photo = post.photos?.[0];
  return (
    <div className={photo ? 'post-layout post-layout--with-photos' : 'post-layout'}>
      <div className="post-copy">
        <div className="post-labels">
          <span data-kind={post.type}>{post.type === 'LOST' ? 'Гээгдсэн' : 'Олдсон'}</span>
          <span>
            <Icon name={post.category === 'KEYS' ? 'key' : 'tag'} />{' '}
            {CATEGORY_LABELS[post.category]}
          </span>
        </div>
        <h2>
          <a href={`/posts/${post.id}`}>{post.title}</a>
        </h2>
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
      </div>
      {photo && (
        <div className="post-photo-rail">
          <div className="photo-item">
            <UploadedPhoto key={photo.id} photoId={photo.id} />
          </div>
        </div>
      )}
    </div>
  );
}
