import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { routes } from '@campusfind/contracts';
import { createServer } from 'vite';

let server;
let base;
const exercised = new Set();

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    mode: 'demo',
    server: { host: '127.0.0.1', port: 0, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  base = 'http://127.0.0.1:' + server.httpServer.address().port;
});
after(() => server?.close());

function browser() {
  const cookies = new Map();
  function headers() {
    return {
      Origin: base,
      'X-CampusFind': 'web',
      Cookie: Array.from(cookies, ([key, value]) => key + '=' + value).join('; '),
    };
  }
  async function call(id, { params = {}, query = {}, body, status, key } = {}) {
    const contract = routes.find((route) => route.id === id);
    const path = contract.path.replace(/\{(\w+)\}/g, (_, name) => params[name]);
    const url = new URL('/api/v1' + path, base);
    url.search = new URLSearchParams(query).toString();
    const requestHeaders = headers();
    if (body && !(body instanceof FormData)) requestHeaders['Content-Type'] = 'application/json';
    if (key) requestHeaders['Idempotency-Key'] = key;
    const res = await fetch(url, {
      method: contract.method.toUpperCase(),
      headers: requestHeaders,
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    for (const cookie of res.headers.getSetCookie()) {
      const [name, value] = cookie.split(';')[0].split('=');
      cookies.set(name, value);
    }
    if (res.ok && contract.output === 'binaryImage') {
      assert.equal(res.status, status ?? contract.success, id);
      exercised.add(id);
      return res.blob();
    }
    const payload = await res.json();
    assert.equal(res.status, status ?? contract.success, id + ': ' + JSON.stringify(payload));
    if (!res.ok) return payload.error;
    exercised.add(id);
    return contract.output.parse(payload.data);
  }

  return {
    call,
    async myPosts(status = 200) {
      const res = await fetch(base + '/api/v1/demo/my-posts', {
        headers: headers(),
        signal: AbortSignal.timeout(8000),
      });
      assert.equal(res.status, status);
      return (await res.json()).data;
    },
    async inbox() {
      const res = await fetch(base + '/__demo/inbox', {
        headers: headers(),
        signal: AbortSignal.timeout(8000),
      });
      assert.equal(res.status, 200);
      return res.text();
    },
  };
}

const password = 'CampusDemo2026!';
const signIn = (client, alias) =>
  client.call('login', { body: { email: alias + '@example.edu', password } });
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/7sAAAAASUVORK5CYII=',
  'base64',
);

test(
  'demo API uses the existing contracts for the full workflow',
  { timeout: 30_000 },
  async () => {
    const claimant = browser();
    const finder = browser();
    const admin = browser();
    const newcomer = browser();
    await newcomer.myPosts(401);
    const claimantId = (await signIn(claimant, 'demo02')).user.id;
    const finderId = (await signIn(finder, 'demo01')).user.id;
    assert.equal((await signIn(admin, 'admin')).user.role, 'ADMIN');
    assert.equal((await claimant.call('me')).id, claimantId);
    const seed = await claimant.call('listPosts');
    assert.equal(seed.meta.total, 20);
    assert.equal(new Set(seed.items.map(({ author }) => author.id)).size, 10);
    const [found] = seed.items;
    assert.equal(seed.items.filter(({ photos }) => photos.length === 1).length, 13);
    assert.deepEqual(found.photos, []);
    const bottle = seed.items.find(({ title }) => title === 'Цэнхэр усны сав');
    const bottlePhoto = await claimant.call('getPhoto', {
      params: { photoId: bottle.photos[0].id },
    });
    assert.equal(bottlePhoto.type, 'image/png');
    assert.equal(bottlePhoto.size, bottle.photos[0].bytes);
    assert.equal(found.author.id, finderId);
    assert.equal(found.type, 'FOUND');
    const ownPosts = await finder.myPosts();
    assert.equal(ownPosts.length, 3);
    assert.ok(ownPosts.every(({ author }) => author.id === finderId));
    assert.ok(ownPosts.some(({ closedReason }) => closedReason === 'AUTHOR_ARCHIVED'));
    assert.ok(!(await claimant.myPosts()).some(({ id }) => id === found.id));

    const query = {
      type: 'FOUND',
      category: 'KEYS',
      location: 'LIBRARY',
      q: 'ТҮЛХҮҮР',
      pageSize: 1,
    };
    const page = await claimant.call('listPosts', { query });
    assert.deepEqual(
      page.items.map(({ id }) => id),
      [found.id],
    );
    assert.ok(
      (await claimant.call('listPosts', { query: { page: 2, pageSize: 5 } })).items[0].id !==
        found.id,
    );

    const registration = {
      displayName: 'Демо шинэ хэрэглэгч',
      email: 'new@example.edu',
      studentCode: 'B999999999',
      password,
    };
    await newcomer.call('register', { body: registration });
    await signInBeforeVerification();
    const token = /verify-email#([a-f0-9]{64})/.exec(await newcomer.inbox())?.[1];
    assert.ok(token);
    await newcomer.call('verifyEmail', { body: { token } });
    await newcomer.call('verifyEmail', { body: { token }, status: 400 });
    await signIn(newcomer, 'new');

    async function signInBeforeVerification() {
      const response = await newcomer.call('login', {
        body: { email: registration.email, password },
        status: 403,
      });
      assert.equal(response.code, 'ACCOUNT_UNAVAILABLE');
    }

    const created = await newcomer.call('createPost', {
      body: {
        type: 'LOST',
        title: 'Туршилтын сав',
        description: 'Номын санд гээсэн.',
        category: 'OTHER',
        location: 'LIBRARY',
        occurredOn: found.occurredOn,
      },
    });
    const postParams = { postId: created.id };
    await claimant.call('updatePost', {
      params: postParams,
      body: { title: 'Эрхгүй засвар' },
      status: 403,
    });
    assert.equal(
      (await newcomer.call('updatePost', { params: postParams, body: { title: 'Цэнхэр сав' } }))
        .title,
      'Цэнхэр сав',
    );
    const form = new FormData();
    form.append('file', new Blob([png], { type: 'image/png' }), 'demo.png');
    const photo = await newcomer.call('uploadPhoto', {
      params: postParams,
      body: form,
      key: 'test-image',
    });
    assert.equal(
      (await newcomer.call('uploadPhoto', { params: postParams, body: form, key: 'test-image' }))
        .id,
      photo.id,
    );
    const blob = await claimant.call('getPhoto', { params: { photoId: photo.id } });
    assert.equal(blob.type, 'image/png');
    assert.deepEqual(Buffer.from(await blob.arrayBuffer()), png);
    assert.equal((await newcomer.call('getPost', { params: postParams })).photos.length, 1);
    await newcomer.call('deletePhoto', { params: { ...postParams, photoId: photo.id } });
    assert.equal((await newcomer.call('getPost', { params: postParams })).photos.length, 0);
    assert.equal(
      (await newcomer.call('closePost', { params: postParams })).closedReason,
      'AUTHOR_ARCHIVED',
    );
    await claimant.call('getPost', { params: postParams, status: 404 });

    const target = { postId: found.id };
    assert.equal((await claimant.call('listComments', { params: target })).length, 1);
    await claimant.call('createComment', { params: target, body: { body: 'Туршилтын сэтгэгдэл' } });
    assert.equal(
      (await claimant.call('listComments', { params: target }))[0].body,
      'Туршилтын сэтгэгдэл',
    );
    const chat = await claimant.call('createChat', { body: target });
    const chatParams = { chatId: chat.id };
    assert.ok((await claimant.call('listChats')).some((item) => item.id === chat.id));
    await admin.call('chatIdentity', { params: chatParams, status: 403 });
    assert.deepEqual(
      (await finder.call('chatIdentity', { params: chatParams })).map((item) => item.userId),
      [finderId, claimantId],
    );
    const notices = await claimant.call('listNotifications');
    assert.equal(notices.length, 20);
    assert.ok(
      (await claimant.call('listNotifications', { query: { after: notices.at(-1).id } })).length >
        0,
    );
    assert.ok(
      (await claimant.call('readNotification', { params: { notificationId: notices[0].id } }))
        .readAt,
    );
    await claimant.call('setPreferences', { body: { inApp: false, email: true } });
    await finder.call('sendMessage', { params: chatParams, body: { body: 'Демо хариу' } });
    assert.equal(
      (await claimant.call('listMessages', { params: chatParams })).at(-1).body,
      'Демо хариу',
    );
    assert.match(await claimant.inbox(), /Шинэ мессеж ирлээ/);

    assert.equal((await claimant.call('getSecret', { params: chatParams })).hasSecret, true);
    await finder.call('setSecret', {
      params: target,
      body: { question: 'Оосор ямар өнгөтэй вэ?', answer: 'Ногоон' },
    });
    assert.equal(
      (await claimant.call('verifyClaim', { params: chatParams, body: { answer: 'улаан' } }))
        .verified,
      false,
    );
    assert.equal(
      (await claimant.call('verifyClaim', { params: chatParams, body: { answer: ' НОГООН ' } }))
        .verified,
      true,
    );
    const handover = await finder.call('assignOwner', { params: target, body: chatParams });
    assert.equal((await claimant.call('getChat', { params: chatParams })).handoverId, handover.id);
    const handoverParams = { handoverId: handover.id };
    await finder.call('closePost', { params: target, status: 409 });
    await finder.call('confirmHandover', { params: handoverParams });
    assert.equal(
      (await finder.call('confirmHandover', { params: handoverParams })).completedAt,
      null,
    );
    assert.ok((await claimant.call('confirmHandover', { params: handoverParams })).completedAt);
    assert.equal(
      (await claimant.call('getHandover', { params: handoverParams })).ownerConfirmed,
      true,
    );
    assert.equal((await finder.call('getPost', { params: target })).status, 'CLOSED');
    assert.equal(
      (await finder.myPosts()).find(({ id }) => id === found.id).closedReason,
      'HANDOVER_COMPLETED',
    );

    const otherPost = seed.items[2];
    const report = await newcomer.call('reportPost', {
      params: { postId: otherPost.id },
      body: { reason: 'Мэдээллээ шалгана уу.' },
    });
    await newcomer.call('adminReports', { status: 403 });
    assert.ok((await admin.call('adminReports')).some((item) => item.id === report.id));
    assert.equal(
      (
        await admin.call('moderateReport', {
          params: { reportId: report.id },
          body: { action: 'HIDE_POST', reason: 'Демо шийдвэр' },
        })
      ).status,
      'RESOLVED',
    );
    await newcomer.call('getPost', { params: { postId: otherPost.id }, status: 404 });
    await admin.call('blockUser', {
      params: { userId: claimantId },
      body: { blocked: true, reason: 'Демо шийдвэр' },
    });
    await claimant.call('me', { status: 401 });
    await newcomer.call('logout');
    await newcomer.call('me', { status: 401 });

    assert.deepEqual([...exercised].sort(), routes.map(({ id }) => id).sort());
  },
);
