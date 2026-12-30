export const LESSONS = [
  {
    id: 0,
    title: "Big-O: what your code costs",
    summary: "Count how the work grows, spot hidden loops, and trade space for time. The question every interview asks.",
    file: "lessons/00-big-o.md",
    flashcards: [
      {
        front: "What does Big-O tell you?",
        back: "How the work grows when the input grows, keeping only the part that grows fastest. It is not a time in seconds.",
        keyConcept: true,
      },
      {
        front: "Loops side by side, or nested: what do you do with their costs?",
        back: "Side by side: **add**, then keep the biggest. Nested: **multiply**.",
        keyConcept: true,
      },
      {
        front: "What does it cost to sort an array, then make one pass over it?",
        back: "O(n log n) + O(n) = **O(n log n)**. Not O(n²).",
        keyConcept: true,
      },
      {
        front: "Why is `b.includes(x)` inside a loop over `a` a problem?",
        back: "`includes` is a hidden loop, so the total is O(n × m). Put `b` in a `Set` first.",
      },
      {
        front: "The trick: \"have I seen it?\" and \"where did I see it?\"",
        back: "Seen it: a **Set**. Where: a **Map**. Both trade O(n) space for O(n) time.",
        keyConcept: true,
      },
      {
        front: "What kind of step gives O(log n)?",
        back: "Throwing away half of what is left each time, as binary search does.",
      },
      {
        front: "What counts as space in \"O(1) extra space\"?",
        back: "Only the extra memory you use, not the input. A few variables are O(1). A new array, set or string that grows with the input is O(n).",
      },
      {
        front: "What do you say first about a problem in an interview?",
        back: "The brute force and its cost. Then name the repeated work, and remove it.",
      },
    ],
  },
  {
    id: 1,
    title: "Two pointers",
    summary: "Replace a loop inside a loop with one pass. Four variations, why each one works, and the trick to remember for each.",
    file: "lessons/01-two-pointers.md",
    flashcards: [
      {
        front: "What question tells you whether two pointers works?",
        back: "Does what I just compared tell me which pointer to move, **without missing an answer**?",
        keyConcept: true,
      },
      {
        front: "The trick: Two Sum on a sorted array",
        back: "Pointers at both ends, moving **toward each other**. Sum `>` target: move `right` left. Sum `<` target: move `left` right.",
        keyConcept: true,
      },
      {
        front: "The trick: Container with most water",
        back: "Start as wide as possible. Always move the **shorter** wall, because it limits the height while the width shrinks.",
        keyConcept: true,
      },
      {
        front: "The trick: Remove duplicates in place",
        back: "`fast` reads, `slow` sits on the **last kept** value. New value: move `slow` **first**, then write. Return `slow + 1`.",
        keyConcept: true,
      },
      {
        front: "The trick: Move zeroes",
        back: "`slow` is the **next free** position. Non-zero value: **swap first**, then move `slow`.",
        keyConcept: true,
      },
      {
        front: "Reader and writer: when do you swap, and when do you overwrite?",
        back: "Leftovers matter: swap. Leftovers don't matter: overwrite.",
        keyConcept: true,
      },
      {
        front: "The trick: find a cycle in a linked list",
        back: "`slow` takes 1 step, `fast` takes 2. They meet: cycle. Loop while `fast && fast.next`.",
        keyConcept: true,
      },
      {
        front: "The trick: compare or merge two sorted lists",
        back: "One pointer per list. Equal: move both. Otherwise move the one on the **smaller** value. Then deal with the leftovers.",
        keyConcept: true,
      },
      {
        front: "The trick: 3Sum",
        back: "**Sort**, fix one number, then run sorted Two Sum on the rest. Skip equal neighbours.",
        keyConcept: true,
      },
      {
        front: "The trick: Trapping rain water",
        back: "Pointers at both ends, with a running max for each side. Work on the **lower** side: add its max minus its height, then move it.",
        keyConcept: true,
      },
      {
        front: "Does two pointers need a sorted array?",
        back: "Only when order decides which pointer moves. Two Sum: yes. Move zeroes, palindrome and container: no.",
      },
      {
        front: "Why does `removeDuplicates` return a number, not an array?",
        back: "It changes the array in place. The number says how many elements at the front count, and the rest is leftover.",
      },
      {
        front: "Unsorted array, find a pair and return the original indexes. What do you use?",
        back: "A **Map** from value to index: O(n) time, O(n) space. Sorting would lose the indexes.",
      },
      {
        front: "Name a real use of one pointer per list.",
        back: "Finding payments that a provider has and your ledger doesn't, or merging log streams by time.",
      },
    ],
  },
];
