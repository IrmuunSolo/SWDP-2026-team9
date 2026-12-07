import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  CATEGORIES,
  LOCATIONS,
  type chatMessageSchema,
  type commentSchema,
  type handoverSchema,
  type notificationSchema,
  type photoSchema,
  type preferencesSchema,
  type reportSchema,
  type PostView,
  type PublicUser,
  type z,
} from '@campusfind/contracts';

type Password = { salt: string; digest: Buffer };
export type Account = {
  user: PublicUser;
  email: string;
  studentCode: string;
  password: Password;
  verified: boolean;
  blocked: boolean;
  failures: number;
  lockedUntil: number;
  preferences: z.infer<typeof preferencesSchema>;
};
export type Chat = {
  id: string;
  postId: string;
  finderId: string;
  claimantId: string;
  createdAt: string;
  verified: boolean;
  failures: number;
  lockedUntil: number;
  handoverId: string | null;
};
export type Photo = {
  view: z.infer<typeof photoSchema>;
  content: Buffer;
  postId: string;
  uploadKey?: string;
};
export type Notice = z.infer<typeof notificationSchema> & { recipientId: string };
export type DemoState = {
  accounts: Account[];
  posts: PostView[];
  photos: Photo[];
  chats: Chat[];
  messages: z.infer<typeof chatMessageSchema>[];
  comments: z.infer<typeof commentSchema>[];
  handovers: z.infer<typeof handoverSchema>[];
  notices: Notice[];
  mailNotices: Notice[];
  reports: z.infer<typeof reportSchema>[];
  secrets: Map<string, { question: string; answer: Password }>;
  sessions: Map<string, string>;
  inbox: Map<string, { accountId: string; expiresAt: number }>;
};

export const demoPassword = 'CampusDemo2026!';
export const timestamp = () => new Date().toISOString();
export const normalizeAnswer = (answer: string) =>
  answer.trim().normalize('NFKC').toLocaleLowerCase('mn');

export function passwordDigest(password: string): Password {
  const salt = randomBytes(16).toString('hex');
  return { salt, digest: scryptSync(password, salt, 32) };
}

export function matchesPassword(password: string, saved: Password) {
  return timingSafeEqual(saved.digest, scryptSync(password, saved.salt, 32));
}

export function account(
  displayName: string,
  email: string,
  studentCode: string,
  password: Password,
  role: PublicUser['role'] = 'MEMBER',
  verified = true,
): Account {
  return {
    user: {
      id: randomUUID(),
      displayName,
      studentCodeMasked: studentCode.slice(0, 3) + '****',
      role,
    },
    email,
    studentCode,
    password,
    verified,
    blocked: false,
    failures: 0,
    lockedUntil: 0,
    preferences: { inApp: true, email: false },
  };
}

export function photoRecord(
  postId: string,
  mimeType: Photo['view']['mimeType'],
  content: Buffer,
  uploadKey?: string,
): Photo {
  const id = randomUUID();
  return {
    postId,
    content,
    uploadKey,
    view: { id, mimeType, url: '/api/v1/photos/' + id, bytes: content.length },
  };
}

const people = [
  'Ану',
  'Тэмүүлэн',
  'Саруул',
  'Энхжин',
  'Мөнх-Оргил',
  'Номин',
  'Хишигт',
  'Марал',
  'Билгүүн',
  'Оюун',
];
const items: [string, string, (typeof CATEGORIES)[number], (typeof LOCATIONS)[number]][] = [
  ['Номын сангаас олдсон түлхүүр', 'Цонхны дэргэдэх ширээн дээр байсан.', 'KEYS', 'LIBRARY'],
  ['Цэнхэр усны сав', 'Хоёрдугаар давхрын танхимд орхисон байж магадгүй.', 'OTHER', 'LIBRARY'],
  ['Цагаан чихэвч', 'Үүдний суудлын хажууд хайрцагтай нь байсан.', 'ELECTRONICS', 'MAIN'],
  ['Математикийн дэвтэр', 'Урд хавтас нь дөрвөлжин хээтэй.', 'DOCUMENTS', 'BUILDING_1'],
  ['Саарал ороолт', 'Шатны хажуу дахь өлгүүрт үлдсэн.', 'CLOTHING', 'BUILDING_2'],
  ['Оюутны үнэмлэхний гэр', 'Цайны газрын дараалалд алга болсон.', 'DOCUMENTS', 'MAIN'],
  ['Хар шүхэр', 'Харуулын ширээний дэргэд тавьсан.', 'OTHER', 'BUILDING_2'],
  [
    'Цэнэглэгч кабель',
    'Компьютерийн лабораторийн сүүлийн ширээн дээр орхисон.',
    'ELECTRONICS',
    'BUILDING_1',
  ],
  ['Дугуйн түгжээний түлхүүр', 'Гол хаалганы ойролцоо олсон.', 'KEYS', 'MAIN'],
  ['Улаан малгай', 'Номын сангийн нэгдүгээр давхарт үлдсэн байж магадгүй.', 'CLOTHING', 'LIBRARY'],
  ['Картны бор түрийвч', 'Уншлагын танхимын арын суудалд байсан.', 'DOCUMENTS', 'LIBRARY'],
  ['Саарал USB флаш', 'Програмчлалын дадлагын танхимд мартсан.', 'ELECTRONICS', 'BUILDING_1'],
  ['Тэмдэглэлийн цэнхэр дэвтэр', 'Хоёрдугаар байрны коридорт олсон.', 'DOCUMENTS', 'BUILDING_2'],
  ['Ногоон бээлий', 'Үүдний шүүгээнд орхисон.', 'CLOTHING', 'MAIN'],
  ['Утасны жижиг цэнэглэгч', 'Уншлагын танхимын залгуур дээр байсан.', 'ELECTRONICS', 'LIBRARY'],
  ['Шар оосортой түлхүүр', 'Дадлагын лабораторийн ойролцоо гээсэн.', 'KEYS', 'BUILDING_1'],
  ['Кофены аяга', 'Амралтын хэсгийн ширээн дээр олсон.', 'OTHER', 'BUILDING_2'],
  ['Хар спорт цүнх', 'Хичээл дуусаад өлгүүр дээр үлдсэн.', 'CLOTHING', 'BUILDING_2'],
  ['Дотуур байрны түлхүүр', 'Үүдний сандлын доор байсан.', 'KEYS', 'MAIN'],
  ['Ногоон хавтас', 'Ном буцаах ширээн дээр орхисон.', 'DOCUMENTS', 'LIBRARY'],
];

