# 雁过留声 雪泥鸿爪

存档部分日本用户在 X 上否认、淡化或美化日本侵略历史的帖子，例如否认南京大屠杀，或把侵略说成“解放亚洲”。只记录，收录不代表认同，也请勿骚扰发帖的人。

网站：**https://jx.otiscmd.workers.dev**

*An archive of posts on X by some Japanese users who deny, downplay or glorify Japan's history of aggression. Inclusion is not endorsement. Please do not harass the authors. The site is available in eight languages.*

- 帖子在立体空间里飘荡：拖动转动空间，单击让帖子飞到眼前，双击打开 X 原帖
- 左上角菜单的“统计”：看帖子提到的词、点赞量、浏览量、发帖日期和时段，以及每个账号收录了几条，点图筛选帖子
- 用浏览器插件在 X 上一键收录，站长审核后才会公开
- 帖子的作者可以在网站的“说明”里申请移除
- 没有第三方依赖，可以在自己电脑上运行，也可以部署上线

## 安装插件

需要电脑版 Chrome。

1. 打开 [Chrome 应用商店](https://chromewebstore.google.com/detail/nabcfkogdekegmcpigfiilolkjjlbafl)，点“添加至 Chrome”
2. 刷新 X，点帖子下方的“收录”

以后有新版本，Chrome 会自动更新。以前用压缩包装过的，先在 `chrome://extensions` 移除旧的，否则帖子下面会有两个“收录”按钮。

**不要直接加载这个仓库里的 `extension` 文件夹**，它连接的是本地网站（`localhost:4173`），只在开发时用。

## 收录规则

- **插件**从你正在看的 X 页面读取正文、五种数字（回复、转帖、点赞、收藏、查看）和头像地址
- **服务器**用 X 的官方嵌入接口核对作者和正文。长帖接口只给开头，后面的部分由站长审核时对照原帖
- 缺全文不收录；只缺数字照样收录，缺的不显示，也不会记成 0
- 数字没法核对，是收录那一刻的，之后不会自动更新

## 在自己电脑上运行

需要 Node 22.21 或更新版本，不用安装其他东西。

```bash
npm start
```

- 网站：http://localhost:4173/ 。第一次启动会放入一条虚构的示例帖子；网址末尾加 `#demo` 可预览帖子很多时的效果
- 审核页：http://localhost:4173/admin.html ，密钥自动生成在 `private/admin-key.txt`
- 插件：在 `chrome://extensions` 直接加载 `extension` 文件夹

`npm stop` 停止，`npm test` 运行测试。如果要通过代理才能访问 X，启动前设置 `HTTPS_PROXY`，例如 `HTTPS_PROXY=http://127.0.0.1:7890 npm start`。

如果每条都收录失败，看启动网站的终端窗口：“官方嵌入接口失败”多半是网络或代理的问题；如果正文总是对不上，多半是 X 改版了，需要改 `extension/read.js` 或 `server/x.js`。


## 文件

- `site/` 网页，`server/` 后台，`extension/` 插件，`cloudflare/` 线上版的入口和设置
- `store/` Chrome 商店的文字和图片，`npm run store` 打包上传用的插件
- `private/` 本机的数据库和管理密钥，第一次启动时自动生成，不进 git。**不要公开**

## 许可证

代码使用 [MIT 许可证](LICENSE)，可以自由使用、修改和再发布，保留署名即可。

许可证只针对代码。网站上收录的帖子，版权属于各自的发帖人，不在许可范围内。

## 致谢

标语的草书字形取自开源字体“刘建毛草”（Liu Jian Mao Cao，SIL Open Font License 1.1）。
