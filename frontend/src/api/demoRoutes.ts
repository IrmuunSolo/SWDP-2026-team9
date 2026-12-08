import { postSchema } from '@campusfind/contracts';

export const demoMyPostsRoute = {
  id: 'listMyPosts',
  path: '/demo/my-posts',
  method: 'get',
  success: 200,
  output: postSchema.array(),
} as const;
