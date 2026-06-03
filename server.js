const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
const ROOT = __dirname;
const ARTICLES_FILE = path.join(ROOT, "status-system-meta-html.md");
const PUBLIC_DIR = path.join(ROOT, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "all",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "because",
  "but",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "how",
  "if",
  "in",
  "into",
  "is",
  "it",
  "may",
  "not",
  "of",
  "on",
  "or",
  "our",
  "that",
  "the",
  "this",
  "to",
  "was",
  "what",
  "when",
  "why",
  "will",
  "with",
  "you",
  "your",
  "я",
  "и",
  "а",
  "в",
  "во",
  "на",
  "не",
  "что",
  "как",
  "почему",
  "если",
  "это",
  "у",
  "за",
  "из",
  "по",
  "про",
  "для",
  "ли",
  "мой",
  "моя",
  "мне",
  "меня",
]);

const RU_EN_TERMS = {
  аккаунт: ["account", "profile"],
  апгрейд: ["upgrade", "upgraded", "higher"],
  баланс: ["balance"],
  бонус: ["bonus", "promotional", "credits"],
  валюта: ["currency", "currencies", "exchange", "rate"],
  депозит: ["deposit", "deposits", "credited"],
  задержка: ["delay", "refresh", "updated"],
  золото: ["gold"],
  конвертация: ["converted", "conversion", "exchange"],
  обновился: ["updated", "reflected", "changed"],
  обновление: ["updated", "refresh"],
  платина: ["platinum"],
  пополнение: ["deposit", "deposits", "credited"],
  прибыль: ["profit", "trading", "results"],
  прогресс: ["progress"],
  профиль: ["profile"],
  статус: ["status"],
  счет: ["account", "profile"],
  торговля: ["trading"],
  трейдинг: ["trading"],
  уровень: ["level", "levels"],
  средства: ["funds", "money"],
  вывод: ["withdraw", "withdrawal", "withdrawals"],
  вывести: ["withdraw", "withdrawal", "withdrawals"],
  выведу: ["withdraw", "withdrawal", "withdrawals"],
  вывел: ["withdraw", "withdrawal", "withdrawals"],
  вывела: ["withdraw", "withdrawal", "withdrawals"],
};

const LOCAL_ANSWERS = {
  "bonus-funds-didn-t-affect-your-status":
    "Bonus funds do not increase status progress. Only real-money deposits, meaning the user's own funds, count toward status. If a user makes a deposit and receives a bonus, only the real deposit amount is added to progress.",
  "deposit-isn-t-reflected-in-your-progress":
    "The most common reason a deposit is not reflected in status progress is that it has not been credited yet. Only credited deposits count toward progress; pending deposits are not included. Once the deposit is credited, progress should update automatically.",
  "status-didn-t-change-after-making-a-deposit":
    "Status may not change after a deposit if the accumulated deposit amount has not reached the requirement for the next level. The user should check the required amount and remaining progress in their profile.",
  "progress-is-less-than-expected":
    "If progress is lower than expected, the likely reason is currency conversion. Deposits in another currency are converted to USD at the exchange rate at the time they are credited, so the final amount added to progress may slightly differ from the estimate.",
  "progress-didn-t-update-immediately":
    "If a deposit has already been credited but progress did not update immediately, there may be a display delay. The user should refresh the page or log in again. If the issue continues, they should contact support.",
  "balance-and-profile-status":
    "Balance and profile status are separate. A user can withdraw available funds and keep their reached status. Even if the balance becomes zero, the status already earned will not be lost.",
  "trading-results-didn-t-affect-your-status":
    "Trading results do not affect status. Profit or loss can change the balance, but status progress is based only on credited real-money deposits.",
  "transferred-funds-didn-t-affect-your-status":
    "Transfers between accounts within the same profile do not count as deposits and do not change status progress. Only credited real-money deposits count toward status progress.",
  "currency-and-progress-calculation":
    "Status progress is calculated in USD. If a deposit is made in another currency, it is converted to USD using the exchange rate at the time it is credited. Because exchange rates change, the amount may slightly differ from what the user expected.",
  "upgrading-your-status-faster":
    "A user can upgrade status with one large deposit or several smaller deposits, because all credited deposits are accumulated. If one deposit covers multiple thresholds, the user can move directly to a higher status level.",
  "status-levels":
    "The platform has four status levels: Basic, Gold, Platinum, and Diamond. Each next level requires a higher accumulated deposit amount; the requirement for the next level is shown in the user's profile.",
  "status-upgrade-basic-rules":
    "A profile starts with Basic status. To reach a higher status, the user needs to make deposits. All credited deposits accumulate, and once the required threshold is reached, the status upgrades automatically and takes effect immediately.",
  "what-does-and-doesn-t-affect-profile-status":
    "Only credited real-money deposits affect status. Pending deposits, bonuses, withdrawals, trading profit or loss, transfers between accounts, and current balance do not affect status progress.",
  "deposit-and-status-calculation":
    "Status calculation combines all credited real-money deposits in the profile, regardless of amount, payment method, currency, or account used within the profile. Deposits in different currencies are converted to USD after they are credited.",
  "status-progress-in-your-profile":
    "The user can check current status and progress toward the next level in their profile. The profile shows how much more needs to be deposited, usually in both USD and the account currency.",
  "when-progress-is-updated":
    "Progress updates automatically after a deposit is credited. Pending deposits are not included. After a status upgrade, the related benefits become available immediately, though the user may need to refresh the page.",
};

