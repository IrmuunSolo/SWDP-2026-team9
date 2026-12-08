import { CATEGORY_LABELS, LOCATION_LABELS, type PostView } from '@campusfind/contracts';
import { ActionForm } from '../../workflow';
import { localToday } from './postUi';

export function PostEditForm({
  post,
  onDone,
}: {
  post: PostView;
  onDone: (post: PostView) => void;
}) {
  return (
    <ActionForm<PostView>
      id="updatePost"
      params={{ postId: post.id }}
      label="Өөрчлөлт хадгалах"
      onDone={onDone}
    >
      <label>
        Гарчиг
        <input name="title" defaultValue={post.title} required maxLength={120} />
      </label>
      <label>
        Тайлбар
        <textarea name="description" defaultValue={post.description} required maxLength={3000} />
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
  );
}
