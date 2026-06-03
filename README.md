# Help Center Assistant Prototype

A simple question-answer prototype for the help-center articles in `status-system-meta-html.md`.

## Как запустить

```bash
npm start
```

Open in a browser:

```text
http://localhost:8787
```

## How it works

- The server reads HTML blocks from `status-system-meta-html.md`.
- Each article becomes a separate source.
- The user's question is matched against relevant articles.
- Without an API key, the prototype returns a local answer based on the retrieved articles.
- If `OPENAI_API_KEY` is set, the server sends the question and retrieved articles to an LLM and returns a more natural answer.

## Enable LLM mode

```bash
OPENAI_API_KEY="your_api_key" node server.js
```

By default, the server uses the model from `OPENAI_MODEL` if it is set:

```bash
OPENAI_API_KEY="your_api_key" OPENAI_MODEL="your_model" node server.js
```

If `OPENAI_MODEL` is not set, the prototype uses `gpt-5.4-mini`.

## Deploy as a small web app

### Option A: Render

1. Create a GitHub repository and push these files.
2. In Render, create a new Web Service from that repository.
3. Use these settings:
   - Runtime: Node
   - Build command: leave empty
   - Start command: `npm start`
   - Health check path: `/healthz`
4. Add environment variables:
   - `NODE_ENV=production`
   - `OPENAI_API_KEY=your_api_key`
   - `OPENAI_MODEL=gpt-5.4-mini`
5. Deploy.

The included `render.yaml` can also be used as a Render Blueprint.

### Option B: Railway

1. Create a GitHub repository and push these files.
2. In Railway, create a new project from the repository.
3. Add environment variables:
   - `NODE_ENV=production`
   - `OPENAI_API_KEY=your_api_key`
   - `OPENAI_MODEL=gpt-5.4-mini`
4. Railway should run `npm start` automatically from `package.json`.

The server uses the hosting provider's `PORT` variable and binds to `0.0.0.0` in production.

## Next improvements

- Replace local keyword search with embeddings and a vector database.
- Add links to real help-center article URLs.
- Store questions, retrieved sources, and “helpful / not helpful” feedback.
- Add language detection when articles in other languages are loaded.
- Add guardrails for finance-sensitive questions so the assistant explains the feature but does not provide trading recommendations.
