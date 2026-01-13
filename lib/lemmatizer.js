"use strict";

(function (global) {
  const irregular = {
    am: "be",
    are: "be",
    is: "be",
    was: "be",
    were: "be",
    been: "be",
    being: "be",
    has: "have",
    had: "have",
    having: "have",
    does: "do",
    did: "do",
    doing: "do",
    went: "go",
    gone: "go",
    saw: "see",
    seen: "see",
    made: "make",
    took: "take",
    taken: "take",
    gave: "give",
    given: "give",
    came: "come",
    coming: "come",
    got: "get",
    gotten: "get",
    ran: "run",
    running: "run",
    ate: "eat",
    eaten: "eat",
    wrote: "write",
    written: "write",
  };

  function isConsonant(char) {
    return char && !"aeiou".includes(char);
  }

  function undouble(word) {
    if (word.length < 3) return word;
    const last = word[word.length - 1];
    const prev = word[word.length - 2];
    if (last === prev && isConsonant(last)) {
      return word.slice(0, -1);
    }
    return word;
  }

  function lemma(word) {
    const lower = word.toLowerCase();
    if (irregular[lower]) return irregular[lower];

    if (lower.endsWith("ation") && lower.length > 6) {
      return lower.slice(0, -5);
    }

    if (lower.endsWith("able") && lower.length > 5) {
      return lower.slice(0, -4);
    }

    if (lower.endsWith("ies") && lower.length > 4) {
      return lower.slice(0, -3) + "y";
    }

    if (lower.endsWith("ves") && lower.length > 4) {
      const base = lower.slice(0, -3);
      if (base.endsWith("li")) return base.slice(0, -1) + "fe";
      if (base.endsWith("wi")) return base.slice(0, -1) + "fe";
      return base + "f";
    }

    if (lower.endsWith("ing") && lower.length > 5) {
      let base = lower.slice(0, -3);
      base = undouble(base);
      if (base.endsWith("y")) return base;
      if (base.endsWith("i")) return base.slice(0, -1) + "y";
      return base;
    }

    if (lower.endsWith("ied") && lower.length > 4) {
      return lower.slice(0, -3) + "y";
    }

    if (lower.endsWith("ed") && lower.length > 3) {
      let base = lower.slice(0, -2);
      base = undouble(base);
      if (base.endsWith("i")) return base.slice(0, -1) + "y";
      return base;
    }

    if (lower.endsWith("es") && lower.length > 3) {
      const base = lower.slice(0, -2);
      if (/(s|x|z|ch|sh)$/.test(base)) return base;
    }

    if (lower.endsWith("s") && lower.length > 2) {
      if (/(ss|us|is)$/.test(lower)) return lower;
      return lower.slice(0, -1);
    }

    return lower;
  }

  global.simpleLemmatizer = { lemmatize: lemma };
})(window);
