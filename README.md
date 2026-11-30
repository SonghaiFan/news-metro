<h1 align="center">
  <a href="https://news-metro.songhai.site">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/brand/lockup-dark.svg" />
      <img src=".github/brand/lockup-light.svg" width="380" alt="News Metro" />
    </picture>
  </a>
</h1>

<p align="center"><b>See the news in context.</b></p>

<p align="center">在脉络中读懂新闻。</p>

<p align="center">
  <a href="https://github.com/SonghaiFan/news-metro">GitHub</a> ·
  <a href="https://news-metro.songhai.site">Live app / 在线体验</a> ·
  <a href="docs/README.md">Project guide / 项目指南</a> ·
  <a href="#run-it-locally--本地运行">Run locally / 本地运行</a>
</p>

![A News Metro map of authored fictional chip-supply events: two illustrative routes across time.](.github/brand/screenshot.png)

News Metro turns a news topic into a journey you can see and travel. Instead of reading a disconnected list of headlines, you review the coverage, choose the part of the story that matters, connect its stations, and follow the resulting routes.

News Metro 把一个新闻话题变成一段可以看见、可以行走的旅程。你不必再读一串互不相连的标题，而是先浏览报道，选出故事里重要的部分，把它的站点连起来，再沿着生成的路线阅读。

The bundled shortcut editions are authored fictional examples, not archived publisher articles. Live search remains available.

内置快捷示例使用原创虚构文章，不包含新闻出版商的归档文章。实时搜索仍然可用。

The interface has two views:

界面有两个视图：

1. **Read** — search your keywords, read as articles load, then preview AI-proposed map schemas grounded in the coverage.<br>**Read（阅读）**：搜索关键词，文章边加载边阅读，然后预览 AI 根据这些报道提出的地图方案（schema）。
2. **Explore** — open a suggested map or build your own. **Frame** and **Connect** are editors within Explore; they define scope, resolution, semantics and routes.<br>**Explore（探索）**：打开推荐的地图，或者自己搭建。**Frame** 和 **Connect** 是 Explore 里的两个编辑器，分别定义范围、分辨率、语义和路线。

A schema defines one shared frame (semantics and resolution) and several scoped subsets, with separate route finders inside each scope. Every map option is proposed from the reader's own articles.

一个方案定义一个共享的框架（语义和分辨率）和若干个限定范围的子集，每个范围内有各自的路线查找器。每个地图选项都基于读者自己的文章提出。

The same headless services power the UI, HTTP API and local MCP server. See the [project guide](docs/README.md).

同一套无界面服务同时支撑界面、HTTP API 和本地 MCP 服务器。详见[项目指南](docs/README.md)。

## Run it locally / 本地运行

