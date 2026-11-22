import rss from '@astrojs/rss';
import site from '../data/site.json';
import { getPublishedPosts, url, excerpt } from '../lib/utils';

export async function GET(context) {
  const posts = await getPublishedPosts();
  return rss({
    title: site.title,
    description: site.description,
    site: new URL(url('/'), context.site).href,
    items: posts.filter((p) => !p.data.draft).map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.description || excerpt(post.body),
      link: url(`/posts/${post.id}/`),
    })),
  });
}
