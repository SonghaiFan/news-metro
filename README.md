<h1 align="center">
  <a href="https://news-metro.songhai.site">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/brand/lockup-dark.svg" />
      <img src=".github/brand/lockup-light.svg" width="380" alt="News Metro" />
    </picture>
  </a>
</h1>

<p align="center"><b>See the news in context.</b></p>

<p align="center">
  <a href="https://github.com/SonghaiFan/news-metro">GitHub</a> ·
  <a href="https://news-metro.songhai.site">Live app</a> ·
  <a href="docs/README.md">Project guide</a> ·
  <a href="#run-it-locally">Run locally</a> ·
  <a href="README.zh-CN.md">中文</a>
</p>

![A News Metro map of authored fictional chip-supply events: two illustrative routes across time.](.github/brand/screenshot.png)

News Metro turns a news topic into a journey you can see and travel. Instead of reading a disconnected list of headlines, you review the coverage, choose the part of the story that matters, connect its stations, and follow the resulting routes.

The bundled shortcut editions are authored fictional examples, not archived publisher articles. Live search remains available.

The interface has two views:

1. **Read** — search your keywords, read as articles load, then preview AI-proposed map schemas grounded in the coverage.
2. **Explore** — open a suggested map or build your own. **Frame** and **Connect** are editors within Explore; they define scope, resolution, semantics and routes.

A schema defines one shared frame (semantics and resolution) and several scoped subsets, with separate route finders inside each scope. Every map option is proposed from the reader's own articles.

The same headless services power the UI, HTTP API and local MCP server. See the [project guide](docs/README.md).

## Run it locally

You need [Node.js](https://nodejs.org/) 22.12 or newer and npm 10 or newer.

```bash
git clone https://github.com/SonghaiFan/news-metro.git
cd news-metro
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

That is enough to search coverage and draw routes manually. To use AI-generated map suggestions, semantic axes, and automatic routes, copy the environment template and add your OpenAI API key:

```bash
cp .env.example .env
```

Then edit `.env`:

```dotenv
OPENAI_API_KEY=your_api_key_here
OPENAI_PLAN_MODEL=gpt-5.6
OPENAI_PLAN_REASONING_EFFORT=medium
OPENAI_PLAN_LOG_REQUESTS=true
```

Restart the development server after changing environment variables. `OPENAI_PLAN_MODEL` is optional and defaults to `gpt-4o-mini`. Reasoning-model requests can print the provider's reasoning summary, but not private hidden chain-of-thought. Each numbered turn logs its complete request and raw response in the server terminal and at `/debug` during local development. The logger excludes the API key, but requests can contain complete article bodies, so keep it off in shared production logs.

## Try the product

1. Enter keywords and choose **Read coverage**.
2. Stay in **Read** while bodies load and AI prepares schemas. Use **Preview schema** to inspect scopes, evidence and route finders.
3. Choose a schema to open its checked map, or **Build it yourself** to use Rectangle/Lasso in Frame and find/draw routes in Connect.
4. In **Explore**, travel the map and reopen its Frame/Connect editors. **Edit schema / Add scopes** edits the shared frame and each subset's selection and route modules.

For live topics, News Metro reads public Google News RSS results and publisher pages. Publisher sites may block extraction or require a subscription, so some full articles may be unavailable even when their headlines appear.

## Production

Build and run the production server:

```bash
npm run build
npm start
```

The app listens on port `3000` by default. Set `PORT` to use another port. To verify a production build, run:

```bash
npm run verify:server
```

## Docker

With Docker installed:

```bash
npm run docker:up
```

Open [http://localhost:8080](http://localhost:8080). Add `OPENAI_API_KEY` to your shell or `.env` before starting Docker if you want the AI features.

## How it works

- **Next.js and React** provide the application and its server endpoints.
- **Tailwind CSS** styles the start screen and the dialogs; the map workspace still runs on the hand-written stylesheets in `src/client/styles`.
- **Paper.js** draws the map, routes, stations, and travel animation.
- **D3** handles time and meaning scales used to position coverage.
- The server gathers public news coverage, extracts readable article content, and optionally uses OpenAI embeddings for semantic positioning and route finding.

The map is an editorial exploration tool. Proximity and routes suggest useful ways to move through coverage; they do not claim that one event caused another or that every source is equally reliable.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run ontology, grounding, scope and MCP integration tests |
| `npm run mcp` | Start the local headless MCP server over stdio |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm start` | Run the production build |
| `npm run verify:server` | Check the built site, health endpoint, and production assets |
| `npm run docker:up` | Build and run the app with Docker Compose |

## License

No open-source license has been declared yet. Unless a license is added, the source remains all rights reserved by its owner.

<br />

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

## License

Original project code is available under the [MIT license](LICENSE). Third-party code, fonts and media retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md).
