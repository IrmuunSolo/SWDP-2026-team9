import { notificationSchema, type z } from '@campusfind/contracts';
import { ActionForm, FeedFooter, useFeed } from '../workflow';
type Notification = z.infer<typeof notificationSchema>;
const labels: Record<string, string> = {
  PostCreated: 'Таны зартай төстэй зар нийтлэгдлээ',
  ChatMessageCreated: 'Шинэ мессеж ирлээ',
  HandoverConfirmed: 'Хүлээлцэх баталгаа шинэчлэгдлээ',
};
export function NotificationsPage() {
  const feed = useFeed<Notification>('listNotifications', {});
  return (
    <section className="workflow">
      <h1>Мэдэгдэл</h1>
      {!feed.busy && !feed.error && !feed.items.length && <p>Танд мэдэгдэл ирээгүй байна.</p>}
      {feed.items.map((n) => (
        <article key={n.id}>
          <h2>
            {Object.hasOwn(labels, n.type) ? labels[n.type] : 'Бүртгэлтэй холбоотой мэдэгдэл'}
          </h2>
          <p>
            {n.readAt ? 'Уншсан' : 'Уншаагүй'} · {new Date(n.createdAt).toLocaleString('mn-MN')}
          </p>
          {n.postId && <a href={'/posts/' + n.postId}>Зар харах</a>}
          {!n.readAt && (
            <ActionForm<Notification>
              id="readNotification"
              params={{ notificationId: n.id }}
              label="Уншсан болгох"
              onDone={(value) =>
                feed.setItems((items) => items.map((item) => (item.id === value.id ? value : item)))
              }
            >
              {null}
            </ActionForm>
          )}
        </article>
      ))}
      <FeedFooter {...feed} />
      <details>
        <summary>Мэдэгдлийн сувгууд тохируулах</summary>
        <ActionForm
          id="setPreferences"
          label="Тохиргоо хадгалах"
          body={(fields) => ({
            inApp: fields.get('inApp') === 'on',
            email: fields.get('email') === 'on',
          })}
        >
          <p>Хоёр сувгийн хүссэн тохиргоог сонгоно уу.</p>
          {[
            ['inApp', 'Систем дотор'],
            ['email', 'И-мэйлээр'],
          ].map(([name, label]) => (
            <label key={name}>
              {label}
              <select name={name} defaultValue="" required>
                <option value="" disabled>
                  Сонгох
                </option>
                <option value="on">Хүлээн авах</option>
                <option value="off">Хүлээн авахгүй</option>
              </select>
            </label>
          ))}
        </ActionForm>
      </details>
    </section>
  );
}
