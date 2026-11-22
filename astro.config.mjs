// @ts-check
import { defineConfig } from 'astro/config';

// GitHub Actions 上では、リポジトリ名から公開URLを自動で決めます。
//   - リポジトリ名が「ユーザー名.github.io」 → https://ユーザー名.github.io/
//   - それ以外（例: blog）                   → https://ユーザー名.github.io/blog/
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const isUserSite = repo && owner && repo.toLowerCase() === `${owner.toLowerCase()}.github.io`;

export default defineConfig({
  site: owner ? `https://${owner.toLowerCase()}.github.io` : 'http://localhost:4321',
  base: repo && !isUserSite ? `/${repo}` : '/',
  trailingSlash: 'ignore',
});
