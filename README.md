<h1 align="center">
  <a href="https://news-metro.songhai.site">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/brand/lockup-dark.svg" />
      <img src=".github/brand/lockup-light.svg" width="380" alt="News Metro" />
    </picture>
  </a>
</h1>

<p align="center"><b>Interactive news route-map explorer and headless MCP service built with Next.js, Paper.js, and D3.</b></p>

<p align="center">基于 Next.js、Paper.js 与 D3 构建的新闻路线图交互应用与无界面 MCP 服务。</p>

<p align="center">
  <a href="https://news-metro.songhai.site">Live / 在线访问</a> ·
  <a href="https://github.com/SonghaiFan/news-metro/issues">Issues</a> ·
  <a href="docs/README.md">Docs / 项目指南</a>
</p>

![A News Metro map of authored fictional chip-supply events: two illustrative routes across time.](.github/brand/screenshot.png)

News Metro organizes news coverage into interactive temporal-semantic route maps backed by shared headless services for the web UI, HTTP API, and a local stdio MCP server. Try the hosted experience at [news-metro.songhai.site](https://news-metro.songhai.site) or read [`docs/README.md`](docs/README.md) for deeper architecture notes.

News Metro 将新闻报道组织为时间–语义路线图，并通过同一套无界面服务同时驱动 Web 界面、HTTP API 与本地 stdio MCP 服务器。在线体验请访问 [news-metro.songhai.site](https://news-metro.songhai.site)，更多架构设计见 [`docs/README.md`](docs/README.md)。

## Quick Start / 本地运行

Prerequisites: Node.js `>=22.12` (`.nvmrc`: `22`) and npm `>=10`; Docker is optional for containerized runs.

前置环境：Node.js `>=22.12`（`.nvmrc` 指定 `22`）与 npm `>=10`；如需容器化运行可安装 Docker。

```bash
git clone https://github.com/SonghaiFan/news-metro.git
cd news-metro
npm run setup
npm run dev
```

Open `http://localhost:3000`. Manual coverage search and route editing work out of the box without API keys. To run via Docker Compose instead, run `npm run docker:up` and open `http://localhost:8080`.

打开 `http://localhost:3000`。搜索报道与手动绘线无需配置 API Key。如需通过 Docker Compose 启动，运行 `npm run docker:up` 并访问 `http://localhost:8080`。

Optional environment variables (create a local `.env` and restart the server to enable AI map suggestions, semantic axes, and automatic route finding):

可选环境变量（在根目录创建本地 `.env` 并重启服务，以启用 AI 地图方案建议、语义轴与自动寻路）：

- `OPENAI_API_KEY` — OpenAI API key for embeddings and map planning.<br>`OPENAI_API_KEY`：用于向量化与地图规划的 OpenAI API Key。
- `OPENAI_PLAN_MODEL` — Optional model override (default `gpt-4o-mini`).<br>`OPENAI_PLAN_MODEL`：可选规划模型覆盖（默认 `gpt-4o-mini`）。
- `OPENAI_PLAN_REASONING_EFFORT` — Optional reasoning effort level for reasoning models.<br>`OPENAI_PLAN_REASONING_EFFORT`：推理模型的可选推理强度参数。
- `OPENAI_PLAN_LOG_REQUESTS` — Set `true` in local dev to log raw model turns to terminal and `/debug` (keep off in production).<br>`OPENAI_PLAN_LOG_REQUESTS`：本地开发设为 `true` 可在终端与 `/debug` 查看原始请求/响应（生产环境保持关闭）。
- `PORT` — Overrides listening port (default `3000`; `8080` in `compose.yaml`).<br>`PORT`：自定义服务端口（默认 `3000`，`compose.yaml` 中为 `8080`）。

## Architecture & Structure / 技术栈与目录结构

**Tech Stack / 技术栈**: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Paper.js, D3 7, Motion, `@modelcontextprotocol/sdk`, Playwright Core / Crawlee / Defuddle.

| Path / 路径 | Description / 说明 |
| --- | --- |
| [`src/app/`](src/app/) | Next.js App Router pages and HTTP API routes<br>Next.js App Router 页面与 HTTP API 路由 |
| [`src/client/`](src/client/) & [`src/components/`](src/components/) | Interactive map workspace UI, map stylesheets (`src/client/styles`), and Tailwind dialogs<br>交互式地图工作区界面、地图样式表与 Tailwind 对话框 |
| [`src/metroflow/`](src/metroflow/) & [`src/features/`](src/features/) | Route-map rendering, layout flow, and feature services<br>路线图渲染、布局流与业务功能服务 |
| [`src/domain/`](src/domain/) & [`src/config/`](src/config/) | Map ontology, schemas, and quality thresholds<br>地图本体、Schema 定义与质量阈值配置 |
| [`src/server/`](src/server/) | Headless news ingestion (Google News RSS / extraction), semantic projection, and route finders<br>无界面新闻抓取与正文提取、语义投影与路线查找服务 |
| [`scripts/`](scripts/) | Local stdio MCP entrypoint (`news-map-mcp.mjs`), server verifier, and fixture generators<br>本地 stdio MCP 入口（`news-map-mcp.mjs`）、服务端校验与示例生成脚本 |
| [`tests/`](tests/) & [`docs/`](docs/) | Node test suite (`tests/*.test.mjs`) and architecture/product documentation<br>Node 测试套件（`tests/*.test.mjs`）与架构/产品文档 |

## Development & Testing / 开发与测试

| Command / 命令 | Purpose / 用途 |
| --- | --- |
| `npm run dev` | Start Next.js dev server on `http://localhost:3000`<br>在 `http://localhost:3000` 启动开发服务器 |
| `npm test` | Run ontology, grounding, scope, and MCP tests (`node --test`)<br>运行本体、依据、范围与 MCP 测试（`node --test`） |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`; also `typecheck:legacy`)<br>运行 TypeScript 类型检查（另含 `typecheck:legacy`） |
| `npm run build` | Build production app (`next build --webpack`)<br>生成生产构建（`next build --webpack`） |
| `npm run verify:server` | Verify built server, health endpoint, and production assets<br>校验生产构建、健康检查接口与静态资源 |
| `npm run mcp` | Start the local headless MCP server over stdio<br>通过 stdio 启动本地无界面 MCP 服务器 |
| `npm run docker:up` | Build and run via Docker Compose on port `8080`<br>通过 Docker Compose 在 `8080` 端口构建并运行 |

## Contributing / 参与贡献

1. Fork this repository and create a branch from `main`.<br>Fork 本仓库并从 `main` 切出新分支。
2. Run `npm test`, `npm run typecheck`, `npm run build`, and `npm run verify:server` to verify changes locally.<br>本地运行 `npm test`、`npm run typecheck`、`npm run build` 与 `npm run verify:server` 完成校验。
3. Open a pull request describing the change and test results.<br>提交 Pull Request，说明改动内容与测试结果。

## License / 许可证

Original project code is licensed under [MIT](LICENSE). Third-party code, fonts, and media retain their own licenses; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

本项目原创代码采用 [MIT](LICENSE) 许可证。第三方代码、字体与媒体保留各自许可证，详见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。

---

<!-- series-footer:start -->

<p align="center">
<a href="https://github.com/SonghaiFan/narrative-graph"><picture data-monochrome="ttng"><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/ttng-dark.png"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/ttng.png" width="32" height="32" alt="ttng" title="ttng" /></picture></a>&nbsp;
  <a href="https://github.com/SonghaiFan/cytocausal"><picture data-monochrome="cytocausal"><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/cytocausal-dark.png"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/cytocausal.png" width="32" height="32" alt="cytocausal" title="cytocausal" /></picture></a>&nbsp;
  <a href="https://github.com/SonghaiFan/aethel"><picture data-monochrome="aethel"><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/aethel-dark.png"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/aethel.png" width="32" height="32" alt="Aethel" title="Aethel" /></picture></a>&nbsp;
  <a href="https://github.com/SonghaiFan/visdelta"><picture data-monochrome="visdelta"><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/visdelta-dark.png"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/visdelta.png" width="32" height="32" alt="VisDelta" title="VisDelta" /></picture></a>&nbsp;
  <a href="https://github.com/SonghaiFan/syuze"><picture data-monochrome="syuze"><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/syuze-dark.png"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/syuze.png" width="32" height="32" alt="syuze" title="syuze" /></picture></a>&nbsp;
  <a href="https://github.com/SonghaiFan/news-metro"><picture data-monochrome="news-metro"><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/news-metro-dark.png"><img src="https://raw.githubusercontent.com/SonghaiFan/SonghaiFan/main/assets/series/news-metro.png" width="32" height="32" alt="News Metro" title="News Metro" /></picture></a>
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
