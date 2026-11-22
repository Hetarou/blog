# My Blog

Astro + Sveltia CMS + GitHub Pages で動くブログです。
記事はブラウザの管理画面（`/admin/`）から書けます。

## 公開までの手順（最初の1回だけ）

1. GitHub で新しいリポジトリを作る（例: `blog`。公開リポジトリにする）
   - リポジトリ名を `ユーザー名.github.io` にすると `https://ユーザー名.github.io/` で公開されます
   - それ以外の名前なら `https://ユーザー名.github.io/リポジトリ名/` で公開されます
2. このフォルダの中身を push する
3. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にする
4. **Actions** タブで「Deploy to GitHub Pages」が緑になれば公開完了

## 記事の書き方（管理画面）

1. `https://ユーザー名.github.io/リポジトリ名/admin/` を開く
2. **Sign In with Token** を選び、GitHub の Personal Access Token を入力
   - 作り方: GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token
   - Repository access: このブログのリポジトリだけを選択
   - Permissions: **Contents** を **Read and write**
3. 「記事」→「新規作成」で書いて保存
4. 保存すると GitHub にコミットされ、1〜2分で自動的にサイトに反映されます

「下書き」をオンにした記事はサイトに公開されません（ローカル確認時のみ表示）。

## パソコンで確認する（任意）

```bash
npm install
npm run dev
```

http://localhost:4321 で表示されます。

## ファイル構成

| 場所 | 中身 |
| --- | --- |
| `src/content/posts/` | 記事（Markdown） |
| `src/content/pages/about.md` | 「このブログについて」ページ |
| `src/data/site.json` | ブログ名・説明・著者名 |
| `src/styles/global.css` | デザイン |
| `public/images/uploads/` | 管理画面からアップロードした画像 |
