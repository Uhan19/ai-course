# The algorithms course: design and lesson template

The course is interview preparation: each lesson teaches one technique well enough to recognize it, explain it and write it from memory in TypeScript.
It lives in `app/courses/algorithms/` and uses the app's existing progress, flashcards, sign-in and history.

## What each lesson has, in order

1. **The idea**: what it is, and what it saves over brute force.
2. **The variations at a glance**: a table of each variation, how its pointers (or other state) move, and when to pick it.
3. **One section per variation**, each with:
   - an example, with a step-through where movement matters
   - the TypeScript code
   - **Why this variation**: why it fits this problem and why another one doesn't
   - **In real software**: one concrete use
   - **The trick**: a blockquote with two or three numbered points to remember in an interview, and a one-line version
4. **How to recognize it**: clue in the problem to variation.
5. **Quick answers to your questions**: the learner's own questions, one or two lines each, with a tiny example.
6. **All the tricks on one page**: a table to reread before an interview.
7. **Exercises**: recognition questions with hidden answers.
8. **Flashcards**: every trick is a key concept card, so it also lands in the review deck.

Beside the text, the **Practice** pane has problems from easy to hard, at least one per variation, each with tests, a hint and a solution.

## Rules

- Explanations and problem statements are written from scratch. Link to the LeetCode original instead of copying it.
- Examples are invented: nothing about a real company, employer or person.
- A problem's title and statement don't name the technique's variation. The hint does, because recognizing it is part of the practice.
- One sentence per line in the markdown, like the other courses.

## Adding a lesson

| What | Where |
| --- | --- |
| Text | `lessons/NN-name.md`, starting with `# <the lesson's title>` |
| Title, summary, flashcards | `lessons.js` |
| Step-throughs | `steps.js`: a function that runs the algorithm and records frames, shown by a `steps` code block holding its name |
| Practice problems | `problems.js`: statement, starter, solution, tests, hint |

`npm test` runs every solution against its tests, checks that no starter already passes, and checks that every step-through a lesson names exists.

## Choices

- **Text plus step-throughs plus a practice pane** was picked over text only, because pointer movement is easier to see than to read, and interviews ask for running code.
- **Learner code runs in a Web Worker** in the browser, with a time limit per test, so an endless loop can't freeze the page. It needs no Ollama or Docker, so it works on the website.
- **Drafts and solved marks stay in the browser**. Finishing a lesson still means marking its flashcards, so the database needs no change.
