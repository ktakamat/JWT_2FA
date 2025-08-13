interface Post {
  title: string;
  body: string;
}

export const publicPosts: Post[] = [
  {
    title: "誰でも見れる記事です",
    body: "これは公開されている記事の本文です。",
  },
];

export const privatePosts: Post[] = [
  {
    title: "ログインユーザー限定の記事です",
    body: "これはプライベートな記事の本文です。JWT認証が必要です。",
  },
];