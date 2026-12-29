# Stella 的星图 · Signal Atlas

个人作品集，包含互动星图、轻量作品目录和可以在浏览器内运行的余地 MARGIN 预算模拟器。

## 发布和更新

GitHub Pages 的发布源是 `main` 分支下的 `/docs`。更新网页后提交并推送到 `main`，GitHub 会自动部署。在仓库的 Actions 页面查看发布结果。

- `docs/index.html` 是作品集首页。
- `docs/works.html` 是互动作品索引。
- `docs/lite.html` 是轻量作品目录。
- `docs/projects.js` 是互动作品列表和案例交互。
- `docs/margin/` 是可独立打开的预算工具。
- `docs/art/` 存放本站图片和字体。字体许可随文件保存在 `docs/art/OFL.txt`。

更新案例时，同步编辑首页和作品索引中的案例模板、轻量版对应内容，以及 `docs/projects.js` 中的标题和摘要。站内链接采用相对路径，以适配 GitHub Pages 的仓库子路径。
