const form = document.querySelector("#questionForm");
const questionInput = document.querySelector("#question");
const answerEl = document.querySelector("#answer");
const sourcesEl = document.querySelector("#sources");
const modePill = document.querySelector("#modePill");
const sampleButton = document.querySelector("#sampleButton");

const sampleQuestions = [
  "Why is my deposit not reflected in status progress?",
  "Do bonus funds increase my status?",
  "What happens to my status if I withdraw money?",
  "Why is my progress lower than expected?",
  "Can I move up more than one status level at once?",
];

let sampleIndex = 0;

sampleButton.addEventListener("click", () => {
  questionInput.value = sampleQuestions[sampleIndex % sampleQuestions.length];
  sampleIndex += 1;
  questionInput.focus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;

  setLoading(true);
  answerEl.textContent = "Finding relevant articles and preparing an answer...";
  sourcesEl.innerHTML = "";

  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Could not get an answer.");
    }

    answerEl.textContent = data.answer;
    modePill.textContent = data.mode === "llm" ? "LLM answer" : "local search";
    renderSources(data.sources || [], data.llmError);
  } catch (error) {
    answerEl.textContent = error.message;
    sourcesEl.innerHTML = '<p class="empty">Sources could not be loaded.</p>';
  } finally {
    setLoading(false);
  }
});

function setLoading(isLoading) {
  const button = form.querySelector("button");
  button.disabled = isLoading;
  button.textContent = isLoading ? "Searching..." : "Ask";
}

function renderSources(sources, llmError) {
  if (!sources.length) {
    sourcesEl.innerHTML = '<p class="empty">No matching articles found.</p>';
    return;
  }

  sourcesEl.innerHTML = sources
    .map((source) => {
      return `
        <article class="source">
          <div class="source-title">
            <span>${escapeHtml(source.title)}</span>
            <span class="score">score ${source.score}</span>
          </div>
          <p>${escapeHtml(source.excerpt)}</p>
        </article>
      `;
    })
    .join("");

  if (llmError) {
    const warning = document.createElement("p");
    warning.className = "warning";
    warning.textContent = "The LLM did not respond, so the local answer is shown.";
    sourcesEl.appendChild(warning);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
