import { randomBytes, randomUUID } from 'node:crypto';
import {
  answerInputSchema,
  blockSchema,
  chatInputSchema,
  claimInputSchema,
  commentInputSchema,
  createPostSchema,
  idSchema,
  listQuerySchema,
  loginSchema,
  moderationSchema,
  preferencesSchema,
  registerSchema,
  reportInputSchema,
  secretInputSchema,
  updatePostSchema,
  verifySchema,
  z,
} from '@campusfind/contracts';
import {
  account,
  matchesPassword,
  normalizeAnswer,
  passwordDigest,
  photoRecord,
  timestamp,
  type Account,
  type Chat,
  type DemoState,
} from './data';

const lockDuration = 10 * 60_000;
const maxPhotoBytes = 5 * 1024 * 1024;
const missingPassword = passwordDigest(randomUUID());

export class DemoError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success)
    throw new DemoError(
      400,
      'VALIDATION_ERROR',
      'Оруулсан өгөгдлийг шалгана уу.',
      result.error.issues.map(({ path, message }) => ({ path, message })),
    );
  return result.data;
}

function fail(status: number, code: string, message: string): never {
  throw new DemoError(status, code, message);
}

const notFound = () => fail(404, 'NOT_FOUND', 'Мэдээлэл олдсонгүй.');
const forbidden = () => fail(403, 'FORBIDDEN', 'Энэ үйлдлийг хийх эрхгүй.');
const conflict = (message: string) => fail(409, 'CONFLICT', message);
const success = (message = 'Хадгаллаа.') => ({ message });
const after = z
  .object({
    after: idSchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

function cursorPage<T extends { id: string }>(items: T[], query: unknown) {
  const params = parse(after, query);
  if (!params.after) return items.slice(0, params.limit);
  const index = items.findIndex((item) => item.id === params.after);
  if (index === -1) fail(400, 'VALIDATION_ERROR', 'Үргэлжлүүлэх хуудас олдсонгүй.');
  return items.slice(index + 1, index + 1 + params.limit);
}

export type DemoRequest = {
  route: string;
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
  session?: string;
  uploadKey?: string;
  setCookie: (name: string, value: string, maxAge: number) => void;
};

export function createDemoApi(state: DemoState) {
  const findAccount = (id: string) =>
    state.accounts.find((entry) => entry.user.id === id) ?? notFound();
  const accountFor = (email: string) =>
    state.accounts.find((entry) => entry.email === email.toLowerCase());
  const viewChat = (chat: Chat) => ({
    id: chat.id,
    postId: chat.postId,
    createdAt: chat.createdAt,
    participants: [findAccount(chat.finderId).user, findAccount(chat.claimantId).user],
    claimVerified: chat.verified,
    handoverId: chat.handoverId,
  });
  const isParticipant = (chat: Chat, userId: string) =>
    chat.finderId === userId || chat.claimantId === userId;

  function notify(recipientId: string, type: string, postId: string | null) {
    const { inApp, email } = findAccount(recipientId).preferences;
    const notice = {
      id: randomUUID(),
      recipientId,
      type,
      postId,
      createdAt: timestamp(),
      readAt: null,
    };
    if (inApp) state.notices.unshift(notice);
    if (email) state.mailNotices.unshift(notice);
  }

  function publicAction(request: DemoRequest) {
    const { route, body, setCookie } = request;
    switch (route) {
      case 'register': {
        const input = parse(registerSchema, body);
        const email = input.email.toLowerCase();
        if (!email.endsWith('@example.edu'))
          fail(400, 'INVALID_DOMAIN', 'Демо бүртгэлд example.edu хаяг ашиглана уу.');
        let existing = accountFor(email);
        if (
          existing &&
          (existing.verified ||
            existing.studentCode !== input.studentCode ||
            !matchesPassword(input.password, existing.password))
        )
          conflict('Демо и-мэйл бүртгэгдсэн байна.');
        if (!existing) {
          if (state.accounts.some((entry) => entry.studentCode === input.studentCode))
            conflict('Демо оюутны код бүртгэгдсэн байна.');
          existing = account(
            input.displayName,
            email,
            input.studentCode,
            passwordDigest(input.password),
            'MEMBER',
            false,
          );
          state.accounts.push(existing);
        }
        for (const [token, mail] of state.inbox)
          if (mail.accountId === existing.user.id) state.inbox.delete(token);
        const token = randomBytes(32).toString('hex');
        state.inbox.set(token, { accountId: existing.user.id, expiresAt: Date.now() + 86_400_000 });
        setCookie('campusfind_demo_mail', token, 86_400);
        return success('Бүртгэлийн холбоосыг «Демо и-мэйл» хэсгээс нээнэ үү.');
      }
      case 'verifyEmail': {
        const { token } = parse(verifySchema, body);
        const mail = state.inbox.get(token);
        if (!mail || mail.expiresAt <= Date.now())
          return fail(400, 'INVALID_TOKEN', 'Баталгаажуулах холбоос хүчингүй байна.');
        findAccount(mail.accountId).verified = true;
        state.inbox.delete(token);
        setCookie('campusfind_demo_mail', '', 0);
        return success('И-мэйл баталгаажлаа.');
      }
      case 'login': {
        const { email, password } = parse(loginSchema, body);
        const existing = accountFor(email);
        if (existing && existing.lockedUntil > Date.now())
          fail(429, 'LOGIN_LOCKED', '10 минутын дараа дахин оролдоно уу.');
        if (existing?.lockedUntil) {
          existing.failures = 0;
          existing.lockedUntil = 0;
        }
        const correct = matchesPassword(password, existing?.password ?? missingPassword);
        if (!existing || !correct) {
          if (existing && ++existing.failures >= 5) {
            existing.lockedUntil = Date.now() + lockDuration;
            fail(429, 'LOGIN_LOCKED', '10 минутын дараа дахин оролдоно уу.');
          }
          return fail(401, 'INVALID_CREDENTIALS', 'И-мэйл эсвэл нууц үг буруу.');
        }
        if (!existing.verified || existing.blocked)
          fail(403, 'ACCOUNT_UNAVAILABLE', 'Баталгаажсан, идэвхтэй бүртгэл шаардлагатай.');
        existing.failures = 0;
        if (request.session) state.sessions.delete(request.session);
        const session = randomBytes(32).toString('hex');
        state.sessions.set(session, existing.user.id);
        setCookie('campusfind_demo_session', session, 8 * 3600);
        return { user: existing.user };
      }
      default:
        return notFound();
    }
  }

  function memberAction(request: DemoRequest, actor: Account) {
    const { route, params, query, body } = request;
    const user = actor.user;
    const postDetails = (postId: string) =>
      state.posts.find((entry) => entry.id === postId) ?? notFound();
    const visible = (post: ReturnType<typeof postDetails>) =>
      post.status === 'ACTIVE' && !findAccount(post.author.id).blocked;
    const viewPost = (post: ReturnType<typeof postDetails>) => ({
      ...post,
      photos: state.photos.filter((photo) => photo.postId === post.id).map((photo) => photo.view),
    });
    const own = (postId: string) => {
      const post = postDetails(postId);
      if (post.author.id !== user.id) forbidden();
      if (post.status !== 'ACTIVE') conflict('Зар идэвхтэй төлөвт байх ёстой.');
      return post;
    };
    const readable = (postId: string) => {
      const post = postDetails(postId);
      if (!visible(post) && (post.author.id !== user.id || post.status === 'HIDDEN')) notFound();
      return post;
    };
    const chatForUser = (chatId: string) => {
      const chat = state.chats.find((entry) => entry.id === chatId) ?? notFound();
      if (!isParticipant(chat, user.id)) forbidden();
      return chat;
    };
    const handoverForUser = (id: string) => {
      const handover = state.handovers.find((entry) => entry.id === id) ?? notFound();
      if (![handover.ownerId, handover.finderId].includes(user.id)) forbidden();
      return handover;
    };
    const checkDate = (date?: string) => {
      if (date && date > timestamp().slice(0, 10))
        fail(400, 'VALIDATION_ERROR', 'Ирээдүйн огноо оруулахгүй.');
    };

    switch (route) {
      case 'me':
        return user;
      case 'logout':
        if (request.session) state.sessions.delete(request.session);
        request.setCookie('campusfind_demo_session', '', 0);
        return success('Системээс гарлаа.');
      case 'listPosts': {
        const filters = parse(listQuerySchema, query);
        const term = filters.q?.toLocaleLowerCase('mn');
        const items = state.posts.filter(
          (post) =>
            visible(post) &&
            (!term ||
              (post.title + ' ' + post.description).toLocaleLowerCase('mn').includes(term)) &&
            (!filters.type || post.type === filters.type) &&
            (!filters.category || post.category === filters.category) &&
            (!filters.location || post.location === filters.location) &&
            (!filters.from || post.occurredOn >= filters.from) &&
            (!filters.to || post.occurredOn <= filters.to),
        );
        const offset = (filters.page - 1) * filters.pageSize;
        return {
          items: items.slice(offset, offset + filters.pageSize).map(viewPost),
          meta: { page: filters.page, pageSize: filters.pageSize, total: items.length },
        };
      }
      case 'listMyPosts':
        return state.posts.filter((post) => post.author.id === user.id).map(viewPost);
      case 'createPost': {
        const input = parse(createPostSchema, body);
        checkDate(input.occurredOn);
        const post = {
          ...input,
          id: randomUUID(),
          author: user,
          status: 'ACTIVE' as const,
          createdAt: timestamp(),
          closedReason: null,
          handoverMethod: input.type === 'FOUND' ? input.handoverMethod : null,
          guardLocation: input.type === 'FOUND' ? (input.guardLocation ?? null) : null,
        };
        const recipients = new Set(
          state.posts
            .filter(
              (prior) =>
                visible(prior) &&
                prior.author.id !== user.id &&
                prior.type !== post.type &&
                prior.category === post.category &&
                prior.location === post.location,
            )
            .map((prior) => prior.author.id),
        );
        state.posts.unshift(post);
        for (const recipientId of recipients) notify(recipientId, 'PostCreated', post.id);
        return viewPost(post);
      }
      case 'getPost':
        return viewPost(readable(params.postId));
      case 'updatePost': {
        const post = own(params.postId);
        const patch = parse(updatePostSchema, body);
        checkDate(patch.occurredOn);
        Object.assign(post, patch);
        return viewPost(post);
      }
      case 'closePost': {
        const post = own(params.postId);
        if (state.handovers.some((entry) => entry.postId === post.id && !entry.completedAt))
          conflict('Хүлээлцэх ажиллагаа үргэлжилж байна.');
        post.status = 'CLOSED';
        post.closedReason = 'AUTHOR_ARCHIVED';
        return viewPost(post);
      }
      case 'uploadPhoto': {
        const post = own(params.postId);
        if (!isDemoUpload(body)) return fail(400, 'VALIDATION_ERROR', 'Зургаа сонгоно уу.');
        const photos = state.photos.filter((photo) => photo.postId === post.id);
        const prior =
          request.uploadKey && photos.find((photo) => photo.uploadKey === request.uploadKey);
        if (prior) {
          if (prior.view.mimeType !== body.mimeType || !prior.content.equals(body.content))
            conflict('Энэ түлхүүрээр өөр зураг илгээсэн байна.');
          return prior.view;
        }
        if (photos.length >= 3) conflict('Нэг зарлалд дээд тал нь 3 зураг нэмнэ.');
        const photo = photoRecord(post.id, body.mimeType, body.content, request.uploadKey);
        state.photos.push(photo);
        return photo.view;
      }
      case 'getPhoto': {
        const photo = state.photos.find((entry) => entry.view.id === params.photoId) ?? notFound();
        readable(photo.postId);
        return photo;
      }
      case 'deletePhoto': {
        own(params.postId);
        const index = state.photos.findIndex(
          (entry) => entry.postId === params.postId && entry.view.id === params.photoId,
        );
        if (index < 0) notFound();
        state.photos.splice(index, 1);
        return success('Зураг устлаа.');
      }
      case 'listComments':
        readable(params.postId);
        return cursorPage(
          state.comments.filter((comment) => comment.postId === params.postId),
          query,
        );
      case 'createComment': {
        const post = readable(params.postId);
        if (post.status !== 'ACTIVE') conflict('Хаагдсан зарт сэтгэгдэл нэмэхгүй.');
        const { body: text } = parse(commentInputSchema, body);
        const comment = {
          id: randomUUID(),
          postId: post.id,
          author: user,
          body: text,
          createdAt: timestamp(),
        };
        state.comments.unshift(comment);
        if (post.author.id !== user.id) notify(post.author.id, 'CommentCreated', post.id);
        return comment;
      }
      case 'createChat': {
        const { postId } = parse(chatInputSchema, body);
        const post = readable(postId);
        if (post.type !== 'FOUND' || !visible(post) || post.author.id === user.id) forbidden();
        const existing = state.chats.find(
          (entry) => entry.postId === postId && entry.claimantId === user.id,
        );
        if (existing) return viewChat(existing);
        const chat = {
          id: randomUUID(),
          postId,
          finderId: post.author.id,
          claimantId: user.id,
          createdAt: timestamp(),
          verified: false,
          failures: 0,
          lockedUntil: 0,
          handoverId: null,
        };
        state.chats.unshift(chat);
        return viewChat(chat);
      }
      case 'listChats':
        return state.chats.filter((chat) => isParticipant(chat, user.id)).map(viewChat);
      case 'getChat':
        return viewChat(chatForUser(params.chatId));
      case 'listMessages': {
        const chat = chatForUser(params.chatId);
        const messages = state.messages.filter((entry) => entry.chatId === chat.id);
        if (query.after) return cursorPage(messages, query);
        const { limit } = parse(after, query);
        return messages.slice(-limit);
      }
      case 'sendMessage': {
        const chat = chatForUser(params.chatId);
        const { body: text } = parse(commentInputSchema, body);
        const message = {
          id: randomUUID(),
          chatId: chat.id,
          senderId: user.id,
          body: text,
          createdAt: timestamp(),
        };
        state.messages.push(message);
        notify(
          chat.finderId === user.id ? chat.claimantId : chat.finderId,
          'ChatMessageCreated',
          chat.postId,
        );
        return message;
      }
      case 'chatIdentity': {
        const chat = chatForUser(params.chatId);
        return [chat.finderId, chat.claimantId].map((userId) => ({
          userId,
          studentCode: findAccount(userId).studentCode,
        }));
      }
      case 'getSecret': {
        const chat = chatForUser(params.chatId);
        const question = state.secrets.get(chat.postId)?.question ?? null;
        return { question, hasSecret: question !== null };
      }
      case 'setSecret': {
        const post = own(params.postId);
        if (post.type !== 'FOUND') forbidden();
        if (
          state.chats.some(
            (entry) => entry.postId === post.id && (entry.verified || entry.handoverId),
          )
        )
          conflict('Энэ зарын эзэмшил шалгагдсан байна.');
        const input = parse(secretInputSchema, body);
        state.secrets.set(post.id, {
          question: input.question,
          answer: passwordDigest(normalizeAnswer(input.answer)),
        });
        return success();
      }
      case 'verifyClaim': {
        const chat = chatForUser(params.chatId);
        if (chat.claimantId !== user.id) forbidden();
        const secret = state.secrets.get(chat.postId) ?? notFound();
        if (chat.verified) return { verified: true };
        if (chat.lockedUntil > Date.now()) fail(429, 'CLAIM_LOCKED', 'Оролдлогын хязгаарт хүрлээ.');
        if (chat.lockedUntil) {
          chat.failures = 0;
          chat.lockedUntil = 0;
        }
        const { answer } = parse(answerInputSchema, body);
        chat.verified = matchesPassword(normalizeAnswer(answer), secret.answer);
        if (!chat.verified && ++chat.failures >= 5) {
          chat.lockedUntil = Date.now() + lockDuration;
          fail(429, 'CLAIM_LOCKED', 'Оролдлогын хязгаарт хүрлээ.');
        }
        if (chat.verified) notify(chat.finderId, 'ClaimVerified', chat.postId);
        return { verified: chat.verified };
      }
      case 'assignOwner': {
        const post = own(params.postId);
        if (post.type !== 'FOUND') forbidden();
        const { chatId } = parse(claimInputSchema, body);
        const chat = chatForUser(chatId);
        if (chat.postId !== post.id || chat.finderId !== user.id) forbidden();
        if (state.secrets.has(post.id) && !chat.verified)
          conflict('Эзэмшлийг эхлээд баталгаажуулна уу.');
        if (chat.handoverId) return handoverForUser(chat.handoverId);
        if (state.handovers.some((entry) => entry.postId === post.id))
          conflict('Эзэмшигч сонгогдсон байна.');
        const handover = {
          id: randomUUID(),
          postId: post.id,
          finderId: user.id,
          ownerId: chat.claimantId,
          finderConfirmed: false,
          ownerConfirmed: false,
          completedAt: null,
        };
        chat.handoverId = handover.id;
        state.handovers.push(handover);
        notify(chat.claimantId, 'OwnerAssigned', post.id);
        return handover;
      }
      case 'getHandover':
        return handoverForUser(params.handoverId);
      case 'confirmHandover': {
        const handover = handoverForUser(params.handoverId);
        if (handover.completedAt) return handover;
        const finder = user.id === handover.finderId;
        if (finder ? handover.finderConfirmed : handover.ownerConfirmed) return handover;
        if (finder) handover.finderConfirmed = true;
        else handover.ownerConfirmed = true;
        notify(finder ? handover.ownerId : handover.finderId, 'HandoverConfirmed', handover.postId);
        if (handover.finderConfirmed && handover.ownerConfirmed) {
          handover.completedAt = timestamp();
          const post = postDetails(handover.postId);
          post.status = 'CLOSED';
          post.closedReason = 'HANDOVER_COMPLETED';
        }
        return handover;
      }
      case 'listNotifications':
        return cursorPage(
          state.notices.filter((notice) => notice.recipientId === user.id),
          query,
        );
      case 'readNotification': {
        const notice =
          state.notices.find(
            (entry) => entry.id === params.notificationId && entry.recipientId === user.id,
          ) ?? notFound();
        notice.readAt ??= timestamp();
        return notice;
      }
      case 'setPreferences':
        actor.preferences = parse(preferencesSchema, body);
        return actor.preferences;
      case 'reportPost': {
        const post = readable(params.postId);
        if (!visible(post)) conflict('Зар идэвхтэй төлөвт байх ёстой.');
        const { reason } = parse(reportInputSchema, body);
        const report = {
          id: randomUUID(),
          postId: post.id,
          reportedAuthorId: post.author.id,
          status: 'OPEN' as const,
          reason,
          createdAt: timestamp(),
        };
        state.reports.unshift(report);
        return report;
      }
      case 'adminReports':
        if (user.role !== 'ADMIN') forbidden();
        return cursorPage(state.reports, query);
      case 'moderateReport': {
        if (user.role !== 'ADMIN') forbidden();
        const report = state.reports.find((entry) => entry.id === params.reportId) ?? notFound();
        if (report.status !== 'OPEN') conflict('Энэ мэдээллийг шийдвэрлэсэн байна.');
        const { action } = parse(moderationSchema, body);
        if (action === 'HIDE_POST') postDetails(report.postId).status = 'HIDDEN';
        report.status = 'RESOLVED';
        return report;
      }
      case 'blockUser': {
        if (user.role !== 'ADMIN') forbidden();
        const target = findAccount(params.userId);
        if (target.user.id === user.id) conflict('Өөрийн эрхийг хаах боломжгүй.');
        const { blocked } = parse(blockSchema, body);
        target.blocked = blocked;
        if (blocked) {
          for (const [key, accountId] of state.sessions)
            if (accountId === target.user.id) state.sessions.delete(key);
        }
        return success();
      }
      default:
        return notFound();
    }
  }

  return (request: DemoRequest) => {
    if (['register', 'verifyEmail', 'login'].includes(request.route)) return publicAction(request);
    const actorId = request.session && state.sessions.get(request.session);
    if (!actorId) return fail(401, 'AUTH_REQUIRED', 'Нэвтэрнэ үү.');
    const actor = findAccount(actorId);
    if (actor.blocked) forbidden();
    return memberAction(request, actor);
  };
}

export type DemoUpload = { mimeType: 'image/jpeg' | 'image/png'; content: Buffer };

export function isDemoUpload(body: unknown): body is DemoUpload {
  if (!body || typeof body !== 'object' || !('mimeType' in body) || !('content' in body))
    return false;
  const { mimeType, content } = body;
  if (!Buffer.isBuffer(content) || content.length === 0 || content.length >= maxPhotoBytes)
    return false;
  if (mimeType === 'image/jpeg') return content.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  return (
    mimeType === 'image/png' &&
    content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  );
}
