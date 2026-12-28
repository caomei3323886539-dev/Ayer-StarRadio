# 星音电台网页端 · Ayer StarRadio Web

当前开发分支：`migration/radio-static-v2`。站点根目录 `./` 是听众网页播放器，`./studio/` 是纯音乐发布前台。

## 独立运行

- GitHub Pages 静态托管。网页端与 Studio 全部使用同源相对路径：`./data/tracks.json`、`./music/`、`./covers/`、`./icon-512.png`。
- 读取 `data/tracks.json` 与 `version.json` 时附加 `?_t=<epochMs>` 并使用 `cache: 'no-store'`，避免浏览器继续使用旧曲库。
- 本阶段不接入 Fastly / Gcore / jsDelivr / gh-proxy。国内网络请先直接访问 GitHub Pages。
- `music.html`、`cloud.html`、`public.html` 仅作兼容跳转，进入 `./`。
- 收藏、歌单、播放历史保存在当前浏览器，支持 JSON 导入导出，便于备份并与 Android App 交换个人数据。
- Studio 继续在本机打包 `radio-release-<UUID>.zip` 与资料变更 JSON，由已登录的 GitHub 账户提交到 `releases/inbox/`。Actions 自动审核后发布到 `pages/radio-static-v2`。

## 验收与发布

`node scripts/validate-static-catalog.mjs` 检查目录和文件哈希。合并进 `migration/radio-static-v2` 后，若变更包含 Studio 或网页端发布文件，`radio-studio-submit.yml` 会构建并在验收通过后更新 `pages/radio-static-v2`。

不要把私人备份或密钥写入公开仓库。网页不保存 GitHub 密钥。