let articlesCache;

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(h1|h2|p|li|ul)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function tokenize(value) {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .match(/[a-zа-я0-9]+/g)
    ?.filter((word) => word.length > 1 && !STOP_WORDS.has(word)) || [];
}

function expandQuery(query) {
  const terms = new Set(tokenize(query));
  for (const term of [...terms]) {
    for (const [ru, enTerms] of Object.entries(RU_EN_TERMS)) {
      if (term.includes(ru) || ru.includes(term)) {
        enTerms.forEach((word) => terms.add(word));
      }
    }
  }
  return [...terms];
}

async function loadArticles() {
  if (articlesCache) return articlesCache;

  const markdown = await fs.readFile(ARTICLES_FILE, "utf8");
  const blocks = [...markdown.matchAll(/```html\s*([\s\S]*?)```/g)].map((match) => match[1]);

  articlesCache = blocks
    .map((block, index) => {
      const title = block.match(/<title>(.*?)<\/title>/i)?.[1]?.replace(/\s*\|.*$/, "").trim();
      const description = block.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1]?.trim();
      const articleHtml = block.match(/<article>([\s\S]*?)<\/article>/i)?.[1] || "";
      const text = htmlToText(articleHtml);
      const heading = text.split("\n")[0] || title || `Article ${index + 1}`;
      const searchableText = [heading, title, description, text].filter(Boolean).join("\n");
      const tokens = tokenize(searchableText);

      return {
        id: slugify(heading || title || `article-${index + 1}`),
        title: heading,
        metaTitle: title || heading,
        description: description || "",
        text,
        tokens,
      };
    })
    .filter((article) => article.text);

  return articlesCache;
}

function scoreArticle(article, query, expandedTerms) {
  const tokenCounts = new Map();
  for (const token of article.tokens) {
    tokenCounts.set(token, (tokenCounts.get(token) || 0) + 1);
  }

  let score = 0;
  for (const term of expandedTerms) {
    const count = tokenCounts.get(term) || 0;
    score += count > 0 ? 1 + Math.log(count) : 0;

    if (article.title.toLowerCase().includes(term)) {
      score += 2.5;
    }
  }

  const lowerText = article.text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  if (lowerText.includes(lowerQuery) && lowerQuery.length > 4) {
    score += 4;
  }

  score += scoreIntentBoost(article.id, lowerQuery);

  return score;
}

function scoreIntentBoost(articleId, lowerQuery) {
  let boost = 0;

  if (/выв(е|о|ед|ел|ела|ести)/.test(lowerQuery) || lowerQuery.includes("withdraw")) {
    if (articleId === "balance-and-profile-status") boost += 7;
    if (articleId === "what-does-and-doesn-t-affect-profile-status") boost += 4;
  }

  if (
    (lowerQuery.includes("зачислен") || lowerQuery.includes("credited")) &&
    (/(не\s+)?обнов/.test(lowerQuery) || lowerQuery.includes("not update") || lowerQuery.includes("did not update"))
  ) {
    if (articleId === "progress-didn-t-update-immediately") boost += 9;
    if (articleId === "when-progress-is-updated") boost += 5;
  }

  if (lowerQuery.includes("бонус") || lowerQuery.includes("bonus")) {
    if (articleId === "bonus-funds-didn-t-affect-your-status") boost += 8;
    if (articleId === "what-does-and-doesn-t-affect-profile-status") boost += 3;
  }

  if (lowerQuery.includes("валют") || lowerQuery.includes("курс") || lowerQuery.includes("конверт")) {
    if (articleId === "currency-and-progress-calculation") boost += 8;
    if (articleId === "progress-is-less-than-expected") boost += 5;
  }

  return boost;
}

