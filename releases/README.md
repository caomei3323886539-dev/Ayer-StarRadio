# Astral Radio Studio · 独立音乐发布（V2.1.0）

本仓库为公开仓库。仅提交已明确允许公开的原创音乐、封面及歌词。禁止上传个人数据备份、私人草稿、访问令牌或密钥。

## 提交

1. 在 Studio 新曲目发布页生成 radio-release-UUID.zip，或在曲库管理页生成 radio-metadata-UUID-revision.json。
2. 在 Studio 提交与发布页本机预检，确认公开授权，通过 GitHub 登录账户将单一文件提交到 migration/radio-static-v2 分支的 releases/inbox/。
3. 不解压 ZIP，不覆盖已处理文件。GitHub 网页上传限制为单文件 25 MiB；超过该值时按收件箱说明使用 Git 客户端。
4. 查看 Radio Studio V2.1.0 submission 工作流。它读取正式发布分支当前目录和媒体，处理收件箱并构建站点。异常或过期提交使构建失败；验收失败时绝不修改正式分支。
5. 验收与构建全部通过后，工作流会在正式分支仍等于构建快照时，把已验证提交快进更新到 `pages/radio-static-v2`。禁止强制覆盖。更新前的正式分支提交会写入工作流摘要，便于回滚。若正式分支在构建期间变化，本次发布中止，需重新运行。
6. 正式发布源始终为 pages/radio-static-v2 根目录。发布成功后，同一工作流会清理 jsDelivr 上 `data/tracks.json` 与 `version.json` 的分支缓存。若 Android 端仍读到旧曲库，可手动运行 Radio jsDelivr cache purge。发布后核实 version.json、曲库、线上资源及手机运行。

## 安全及存档

已发布提交的文件名与 SHA-256 记录在公开目录的 studio_release_ledger 字段；重复构建不会再次应用同一提交。不能静默覆盖历史文件。资料变更保留 UUID、媒体与发布时间。旧资料变更包会被拒绝。

旧版 Studio 回归工作流保留为手动诊断用途，不用其旧候选分支发布音乐。新的收件箱工作流是正式发布入口。旧 pending 目录手工描述须单独审核，不会自动混入收件箱。

Studio 网页只进行本机编辑和预检，不直接使用 GitHub 写入 API。完整审批及提交仍由 GitHub 账号控制。