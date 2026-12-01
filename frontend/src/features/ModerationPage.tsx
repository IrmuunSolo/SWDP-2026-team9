import { reportSchema, type PublicUser, type z } from '@campusfind/contracts';
import { ActionForm, FeedFooter, useFeed } from './workflow';
type Report = z.infer<typeof reportSchema>;
export function ModerationPage({ user }: { user: PublicUser }) {
  return user.role === 'ADMIN' ? (
    <Reports key={user.id} user={user} />
  ) : (
    <section>
      <h1>Хандах эрхгүй</h1>
      <a href="/posts">Зарууд руу буцах</a>
    </section>
  );
}
function Reports({ user }: { user: PublicUser }) {
  const feed = useFeed<Report>('adminReports', {});
  return (
    <section className="workflow">
      <h1>Зөрчлийн мэдээлэл</h1>
      {!feed.items.length && !feed.busy && !feed.error && <p>Шалгах мэдээлэл алга.</p>}
      {feed.items.map((r) => (
        <article key={r.id}>
          <a href={'/posts/' + r.postId}>Мэдээлэгдсэн зар харах</a>
          <p>{r.reason}</p>
          <p>{r.status === 'OPEN' ? 'Шийдвэр хүлээж байна' : 'Шийдвэрлэсэн'}</p>
          {r.status === 'OPEN' && (
            <ActionForm<Report>
              id="moderateReport"
              params={{ reportId: r.id }}
              label="Шийдвэр хадгалах"
              onDone={(value) =>
                feed.setItems((items) => items.map((item) => (item.id === value.id ? value : item)))
              }
            >
              <label>
                Шийдвэр
                <select aria-label="Шийдвэр" name="action" required defaultValue="">
                  <option value="" disabled>
                    Сонгох
                  </option>
                  <option value="HIDE_POST">Зар нуух</option>
                  <option value="DISMISS">Гомдлыг хэрэгсэхгүй болгох</option>
                </select>
              </label>
              <label>
                Шийдвэрийн үндэслэл
                <textarea name="reason" minLength={5} maxLength={1000} required />
              </label>
            </ActionForm>
          )}
          {r.reportedAuthorId && r.reportedAuthorId !== user.id && (
            <details>
              <summary>Зарын нийтлэгчийг блоклох</summary>
              <ActionForm
                id="blockUser"
                params={{ userId: r.reportedAuthorId }}
                label="Блоклохыг батлах"
                reset
                body={(f) => ({ blocked: true, reason: f.get('reason') })}
              >
                <p>Нийтлэгчийн идэвхтэй нэвтрэлтүүд цуцлагдана.</p>
                <label>
                  Блоклох шалтгаан
                  <textarea name="reason" required minLength={5} maxLength={1000} />
                </label>
              </ActionForm>
            </details>
          )}
        </article>
      ))}
      <FeedFooter {...feed} />
      <button onClick={() => window.location.reload()}>Жагсаалтыг шинэчлэх</button>
    </section>
  );
}
