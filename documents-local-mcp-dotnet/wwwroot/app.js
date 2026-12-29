const documentList = document.getElementById("document-list");
const documentCount = document.getElementById("document-count");
const form = document.getElementById("question-form");
const questionInput = document.getElementById("question");
const submitButton = document.getElementById("submit-button");
const welcome = document.getElementById("welcome");
const conversationItems = document.getElementById("conversation-items");

async function loadDocuments() {
  try {
    const [listResponse, countResponse] = await Promise.all([
      fetch("/api/documents"),
      fetch("/api/documents/count")
    ]);
    if (!listResponse.ok || !countResponse.ok) {
      throw new Error("Could not load the document library.");
    }

    const listing = await listResponse.json();
    const count = await countResponse.json();
    documentCount.textContent = count.total_documents;
    documentList.replaceChildren();

    if (listing.documents.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No supported documents yet. Add files to the documents folder.";
      documentList.append(empty);
      return;
    }

    for (const document of listing.documents) {
      const button = document.createElement("button");
      button.className = "document-item";
      button.type = "button";
      button.title = document.relativePath;
      const icon = document.createElement("span");
      icon.className = "file-icon";
      icon.textContent = document.extension === ".pdf" ? "▤" : "▧";
      const name = document.createElement("span");
      name.className = "file-name";
      name.textContent = document.relativePath;
      button.append(icon, name);
      button.addEventListener("click", () => readDocument(document.relativePath));
      documentList.append(button);
    }
  } catch (error) {
    documentList.replaceChildren();
    const message = document.createElement("p");
    message.className = "muted";
    message.textContent = error.message;
    documentList.append(message);
  }
}

async function readDocument(filename) {
  const turn = createTurn(filename);
  const responseArea = turn.querySelector(".answer-block");
  responseArea.textContent = "Loading document…";
  welcome.hidden = true;

  try {
    const response = await fetch(`/api/documents/${filename.split("/").map(encodeURIComponent).join("/")}`);
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Could not read the document.");
    }

    responseArea.replaceChildren();
    const paragraph = document.createElement("p");
    paragraph.textContent = `${result.totalChars.toLocaleString()} characters${result.truncated ? " (showing the first 10,000)" : ""}`;
    const card = document.createElement("div");
    card.className = "source-card";
    const quote = document.createElement("blockquote");
    quote.textContent = result.content || "(This document has no extractable text.)";
    card.append(quote);
    responseArea.append(paragraph, card);
  } catch (error) {
    responseArea.textContent = error.message;
    responseArea.classList.add("error-message");
  }
}

function createTurn(question) {
  const turn = document.createElement("article");
  turn.className = "turn";
  const bubble = document.createElement("div");
  bubble.className = "question-bubble";
  bubble.textContent = question;
  const answer = document.createElement("div");
  answer.className = "answer-block";
  turn.append(bubble, answer);
  conversationItems.append(turn);
  turn.scrollIntoView({ behavior: "smooth", block: "nearest" });
  return turn;
}

function addAnswer(responseArea, result) {
  responseArea.replaceChildren();
  const summary = document.createElement("p");
  summary.textContent = result.answer;
  responseArea.append(summary);

  if (result.occurrencesByDocument.length > 0) {
    const breakdown = document.createElement("div");
    breakdown.className = "source-card";
    const title = document.createElement("p");
    title.className = "source-title";
    title.textContent = "Occurrences by document";
    const list = document.createElement("ul");
    for (const item of result.occurrencesByDocument) {
      const entry = document.createElement("li");
      entry.textContent = `${item.filename}: ${item.count}`;
      list.append(entry);
    }
    breakdown.append(title, list);
    responseArea.append(breakdown);
  } else if (result.matchingDocuments > 0 && result.sources.length > 0) {
    const matchCount = document.createElement("p");
    matchCount.textContent = `${result.matchingDocuments} matching document${result.matchingDocuments === 1 ? "" : "s"}.`;
    responseArea.append(matchCount);
  }

  for (const source of result.sources) {
    const card = document.createElement("div");
    card.className = "source-card";
    const link = document.createElement("a");
    link.className = "source-title";
    link.href = `/api/documents/${source.filename.split("/").map(encodeURIComponent).join("/")}`;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = `${source.filename} · relevance ${source.relevance}`;
    const quote = document.createElement("blockquote");
    quote.textContent = source.excerpt;
    card.append(link, quote);
    responseArea.append(card);
  }

  if (result.errors.length > 0) {
    const errors = document.createElement("p");
    errors.className = "error-message";
    errors.textContent = `Some documents could not be processed: ${result.errors.map(item => `${item.filename} (${item.error})`).join("; ")}`;
    responseArea.append(errors);
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;

  welcome.hidden = true;
  const turn = createTurn(question);
  const responseArea = turn.querySelector(".answer-block");
  responseArea.textContent = "Searching your documents…";
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "The question could not be processed.");
    }
    addAnswer(responseArea, result);
  } catch (error) {
    responseArea.textContent = error.message;
    responseArea.classList.add("error-message");
  } finally {
    submitButton.disabled = false;
    questionInput.value = "";
    questionInput.focus();
  }
});

questionInput.addEventListener("input", () => {
  questionInput.style.height = "auto";
  questionInput.style.height = `${Math.min(questionInput.scrollHeight, 180)}px`;
});

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    questionInput.value = button.textContent;
    questionInput.focus();
  });
});

loadDocuments();
