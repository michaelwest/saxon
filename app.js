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
      const tooltip = `word: ${token.lower} -> ${wordOrigin}\nlemma: ${lemma} -> ${origin}`;
      const highlightClass = ["latin", "french", "greek"].includes(origin)
        ? "loan"
        : ["mixed", "unknown"].includes(origin)
        ? "unclear"
        : origin;
      return `<span class="word ${highlightClass}" title="${escapeHtml(tooltip)}">${escapeHtml(token.text)}</span>`;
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