async function retrieve(query, limit = 5) {
  const articles = await loadArticles();
  const expandedTerms = expandQuery(query);

  return articles
    .map((article) => ({
      ...article,
      score: scoreArticle(article, query, expandedTerms),
    }))
    .filter((article) => article.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function splitSentences(text) {
  return text
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function buildExtractiveAnswer(question, sources) {
  if (!sources.length) {
    return "I could not find enough information in the help-center articles to answer confidently. Try rephrasing the question or adding an article that covers this topic.";
  }

  const topAnswer = LOCAL_ANSWERS[sources[0].id];
  if (topAnswer) {
    const related = sources
      .slice(0, 3)
      .map((source) => source.title)
      .join(", ");

    return [
      topAnswer,
      "",
      `Based on these help-center articles: ${related}.`,
    ].join("\n");
  }

  const terms = new Set(expandQuery(question));
  const bestSentences = [];

  for (const source of sources.slice(0, 3)) {
    const ranked = splitSentences(source.text)
      .map((sentence) => {
        const sentenceTerms = tokenize(sentence);
        const score = sentenceTerms.reduce((sum, term) => sum + (terms.has(term) ? 1 : 0), 0);
        return { sentence, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    for (const item of ranked) {
      if (!bestSentences.some((existing) => existing === item.sentence)) {
        bestSentences.push(item.sentence);
      }
    }
  }

  const usefulSentences = bestSentences.slice(0, 5);
  if (!usefulSentences.length) {
    usefulSentences.push(...splitSentences(sources[0].text).slice(0, 3));
  }

  return [
    "Based on the help-center articles:",
    "",
    ...usefulSentences.map((sentence) => `- ${sentence}`),
    "",
    "If the question depends on a specific account, or if the deposit has already been credited but progress still does not update after refreshing the page, the user should contact support.",
  ].join("\n");
}

function buildContext(sources) {
  return sources
    .map((source, index) => {
      return `SOURCE ${index + 1}: ${source.title}\n${source.text}`;
    })
    .join("\n\n---\n\n");
}

async function askLlm(question, sources) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || "gpt-5.4-mini";
  const body = {
    model,
    temperature: 0.2,
    input: [
      {
        role: "system",
        content:
          "You are a help-center assistant for a trading platform. Answer in English. Use only the provided help-center sources. Do not provide trading or investment advice. If the sources do not contain the answer, say that the help center does not have enough information. Keep the answer concise and practical.",
      },
      {
        role: "user",
        content: `Question:\n${question}\n\nHelp-center sources:\n${buildContext(sources)}`,
      },
    ],
  };

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM request failed: ${response.status} ${errorText}`);
  }

  const json = await response.json();
  return json.output_text || json.output?.flatMap((item) => item.content || []).map((item) => item.text).filter(Boolean).join("\n") || null;
}

async function handleAsk(req, res) {
  const rawBody = await readRequestBody(req);
  const payload = JSON.parse(rawBody || "{}");
  const question = String(payload.question || "").trim();

  if (!question) {
    sendJson(res, 400, { error: "Enter a question." });
    return;
  }

  const sources = await retrieve(question);
  let answer;
  let mode = "local";
  let llmError = null;

  try {
    const llmAnswer = await askLlm(question, sources);
    if (llmAnswer) {
      answer = llmAnswer;
      mode = "llm";
    }
  } catch (error) {
    llmError = error.message;
  }

  if (!answer) {
    answer = buildExtractiveAnswer(question, sources);
  }

  sendJson(res, 200, {
    answer,
    mode,
    llmError,
    sources: sources.map((source) => ({
      id: source.id,
      title: source.title,
      description: source.description,
      score: Number(source.score.toFixed(2)),
      excerpt: splitSentences(source.text).slice(0, 3).join(" "),
    })),
  });
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body is too large"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload, null, 2));
}

async function serveStatic(req, res) {
  const requestPath = new URL(req.url, `http://${req.headers.host}`).pathname;
  const normalizedPath = requestPath === "/" ? "/index.html" : requestPath;
  const filePath = path.normalize(path.join(PUBLIC_DIR, normalizedPath));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/healthz") {
      sendJson(res, 200, { status: "ok" });
      return;
    }

    if (req.method === "POST" && req.url === "/api/ask") {
      await handleAsk(req, res);
      return;
    }

    if (req.method === "GET") {
      await serveStatic(req, res);
      return;
    }

    res.writeHead(405);
    res.end("Method not allowed");
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(PORT, HOST, async () => {
  const articles = await loadArticles();
  console.log(`Help-center prototype is running on http://${HOST}:${PORT}`);
  console.log(`Loaded ${articles.length} help-center articles.`);
  if (!process.env.OPENAI_API_KEY) {
    console.log("OPENAI_API_KEY is not set, so answers use local retrieval mode.");
  }
});
