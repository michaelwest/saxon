"use strict";

const CONFIG = {};

const state = {
  etymology: {},
};

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "for",
  "from",
  "has",
  "have",
  "he",
  "her",
  "him",
  "his",
  "if",
  "in",
  "is",
  "it",
  "its",
  "me",
  "my",
  "no",
  "not",
  "of",
  "on",
  "or",
  "our",
  "she",
  "so",
  "that",
  "the",
  "their",
  "them",
  "then",
  "there",
  "they",
  "this",
  "to",
  "was",
  "we",
  "were",
  "what",
  "when",
  "which",
  "who",
  "with",
  "you",
  "your",
]);

const statusEl = document.getElementById("status");
const inputEl = document.getElementById("input");
const analyzeBtn = document.getElementById("analyze");
const clearBtn = document.getElementById("clear");
const highlightedEl = document.getElementById("highlighted");
const tooltipEl = document.getElementById("tooltip");

function setStatus(message) {
  statusEl.textContent = message;
}

async function loadData() {
  const [etymology] = await Promise.all([
    fetch("data/etymology.json").then((res) => res.json()),
  ]);
  state.etymology = etymology;

  analyzeBtn.disabled = false;
  setStatus("Ready");
}

function tokenize(text) {
  if (!text) return [];
  const regex = /[A-Za-z]+(?:['-][A-Za-z]+)*|[^A-Za-z]+/g;
  const tokens = [];
  for (const match of text.matchAll(regex)) {
    const chunk = match[0];
    const isWord = /^[A-Za-z]/.test(chunk);
    tokens.push({
      text: chunk,
      lower: isWord ? chunk.toLowerCase() : "",
      isWord,
    });
  }
  return tokens;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function lemmaOf(word) {
  if (window.simpleLemmatizer?.lemmatize) {
    return window.simpleLemmatizer.lemmatize(word);
  }
  if (word.endsWith("ies") && word.length > 4) return word.slice(0, -3) + "y";
  if (word.endsWith("es") && word.length > 3) return word.slice(0, -2);
  if (word.endsWith("s") && word.length > 2) return word.slice(0, -1);
  if (word.endsWith("ed") && word.length > 3) return word.slice(0, -2);
  if (word.endsWith("ing") && word.length > 5) return word.slice(0, -3);
  return word;
}

function getOrigin(word) {
  const lemma = lemmaOf(word);
  if (state.etymology[lemma]) return state.etymology[lemma];
  if (word.endsWith("ation") && word.length > 5) return "latin";
  return "unknown";
}

function getOriginForWord(word) {
  if (state.etymology[word]) return state.etymology[word];
  return "unknown";
}

function render(tokens) {
  const highlightHtml = tokens
    .map((token) => {
      if (!token.isWord) return escapeHtml(token.text);
      if (STOPWORDS.has(token.lower)) return escapeHtml(token.text);
      const lemma = lemmaOf(token.lower);
      const origin = getOrigin(token.lower);
      const wordOrigin = getOriginForWord(token.lower);
      const highlightClass = ["latin", "french", "greek"].includes(origin)
        ? "loan"
        : ["mixed", "unknown"].includes(origin)
        ? "unclear"
        : origin;
      return `<span class="word ${highlightClass}" data-word="${escapeHtml(token.lower)}" data-word-origin="${escapeHtml(wordOrigin)}" data-lemma="${escapeHtml(lemma)}" data-lemma-origin="${escapeHtml(origin)}">${escapeHtml(token.text)}</span>`;
    })
    .join("");

  highlightedEl.innerHTML = highlightHtml;
}

async function analyze() {
  const text = inputEl.value;
  const tokens = tokenize(text);

  render(tokens);
  setStatus("Ready");
}

clearBtn.addEventListener("click", () => {
  inputEl.value = "";
  highlightedEl.textContent = "";
});

analyzeBtn.addEventListener("click", () => {
  analyze();
});

loadData().catch((err) => {
  console.error(err);
  setStatus("Failed to load lexicon");
});

function positionTooltip(target) {
  const rect = target.getBoundingClientRect();
  const tooltipRect = tooltipEl.getBoundingClientRect();
  const padding = 12;
  let top = rect.bottom + padding;
  let left = rect.left + rect.width / 2 - tooltipRect.width / 2;

  if (left < padding) left = padding;
  if (left + tooltipRect.width > window.innerWidth - padding) {
    left = window.innerWidth - tooltipRect.width - padding;
  }
  if (top + tooltipRect.height > window.innerHeight - padding) {
    top = rect.top - tooltipRect.height - padding;
  }

  tooltipEl.style.top = `${Math.max(top, padding)}px`;
  tooltipEl.style.left = `${Math.max(left, padding)}px`;
}

function showTooltip(target) {
  if (!tooltipEl) return;
  const word = target.dataset.word || "";
  const wordOrigin = target.dataset.wordOrigin || "unknown";
  const lemma = target.dataset.lemma || "";
  const lemmaOrigin = target.dataset.lemmaOrigin || "unknown";
  tooltipEl.innerHTML = `
    <div class="tooltip__label">Word</div>
    <strong>${escapeHtml(word)}</strong> → ${escapeHtml(wordOrigin)}
    <div class="tooltip__label">Lemma</div>
    <strong>${escapeHtml(lemma)}</strong> → ${escapeHtml(lemmaOrigin)}
  `;
  tooltipEl.classList.add("is-visible");
  tooltipEl.setAttribute("aria-hidden", "false");
  positionTooltip(target);
}

function hideTooltip() {
  if (!tooltipEl) return;
  tooltipEl.classList.remove("is-visible");
  tooltipEl.setAttribute("aria-hidden", "true");
}

highlightedEl.addEventListener("mouseover", (event) => {
  const target = event.target.closest(".word");
  if (!target) return;
  showTooltip(target);
});

highlightedEl.addEventListener("mouseout", (event) => {
  const target = event.target.closest(".word");
  if (!target) return;
  if (event.relatedTarget && target.contains(event.relatedTarget)) return;
  hideTooltip();
});

highlightedEl.addEventListener("touchstart", (event) => {
  const target = event.target.closest(".word");
  if (!target) {
    hideTooltip();
    return;
  }
  showTooltip(target);
}, { passive: true });

document.addEventListener("touchstart", (event) => {
  if (event.target.closest(".word")) return;
  hideTooltip();
}, { passive: true });

window.addEventListener("resize", () => {
  hideTooltip();
});
