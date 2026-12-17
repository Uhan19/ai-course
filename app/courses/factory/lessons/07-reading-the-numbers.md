# Running evals and reading the numbers

You run your suite, and it prints 68%.
Last week it printed 64%.
Did your change make the factory better?

Maybe.
This lesson is about why eval numbers wobble, how big the wobble is, and how to tell a real change from luck.
It needs a little statistics, built from the start.

## Why the numbers wobble

| Source | What it means | Example |
| --- | --- | --- |
| **The agent** | The model picks each next token with some randomness, so a task can go differently each time. | Harness lesson 7: same question, same model, answers of 22 and 79. |
| **The tasks** | Your suite is a sample of all the tasks the factory will ever see. Another sample would score differently. | 50 bugs from last quarter, not all bugs ever. |
| **The machine** | Memory limits, timeouts and busy servers change results. | A container killed for using too much memory. |

## Trials: run each task more than once

Because the agent varies, run each task several times; each attempt is a **trial**.
Anthropic's guide describes two ways to sum up trials ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)):

| Measure | Question | As k grows |
| --- | --- | --- |
| **pass@k** | Did **at least one** of k trials succeed? | Rises |
| **pass^k** | Did **all** k trials succeed? | Falls |

The guide's example: an agent that succeeds 75% of the time passes all three of three trials with probability 0.75 × 0.75 × 0.75 ≈ 42%.
The chance that at least one passes is 1 − 0.25 × 0.25 × 0.25 ≈ 98%.
By ten trials, pass@k is close to 100% and pass^k close to 0.

**pass@k** fits a factory that checks its own results: if the tests decide, it can try three times and keep the attempt that passes.
**pass^k** fits anything people rely on without checking each time, such as a support agent's answers.

## How big is the wobble?

Anthropic's research on eval statistics suggests a shift in what the score is ([Anthropic](https://www.anthropic.com/research/statistical-approach-to-model-evals)).
Imagine your tasks were drawn from a huge "universe" of possible tasks.
What you care about is the agent's average over that universe, and your suite's score is an estimate of it.

Statistics measures how good the estimate is with the **standard error of the mean**, or **SEM**.
When each task passes or fails, it is:

```text
SEM = square root of ( p × (1 − p) ÷ n )

p = the pass rate, as a fraction (0.68 for 68%)
n = the number of tasks
```

The **95% confidence interval** is the score plus or minus 1.96 × SEM: roughly, the range where the true average probably lies.

A worked example with real numbers: OpenAI reported that GPT-4o solved 33.2% of the 500 tasks in SWE-bench Verified ([OpenAI](https://openai.com/index/introducing-swe-bench-verified/)).

```text
SEM = square root of ( 0.332 × 0.668 ÷ 500 ) ≈ 0.021, about 2.1 points
95% interval = 33.2% ± 1.96 × 2.1 ≈ 33.2% ± 4.1, so 29.1% to 37.3%
```

"33.2%" really means "somewhere around 29% to 37%".

The interval shrinks with the square root of the number of tasks: four times the tasks, half the width.
At a pass rate near 50%, where the wobble is largest:

| Tasks | 95% interval, about |
| --- | --- |
| 20 | ± 22 points |
| 50 | ± 14 points |
| 100 | ± 10 points |
| 500 | ± 4 points |

So 20 to 50 tasks is enough at first (lesson 6), when changes are often tens of points; small changes need more tasks.
Working out how many is called **power analysis**, and the research recommends it before trusting a comparison.

## Sharper numbers from the same suite

The same research gives three ways to sharpen the numbers without new tasks:

1. **Average the trials within each task.** Run each task several times and use its average as the task's score. This removes much of the agent's own randomness.
2. **Compare in pairs.** Run both versions on the **same tasks** and compare task by task. Frontier models tend to get the same questions right and wrong, with correlations of 0.3 to 0.7, so pairing cancels a lot of noise for free. A simple way to see it is to count the tasks that **flipped** in each direction.
3. **Count related tasks as related.** Tasks from the same bug or the same file rise and fall together. Treating them as independent makes the interval look too narrow; on popular evals, the correctly grouped ("clustered") error can be more than three times the naive one.

## The machine is part of the test

Anthropic ran the same model, harness and tasks from Terminal-Bench 2.0, a benchmark of hard terminal tasks, changing only the resources each container got ([Anthropic](https://www.anthropic.com/research/infrastructure-noise)):

- With strict limits, 5.8% of tasks failed from infrastructure errors; with no limits, 0.5%.
- The success rate differed by **6 percentage points** between the most and least generous setups.
- They also noticed pass rates change with the time of day, likely because the model's servers are slower under heavy traffic.

Their advice: until setups are documented and matched, differences below 3 points on these leaderboards deserve skepticism.
For your factory: **change one thing at a time**, run both versions on the same machines close together in time, and count infrastructure errors separately from agent failures.

## Read the transcripts

A score says **that** something changed; only transcripts say **why**.
Anthropic's guide says they don't take eval scores at face value until someone digs into the details and reads some transcripts ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)).

Harness lesson 7 has a real example: six trials of the coffee-count question, graded against the right answer of 76, score **0 of 6**.
Is the task broken, the warning sign from lesson 6?
The reference solution says no: `grep -iow coffee` gives 76, so the task is solvable and the grader is right.
The transcripts say why the agent failed: five trials ran a command that also counted the `coffee` inside `coffeepot`, and one counted by hand from a file that had been cut off.
Fair failures, pointing at what to improve.

A suite at 100% can still catch regressions, but it can no longer show progress.
The guide calls this **saturation**: time to add harder tasks.

## Try it

Run the suite you wrote in lesson 6.
Open [lesson 7 of the harness course](#harness-7) and choose **All, one after the other** under **Send to**, which sends each message to every local model.
Comparing needs the local models through Ollama; with Claude as the model, every message goes to Claude, and you can still run trials.

1. Send task 1. Start a **New conversation** and send it again, three times in all.
2. Do the same for tasks 2 and 3.
3. Grade each answer against your reference solution, and fill in pass@3 and pass^3 for each task and model.

Then: which model passed more? With 9 trials each, would you trust the difference?
Was any task 0 of 3? Read its transcript in the x-ray: fair failure or broken task?
Did any task pass on some trials and fail on others? That is the agent's own randomness, measured.

## Exercises

### 1. Is it better?

Your suite has 50 tasks.
Version A passes 30; version B passes 33.
Your teammate says B is 6 points better.
What do you say?

<details>
<summary>Show answer</summary>

At about 60% on 50 tasks, the SEM is about 7 points, so each score's 95% interval is about ± 14 points.
Six points is well inside the noise of the totals.
Compare in pairs: if B gained 3 tasks and lost none, and the transcripts show B fixing a real problem, that is more convincing.
Run more trials, and add tasks if small differences matter.

</details>

### 2. The overnight drop

Last night's run scored 5 points lower than usual, and nobody changed the agent.
Name three things to check before blaming the model.

<details>
<summary>Show answer</summary>

- **Infrastructure errors:** timeouts, out-of-memory kills, network errors, counted separately from agent failures.
- **The environment:** a changed dependency, container image, resource limit or time limit; a run at a busy time.
- **Noise:** is 5 points outside the normal spread of earlier runs for this suite size?

Then read the transcripts of the tasks that flipped.

</details>
