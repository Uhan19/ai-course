const KEY = "primer.algorithms.practice.v1";

function read(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? "{}");
    return { drafts: { ...saved?.drafts }, solved: { ...saved?.solved } };
  } catch {
    return { drafts: {}, solved: {} };
  }
}

// The learner's code and which problems they have solved, kept in this browser.
export function createPracticeStore(storage) {
  const state = read(storage);
  const save = () => {
    try {
      storage?.setItem(KEY, JSON.stringify(state));
    } catch {
      // Drafts are a convenience; practice works without storage.
    }
  };
  return {
    code: (problem) => (typeof state.drafts[problem.id] === "string" ? state.drafts[problem.id] : problem.starter),
    isEdited: (problem) => typeof state.drafts[problem.id] === "string",
    isSolved: (problem) => state.solved[problem.id] === true,
    setCode(problem, text) {
      if (text === problem.starter) delete state.drafts[problem.id];
      else state.drafts[problem.id] = text;
      save();
    },
    markSolved(problem) {
      state.solved[problem.id] = true;
      save();
    },
  };
}