You need [Node.js](https://nodejs.org/) 22.12 or newer and npm 10 or newer.

需要 [Node.js](https://nodejs.org/) 22.12 或更新版本，以及 npm 10 或更新版本。

```bash
git clone https://github.com/SonghaiFan/news-metro.git
cd news-metro
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

在浏览器中打开 [http://localhost:3000](http://localhost:3000)。

That is enough to search coverage and draw routes manually. To use AI-generated map suggestions, semantic axes, and automatic routes, copy the environment template and add your OpenAI API key:

这样已经可以搜索报道、手动绘制路线。要使用 AI 生成的地图建议、语义轴和自动路线，复制环境变量模板并填入你的 OpenAI API key：

```bash
cp .env.example .env
```

Then edit `.env`:

然后编辑 `.env`：

```dotenv
OPENAI_API_KEY=your_api_key_here
OPENAI_PLAN_MODEL=gpt-5.6
OPENAI_PLAN_REASONING_EFFORT=medium
OPENAI_PLAN_LOG_REQUESTS=true
```

Restart the development server after changing environment variables. `OPENAI_PLAN_MODEL` is optional and defaults to `gpt-4o-mini`. Reasoning-model requests can print the provider's reasoning summary, but not private hidden chain-of-thought. Each numbered turn logs its complete request and raw response in the server terminal and at `/debug` during local development. The logger excludes the API key, but requests can contain complete article bodies, so keep it off in shared production logs.

修改环境变量后重启开发服务器。`OPENAI_PLAN_MODEL` 可选，默认是 `gpt-4o-mini`。推理模型的请求可以打印服务商提供的推理摘要，但不会打印隐藏的思维链。本地开发时，每一轮编号的请求都会在服务器终端和 `/debug` 页面记录完整的请求和原始响应。日志不包含 API key，但请求中可能有完整的文章正文，所以不要在共享的生产日志中开启它。

## Try the product / 试用

1. Enter keywords and choose **Read coverage**.<br>输入关键词，选择 **Read coverage**。
2. Stay in **Read** while bodies load and AI prepares schemas. Use **Preview schema** to inspect scopes, evidence and route finders.<br>正文加载、AI 准备方案期间，停留在 **Read**。用 **Preview schema** 查看范围、证据和路线查找器。
3. Choose a schema to open its checked map, or **Build it yourself** to use Rectangle/Lasso in Frame and find/draw routes in Connect.<br>选择一个方案打开已检查过的地图，或者选择 **Build it yourself**：在 Frame 里用矩形或套索框选，在 Connect 里查找或绘制路线。
4. In **Explore**, travel the map and reopen its Frame/Connect editors. **Edit schema / Add scopes** edits the shared frame and each subset's selection and route modules.<br>在 **Explore** 里沿地图行走，可以重新打开 Frame 和 Connect 编辑器。**Edit schema / Add scopes** 用来编辑共享框架，以及每个子集的选择和路线模块。

For live topics, News Metro reads public Google News RSS results and publisher pages. Publisher sites may block extraction or require a subscription, so some full articles may be unavailable even when their headlines appear.

对于实时话题，News Metro 读取公开的 Google News RSS 结果和发布方网页。有些网站会阻止正文提取或需要订阅，所以即使标题出现了，部分文章的全文也可能无法获取。

## Production / 生产环境

Build and run the production server:

构建并运行生产服务器：

```bash
npm run build
npm start
```

The app listens on port `3000` by default. Set `PORT` to use another port. To verify a production build, run:

应用默认监听 `3000` 端口，设置 `PORT` 可以换用其他端口。验证生产构建：

```bash
npm run verify:server
```

## Docker

With Docker installed:

安装 Docker 后：

```bash
npm run docker:up
```

Open [http://localhost:8080](http://localhost:8080). Add `OPENAI_API_KEY` to your shell or `.env` before starting Docker if you want the AI features.

打开 [http://localhost:8080](http://localhost:8080)。如果要用 AI 功能，在启动 Docker 前把 `OPENAI_API_KEY` 加到 shell 或 `.env` 中。

## How it works / 工作原理

- **Next.js and React** provide the application and its server endpoints.<br>**Next.js 和 React** 提供应用及其服务端接口。
- **Tailwind CSS** styles the start screen and the dialogs; the map workspace still runs on the hand-written stylesheets in `src/client/styles`.<br>**Tailwind CSS** 负责首页和对话框的样式；地图工作区仍使用 `src/client/styles` 中手写的样式表。
- **Paper.js** draws the map, routes, stations, and travel animation.<br>**Paper.js** 绘制地图、路线、站点和行进动画。
- **D3** handles time and meaning scales used to position coverage.<br>**D3** 提供用于定位报道的时间和语义比例尺。
- The server gathers public news coverage, extracts readable article content, and optionally uses OpenAI embeddings for semantic positioning and route finding.<br>服务器收集公开的新闻报道，提取可读的正文，并可选地用 OpenAI embeddings 做语义定位和路线查找。

The map is an editorial exploration tool. Proximity and routes suggest useful ways to move through coverage; they do not claim that one event caused another or that every source is equally reliable.

这张地图是一个编辑性的探索工具。距离和路线只是提示穿行报道的有用方式；它们不表示一个事件导致了另一个事件，也不表示每个来源都同样可靠。

## Useful commands / 常用命令

| Command / 命令 | Purpose / 用途 |
| --- | --- |
| `npm test` | Run ontology, grounding, scope and MCP integration tests<br>运行本体、依据、范围和 MCP 集成测试 |
| `npm run mcp` | Start the local headless MCP server over stdio<br>通过 stdio 启动本地无界面 MCP 服务器 |
| `npm run dev` | Start the local development server<br>启动本地开发服务器 |
| `npm run build` | Create a production build<br>生成生产构建 |
| `npm start` | Run the production build<br>运行生产构建 |
| `npm run verify:server` | Check the built site, health endpoint, and production assets<br>检查构建后的站点、健康检查接口和生产资源 |
| `npm run docker:up` | Build and run the app with Docker Compose<br>用 Docker Compose 构建并运行应用 |

## License / 许可证

Original project code is available under the [MIT license](LICENSE). Third-party code, fonts and media retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).

本项目原创代码采用 [MIT 许可证](LICENSE)。第三方代码、字体和媒体保留各自的许可证，见[第三方声明](THIRD_PARTY_NOTICES.md)。

---

<!-- series-footer:start -->

<p align="center">
<a href="https://github.com/SonghaiFan/narrative-graph"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/ttng.svg" width="32" height="32" alt="ttng" title="ttng" /></a>&nbsp;
  <a href="https://github.com/SonghaiFan/cytocausal"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/cytocausal.svg" width="32" height="32" alt="cytocausal" title="cytocausal" /></a>&nbsp;
  <a href="https://github.com/SonghaiFan/aethel"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/aethel.svg" width="32" height="32" alt="Aethel" title="Aethel" /></a>&nbsp;
  <a href="https://github.com/SonghaiFan/visdelta"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/visdelta.svg" width="32" height="32" alt="VisDelta" title="VisDelta" /></a>&nbsp;
  <a href="https://github.com/SonghaiFan/syuze"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/syuze.svg" width="32" height="32" alt="syuze" title="syuze" /></a>&nbsp;
  <a href="https://github.com/SonghaiFan/news-metro"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/news-metro.svg" width="32" height="32" alt="News Metro" title="News Metro" /></a>
</p>

<p align="center"><a href="https://github.com/SonghaiFan/access">Access</a> · <a href="https://github.com/SonghaiFan/perspectiva">Perspectiva</a></p>

<p align="center"><sub>Frank series · Made by <a href="https://github.com/SonghaiFan">Songhai Fan</a></sub></p>

<!-- series-footer:end -->

<p align="right">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/brand/frank-signature-dark.svg" />
    <img src=".github/brand/frank-signature-light.svg" width="72" alt="Frank" />
  </picture>
</p>
