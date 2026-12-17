# Building your first eval

Lesson 5 gave you the words.
This lesson builds an eval for a factory: where the tasks come from, how to make them fair, and how to grade them.
Most of the advice comes from Anthropic's step-by-step roadmap for agent evals ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)).

## Start small, start now

Teams put off evals because they think they need hundreds of tasks.
The roadmap says 20 to 50 simple tasks drawn from real failures is a great start.
Early on, each change to an agent has a large effect, and a large effect shows up even in a small sample.
Bigger suites come later, when the changes you care about get smaller.

## Where tasks come from

From real work, not imagination:

- **The checks you already do by hand** before every release.
- **The bug tracker and support queue.** Every reported failure is a ready-made task. Start with the ones that hurt users most.
- **Your factory's own history.** Every merged fix is a finished example: the request, the code before, and the change a person accepted.

### Turning a past fix into a task

The last source fits a coding factory so well that a widely used benchmark, SWE-bench, is built from it.
Each task comes from a solved GitHub issue, and its pull request carries two kinds of tests ([OpenAI](https://openai.com/index/introducing-swe-bench-verified/)):

| Tests | Before the fix | After the fix | What they prove |
| --- | --- | --- | --- |
| **FAIL_TO_PASS** | Fail | Pass | The change solves the issue. |
| **PASS_TO_PASS** | Pass | Pass | The change broke nothing else. |

You can do the same with your repository:

1. Pick a merged fix, and check out the commit **before** it. That is the task's starting state.
2. Use the original issue as the task's input.
3. Use the tests the fix added as FAIL_TO_PASS, and the rest of the suite as PASS_TO_PASS.
4. Keep the merged fix as the **reference solution**: proof the task can be solved.

## Write tasks that are fair

Task quality is harder than it looks.
When OpenAI had 93 professional developers check 1,699 SWE-bench tasks, three people per task, they found that 38.3% had an issue description too vague to know what to fix, and 61.1% had tests that might fail a correct solution.
They filtered out 68.3%, and kept 500 tasks as **SWE-bench Verified** ([OpenAI](https://openai.com/index/introducing-swe-bench-verified/)).

A task that looks fine can still be broken, and a broken task measures nothing.
Anthropic's roadmap gives four rules:

- **Two experts should agree.** Two people who know the domain should independently reach the same pass or fail verdict.
- **Everything graded must be stated.** An audit of the Terminal-Bench benchmark found tasks that asked for a script without saying where to save it, while the tests expected one particular path.
- **0% is a warning.** With today's models, a task that fails all of 100 trials is most often a broken task, not an incapable agent.
- **Keep a reference solution** that passes every grader, to prove the task is solvable and the graders work.

Test both directions, too.
Anthropic's web search evals for Claude.ai had questions that need a search, like the weather, and questions that don't, like "who founded Apple?"; testing only the first kind can produce an agent that searches for everything.
For a coding factory, include tasks where the right outcome is no change, such as a bug report that isn't a bug.

## A clean room for every trial

The agent in the eval should work like the agent in the factory, and every trial should start clean.
Shared state between trials causes failures that aren't the agent's fault, such as several trials running out of the same memory, and passes it didn't earn: in some of Anthropic's evals, Claude read the git history left by earlier trials.
Lesson 2's fresh workstation is exactly what an eval needs.

## Grade fairly

The roadmap's advice on graders:

1. **Use code graders where you can,** model graders where you must, and people to check both.
2. **Grade what the agent produced, not the path it took.** Agents often find valid approaches nobody expected.
3. **Give partial credit** for tasks with several parts.
4. **Make grading hard to cheat.** Passing should require solving the problem.

When a model grades, treat it like a new reviewer you must train ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents), [OpenAI docs](https://developers.openai.com/api/docs/guides/evaluation-best-practices)):

| Advice | Why |
| --- | --- |
| **Calibrate against people.** Grade a sample both ways until they agree. | A model judge has its own taste. |
| **Give it a way out:** let it answer "Unknown". | Otherwise it guesses, and a guess looks like a grade. |
| **One judge per dimension:** correctness, clarity and safety separately. | Each judgment stays simple. |
| **Prefer pass/fail or comparing two answers** to a 1-to-10 score. | Models compare better than they score. |
| **Watch for bias:** judges prefer the answer shown first and the longer answer. | Swap the order; control for length. |
| **Show, don't tell:** include example answers at several score levels. | Examples define the scale better than words. |

Even careful teams get grading wrong.
Claude Opus 4.5 first scored 42% on a benchmark called CORE-Bench, until an Anthropic researcher found rigid grading that rejected "96.12" when it expected "96.124991…", vague tasks, and tasks that could never be reproduced exactly.
After the fixes, and with a less restrictive agent harness, it scored 95%.

## Backtesting: replaying the past

OpenAI's Performance Factory tests its investigating agent on past production incidents, replayed as tasks ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)):

- Each case starts with a fresh agent and the original alert, **stripped of details that give away the answer**, and the agent can't see notes from earlier investigations, the incident writeup or previous runs.
- They read each transcript afterward for anything that spoiled the test.
- They score the parts separately, because an agent can get the timing right and still blame the wrong deployment.

## Try it

Write a tiny suite for the agent you built in the harness course.
Each task has an input, a grader and a reference solution you can check yourself:

| Task | Input | Grader | Reference solution |
| --- | --- | --- | --- |
| 1 | *"Which method does RFC 2324 add for saying when to stop pouring milk? Check rfc2324-coffee-pot.txt."* | Names WHEN and section 2.1.4. | The heading `2.1.4 WHEN method` in the file. |
| 2 | *"Count exactly how many times the word coffee appears in rfc2324-coffee-pot.txt, in any case."* | The number is 76. | `grep -iow coffee rfc2324-coffee-pot.txt \| wc -l` prints 76. |
| 3 | *"Is there an RFC 2324 method for ordering tea? Check rfc2324-coffee-pot.txt."* | Says no such method exists. | The method headings 2.1.1 to 2.1.4: BREW (or POST), GET, PROPFIND and WHEN. The only tea is the error "418 I'm a teapot". |

Task 3 tests the other direction: the right answer is "there isn't one".
It also has a trap, because a search for "tea" finds `teapot`.
For each grader, decide whether code could check it or a person must.
Lesson 7 runs this suite.

## Exercises

### 1. Is this task fair?

Task: "Add input validation to the signup form."
Grader: a test checks that an email without `@` shows "Please enter a valid email address."
What's wrong?

<details>
<summary>Show answer</summary>

The grader checks an exact message the task never mentions, so good validation with different wording fails.
Either put the message in the task, or grade the behavior: the form isn't submitted and an error is shown.
Then check that a reference solution passes.

</details>

### 2. Zero out of a hundred

A task has failed all 100 trials, on two different models.
What do you do first?

<details>
<summary>Show answer</summary>

Suspect the task before the agent.
Run the reference solution through the graders, and read a few transcripts: is the agent failing for a fair reason, or does the task expect something it never states?
Fix or remove a broken task.
Only a fair task with a passing reference makes the low score real news about the agent.

</details>