export function seedDemo(): DemoState {
  const sharedPassword = passwordDigest(demoPassword);
  const accounts = people.map((name, i) =>
    account(
      name,
      'demo' + String(i + 1).padStart(2, '0') + '@example.edu',
      'B' + String(i + 1).padStart(9, '0'),
      sharedPassword,
    ),
  );
  accounts.push(account('Демо админ', 'admin@example.edu', 'A000000001', sharedPassword, 'ADMIN'));
  const ago = (i: number) => new Date(Date.now() - (i + 1) * 1440 * 60_000).toISOString();
  const posts = items.map(([title, description, category, location], i): PostView => {
    const found = i % 2 === 0;
    const guard = found && i % 4 === 2;
    return {
      id: randomUUID(),
      author: accounts[i % people.length].user,
      title,
      description,
      category,
      location,
      occurredOn: ago(i).slice(0, 10),
      createdAt: ago(i),
      type: found ? 'FOUND' : 'LOST',
      status: 'ACTIVE',
      closedReason: null,
      photos: [],
      handoverMethod: found ? (guard ? 'GUARD' : 'MEET') : null,
      guardLocation: guard ? location : null,
    };
  });
  const photos = [
    photoRecord(
      posts[0].id,
      'image/jpeg',
      readFileSync(new URL('../src/assets/campus-still-life.jpg', import.meta.url)),
    ),
  ];
  const chats = [0, 2].map(
    (i): Chat => ({
      id: randomUUID(),
      postId: posts[i].id,
      finderId: posts[i].author.id,
      claimantId: accounts[1].user.id,
      createdAt: ago(i),
      verified: false,
      failures: 0,
      lockedUntil: 0,
      handoverId: null,
    }),
  );
  const [chat] = chats;
  return {
    accounts,
    posts,
    photos,
    chats,
    handovers: [],
    mailNotices: [],
    sessions: new Map(),
    inbox: new Map(),
    secrets: new Map([
      [
        posts[0].id,
        {
          question: 'Түлхүүрийн оосор ямар өнгөтэй вэ?',
          answer: passwordDigest('ногоон'),
        },
      ],
    ]),
    messages: [
      {
        id: randomUUID(),
        chatId: chat.id,
        senderId: chat.claimantId,
        body: 'Сайн байна уу, миний түлхүүр байж магадгүй.',
        createdAt: ago(0),
      },
      {
        id: randomUUID(),
        chatId: chat.id,
        senderId: chat.finderId,
        body: 'Сайн уу. Оосрын өнгийг баталгаажуулаарай.',
        createdAt: timestamp(),
      },
    ],
    comments: [
      {
        id: randomUUID(),
        postId: posts[0].id,
        author: accounts[4].user,
        body: 'Номын сангийн ажилтанд бас мэдэгдээрэй.',
        createdAt: ago(0),
      },
    ],
    notices: Array.from({ length: 23 }, (_, i) => ({
      id: randomUUID(),
      recipientId: accounts[1].user.id,
      type: i % 2 ? 'CommentCreated' : 'ChatMessageCreated',
      postId: posts[i % posts.length].id,
      readAt: i > 1 ? ago(i) : null,
      createdAt: ago(i),
    })),
    reports: [
      {
        id: randomUUID(),
        postId: posts[6].id,
        reason: 'Байршлын мэдээллийг нягтална уу.',
        status: 'OPEN',
        reportedAuthorId: posts[6].author.id,
        createdAt: ago(0),
      },
      {
        id: randomUUID(),
        postId: posts[8].id,
        reason: 'Зар давхар оруулсан байж магадгүй.',
        status: 'OPEN',
        reportedAuthorId: posts[8].author.id,
        createdAt: ago(1),
      },
    ],
  };
}
