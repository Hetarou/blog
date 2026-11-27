// 管理画面(Sveltia CMS)の設定ファイル /admin/config.yml をビルド時に生成します。
// GitHub Actions 上ではリポジトリ名が自動で入るので、手で書き換える必要はありません。
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const repo = process.env.GITHUB_REPOSITORY || 'YOUR_GITHUB_NAME/YOUR_REPO';
  const branch = process.env.GITHUB_REF_NAME || 'main';
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const siteUrl = new URL(base + '/', site).href;

  const yml = `
backend:
  name: github
  repo: ${repo}
  branch: ${branch}

site_url: ${siteUrl}
display_url: ${siteUrl}
media_folder: public/images/uploads
public_folder: ${base}/images/uploads

collections:
  - name: posts
    label: 記事
    label_singular: 記事
    folder: src/content/posts
    create: true
    slug: "{{year}}{{month}}{{day}}-{{hour}}{{minute}}{{second}}"
    summary: "{{title}}（{{date}}）"
    sortable_fields: [date, title]
    preview_path: "posts/{{slug}}/"
    fields:
      - { name: title, label: タイトル, widget: string }
      - { name: date, label: 日付, widget: datetime }
      - { name: description, label: 概要（一覧に表示。空なら本文の冒頭）, widget: text, required: false }
      - { name: tags, label: タグ, widget: list, required: false }
      - { name: cover, label: カバー画像, widget: image, required: false }
      - { name: draft, label: 下書き（オンだと公開されません）, widget: boolean, default: false }
      - { name: body, label: 本文, widget: markdown }

  - name: pages
    label: 固定ページ
    files:
      - name: about
        label: このブログについて
        file: src/content/pages/about.md
        fields:
          - { name: title, label: タイトル, widget: string }
          - { name: body, label: 本文, widget: markdown }

  - name: settings
    label: サイト設定
    files:
      - name: site
        label: 基本設定
        file: src/data/site.json
        format: json
        fields:
          - { name: title, label: ブログ名, widget: string }
          - { name: description, label: ブログの説明, widget: text }
          - { name: author, label: 著者名, widget: string }
          - name: theme
            label: デザイン
            widget: object
            fields:
              - { name: accent, label: アクセントカラー（リンクや引用の色）, widget: color, default: "#b5532f" }
              - { name: background, label: 背景色（明るい表示のとき）, widget: color, default: "#faf7f2" }
              - name: font
                label: 本文のフォント
                widget: select
                default: serif
                options:
                  - { label: 明朝体（やわらかく上品）, value: serif }
                  - { label: ゴシック体（すっきり読みやすい）, value: sans }
              - name: fontSize
                label: 本文の文字の大きさ
                widget: select
                default: normal
                options:
                  - { label: 小さめ, value: small }
                  - { label: ふつう, value: normal }
                  - { label: 大きめ, value: large }
              - name: darkMode
                label: 明るさ（ダークモード）
                widget: select
                default: auto
                options:
                  - { label: 見る人の設定に合わせる（切り替えボタンあり）, value: auto }
                  - { label: いつも明るい表示, value: light }
                  - { label: いつも暗い表示, value: dark }
`.trimStart();

  return new Response(yml, { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
};
