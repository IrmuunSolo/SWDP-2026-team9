import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

export async function workflows(page, base, output, author, basePost, png) {
  const owner = { ...author, id: randomUUID(), displayName: 'Нэхэмжлэгч' };
  let actor = owner;
  const chat = {
    id: randomUUID(),
    postId: basePost.id,
    participants: [author, owner],
    createdAt: basePost.createdAt,
    claimVerified: false,
    handoverId: null,
  };
  const photo = { id: randomUUID(), mimeType: 'image/png', bytes: png.length, url: '/unused' };
  const post = { ...basePost, type: 'FOUND', photos: [photo], handoverMethod: 'MEET' };
  const handover = {
    id: randomUUID(),
    postId: post.id,
    ownerId: owner.id,
    finderId: author.id,
    ownerConfirmed: false,
    finderConfirmed: false,
    completedAt: null,
  };
  const report = {
    id: randomUUID(),
    postId: post.id,
    reason: 'Тест мэдээлэл',
    status: 'OPEN',
    createdAt: post.createdAt,
    reportedAuthorId: author.id,
  };
  const notification = {
    id: randomUUID(),
    type: 'ChatMessageCreated',
    postId: post.id,
    readAt: null,
    createdAt: post.createdAt,
  };
  const messages = [],
    comments = [];
  let attempts = 0,
    reads = 0,
    blockCalls = 0,
    preferences;
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      p = new URL(req.url()).pathname.replace('/api/v1', ''),
      get = req.method() === 'GET';
    const ok = (data) => route.fulfill({ json: { data } }),
      fail = (status) =>
        route.fulfill({
          status,
          json: { error: { message: 'Алдаа', code: 'TEST', requestId: 'qa' } },
        });
    if (p === '/users/me') return ok(actor);
    if (p === '/posts/' + post.id) {
      if (!get) {
        const patch = req.postDataJSON();
        assert.deepEqual(Object.keys(patch).sort(), [
          'category',
          'description',
          'location',
          'occurredOn',
          'title',
        ]);
        Object.assign(post, patch);
      }
      return ok(post);
    }
    if (p.startsWith('/posts/') && p.includes('/photos/')) {
      post.photos = [];
      return ok({ message: 'ok' });
    }
    if (p.endsWith('/photos')) {
      post.photos = [photo];
      assert.ok(req.headers()['idempotency-key']);
      return ok(photo);
    }
    if (p === '/photos/' + photo.id) return route.fulfill({ contentType: 'image/png', body: png });
    if (p.endsWith('/comments')) {
      if (!get)
        comments.push({
          id: randomUUID(),
          postId: post.id,
          author: actor,
          body: req.postDataJSON().body,
          createdAt: post.createdAt,
        });
      return ok(get ? comments : comments.at(-1));
    }
    if (p.endsWith('/reports') && p.startsWith('/posts/')) return ok(report);
    if (p === '/chats') return ok(get ? [chat] : chat);
    if (p === '/chats/' + chat.id) return ok(chat);
    if (p.endsWith('/messages')) {
      if (get) {
        reads++;
        const after = new URL(req.url()).searchParams.get('after');
        return ok(messages.slice(after ? messages.findIndex((m) => m.id === after) + 1 : 0));
      }
      assert.deepEqual(Object.keys(req.postDataJSON()), ['body']);
      messages.push({
        id: randomUUID(),
        chatId: chat.id,
        senderId: actor.id,
        createdAt: post.createdAt,
        body: req.postDataJSON().body,
      });
      return ok(messages.at(-1));
    }
    if (p.endsWith('/identity')) return ok([{ userId: owner.id, studentCode: 'T123456789' }]);
    if (p.endsWith('/secret')) return ok({ question: 'Ямар тэмдэгтэй вэ?', hasSecret: true });
    if (p.endsWith('/verify-claim')) {
      attempts++;
      if (attempts === 2) return fail(429);
      chat.claimVerified = attempts > 2;
      return ok({ verified: chat.claimVerified });
    }
    if (p.endsWith('/owner')) {
      assert.deepEqual(req.postDataJSON(), { chatId: chat.id });
      chat.handoverId = handover.id;
      return ok(handover);
    }
    if (p.endsWith('/confirm')) {
      if (actor.id === owner.id) handover.ownerConfirmed = true;
      else handover.finderConfirmed = true;
      if (handover.finderConfirmed && handover.ownerConfirmed)
        handover.completedAt = post.createdAt;
      return ok(handover);
    }
    if (p === '/handovers/' + handover.id) return ok(handover);
    if (p.endsWith('/close')) return fail(409);
    if (p === '/notifications') {
      if (new URL(req.url()).searchParams.has('after')) return ok([]);
      return ok([
        notification,
        ...Array.from({ length: 19 }, () => ({
          ...notification,
          id: randomUUID(),
          readAt: post.createdAt,
        })),
      ]);
    }
    if (p.endsWith('/read')) {
      notification.readAt = post.createdAt;
      return ok(notification);
    }
    if (p.endsWith('notification-preferences')) {
      preferences = req.postDataJSON();
      return ok(preferences);
    }
    if (p === '/admin/reports') return ok([report]);
    if (p === '/admin/reports/' + report.id) {
      report.status = 'RESOLVED';
      return ok(report);
    }
    if (p.endsWith('/block')) {
      blockCalls++;
      assert.equal(p, '/admin/users/' + author.id + '/block');
      return ok({ message: 'ok' });
    }
    throw new Error('Unexpected fixture request ' + p);
  });
  const see = (text) => page.getByText(text, { exact: false }).first().waitFor();
  const transcript = page.getByRole('log', { name: 'Мессежүүд' });
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const go = (path) => page.goto(base + path);
  const openHandover = () => click('Эзэмшил ба хүлээлцэх');
  await go('/posts/' + post.id);
  await page.locator('.photo-item img').waitFor();
  await page.reload();
  await page.locator('.photo-item img').waitFor();
  assert.equal(await page.getByText('Зарын мэдээлэл засах').count(), 0);
  await page.getByLabel('Сэтгэгдэл', { exact: true }).fill('<b>Олдсон уу?</b>');
  await click('Сэтгэгдэл нэмэх');
  await see('<b>Олдсон уу?</b>');
  await page.getByText('Зөрчил мэдээлэх', { exact: true }).click();
  await page.getByLabel('Шалтгаан', { exact: true }).fill('Буруу мэдээлэл');
  await click('Мэдээлэл илгээх');
  await click('Нийтлэгчтэй чатлах');
  await page.getByRole('region', { name: 'Хувийн чат' }).waitFor();
  await page.getByLabel('Мессеж', { exact: true }).fill('Миний түлхүүр');
  await page.getByRole('button', { name: 'Мессеж илгээх' }).dblclick();
  await transcript.getByText('Миний түлхүүр', { exact: true }).waitFor();
  assert.equal(messages.length, 1);
  messages.push({
    id: randomUUID(),
    chatId: chat.id,
    senderId: author.id,
    createdAt: post.createdAt,
    body: 'Шинэ хариу',
  });
  await transcript.getByText('Шинэ хариу', { exact: true }).waitFor();
  await click('Оролцогчдын код харах');
  await see(owner.displayName + ' · T123456789');
  await click('Оюутны код нуух');
  await openHandover();
  const answer = page.getByLabel('Таны хариу');
  await answer.fill('туршилтын хариу');
  assert.equal(await answer.getAttribute('type'), 'password');
  await click('Хариуг харуулах');
  assert.equal(await answer.getAttribute('type'), 'text');
  assert.equal(await answer.inputValue(), 'туршилтын хариу');
  await click('Хариуг нуух');
  assert.equal(await answer.getAttribute('type'), 'password');
  assert.equal(await answer.inputValue(), 'туршилтын хариу');
  for (const state of [
    'Хариу буруу байна.',
    'Оролдлогын хязгаарт хүрлээ. Хэсэг хугацааны дараа дахин оролдоно уу.',
    'Эзэмшил баталгаажсан.',
  ]) {
    await answer.fill('туршилтын хариу');
    await click('Хариугаа шалгуулах');
    await see(state);
  }
  assert.ok(!page.url().includes('хариу'));
  assert.equal(await page.evaluate(() => globalThis.localStorage.length), 0);
  actor = author;
  await page.reload();
  await openHandover();
  await click('Энэ хүнийг эзэмшигчээр сонгох');
  await click('Хүлээлцсэнээ батлах');
  await see('Олсон хүн · Баталсан');
  await page.reload();
  await openHandover();
  await see('Олсон хүн · Баталсан');
  assert.equal(await page.getByRole('button', { name: 'Хүлээлцсэнээ батлах' }).count(), 0);
  actor = owner;
  await page.reload();
  await openHandover();
  await click('Хүлээлцсэнээ батлах');
  await see('Хоёр тал хүлээлцэж дууссан.');
  await page.screenshot({ path: join(output, 'handover-mobile.png') });
  assert.ok(
    await page.evaluate(
      () => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth,
    ),
  );
  actor = author;
  await go('/posts/' + post.id);
  await page.getByText('Зарын мэдээлэл засах').click();
  await page.getByLabel('Гарчиг').fill('Зассан гарчиг');
  await click('Өөрчлөлт хадгалах');
  await page.getByRole('heading', { name: 'Зассан гарчиг' }).waitFor();
  await click('1-р зургийг устгах');
  await see('Зураг удирдах (0/3)');
  await page
    .getByLabel('Зураг нэмэх')
    .setInputFiles({ name: 'proof.png', mimeType: 'image/png', buffer: png });
  await see('Зураг удирдах (1/3)');
  await click('Зар архивлах');
  await click('Архивлахыг батлах');
  await page.getByText(/Төлөв өөрчлөгдсөн/).waitFor();
  await go('/notifications');
  await click('Цааш унших');
  await page.getByRole('button', { name: 'Цааш унших' }).waitFor({ state: 'hidden' });
  await click('Уншсан болгох');
  await page
    .getByText(/^Уншсан ·/)
    .first()
    .waitFor();
  await page.getByText('Мэдэгдлийн сувгууд тохируулах').click();
  await page.getByLabel('Систем дотор').selectOption('on');
  await page.getByLabel('И-мэйлээр').selectOption('off');
  await click('Тохиргоо хадгалах');
  await see('Хадгаллаа.');
  assert.deepEqual(preferences, { inApp: true, email: false });
  await go('/admin/reports');
  await see('Хандах эрхгүй');
  actor = { ...author, role: 'ADMIN' };
  await page.reload();
  await see('Шийдвэр хүлээж байна');
  assert.equal(await page.getByText('Зарын нийтлэгчийг блоклох').count(), 0);
  actor = { ...owner, role: 'ADMIN' };
  await page.reload();
  await page.getByText('Зарын нийтлэгчийг блоклох').click();
  await page.getByLabel('Блоклох шалтгаан').fill('Тестийн шалтгаан');
  await click('Блоклохыг батлах');
  await see('Хадгаллаа.');
  assert.equal(blockCalls, 1);
  await page.getByLabel('Шийдвэр', { exact: true }).selectOption('DISMISS');
  await page.getByLabel('Шийдвэрийн үндэслэл').fill('Шалгаж дуусгав');
  await click('Шийдвэр хадгалах');
  await see('Шийдвэрлэсэн');
  const last = reads;
  await page.waitForTimeout(5200);
  assert.equal(reads, last);
  const otherChat = { ...chat, id: randomUUID() };
  let release, started;
  const gate = new Promise((resolve) => {
      release = resolve;
    }),
    seen = new Promise((resolve) => {
      started = resolve;
    });
  let liveReads = 0;
  await page.route('**/api/v1/chats/' + chat.id + '/messages*', async (route) => {
    liveReads++;
    started();
    await gate;
    await route
      .fulfill({ json: { data: [{ ...messages[0], body: 'Хуучин чат' }] } })
      .catch(() => {});
  });
  await page.route('**/api/v1/chats/' + otherChat.id, (r) =>
    r.fulfill({ json: { data: otherChat } }),
  );
  await page.route('**/api/v1/chats/' + otherChat.id + '/messages*', (r) =>
    r.fulfill({ json: { data: [] } }),
  );
  await go('/chats/' + chat.id);
  await seen;
  await page.waitForTimeout(5100);
  assert.equal(liveReads, 1);
  await go('/chats/' + otherChat.id);
  await transcript.getByText('Мессеж алга.', { exact: true }).waitFor();
  release();
  assert.equal(await page.getByText('Хуучин чат', { exact: true }).count(), 0);
  actor = { ...owner, id: randomUUID(), role: 'ADMIN' };
  await page.reload();
  await see('Энэ чатыг харах эрхгүй.');
  assert.equal(await page.getByRole('button', { name: 'Оролцогчдын код харах' }).count(), 0);
  console.log(
    'PASS gallery reload, comments, report, chat/send/claim/identity, participant confirmation and reload, archive conflict, preferences, admin gate and block.',
  );
}
