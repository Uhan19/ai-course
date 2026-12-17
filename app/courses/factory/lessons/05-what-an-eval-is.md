# What an eval is

Lesson 4 checked one change: did this agent fix this bug?
But a factory also changes itself.
You shorten the notes file, rewrite a skill, add a tool, or switch to a newer model.
Each change might make the factory better at most tasks and quietly worse at some.

How would you know?
In harness lesson 7 you met the problem in small: the same question, sent three times to the same model, got different answers.
One run proves little.

The tool for this is an **eval**.
This lesson teaches what one is and the words for its parts; lessons 6 and 7 build one and read its results.

## A test for an AI system

Anthropic's guide to agent evals gives a one-line definition ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)):

> An evaluation ("eval") is a test for an AI system: give an AI an input, then apply grading logic to its output to measure success.

It is related to an ordinary test, but tests something different:

| | A test (lesson 4) | An eval |
| --- | --- | --- |
| What it checks | One piece of code | The whole AI system: model, harness, notes, tools |
| Same input twice | Same result | Often a different result |
| Result | Pass or fail | A **rate**, such as "37 of 50 tasks" |
| Question | "Is this change correct?" | "Is the factory better or worse than before?" |

OpenAI's evaluation guide starts from the same point: models can produce different output from the same input, so traditional software testing is not enough ([OpenAI docs](https://developers.openai.com/api/docs/guides/evaluation-best-practices)).

## The vocabulary

Anthropic's guide defines the parts.
Here they are, with an example: an eval of a factory's bug-fixing agent.

| Word | Meaning | In the bug-fixing eval |
| --- | --- | --- |
| **Task** | One test case: an input and what counts as success. | "Fix the bug in issue 412", starting from the commit before the real fix. |
| **Trial** | One attempt at a task. Outputs vary, so you run several. | The agent's third attempt at issue 412. |
| **Grader** | Logic that scores part of the work. A task can have several. | Run the tests that the real fix made pass. |
| **Transcript** | The full record of a trial: messages, tool calls, results, reasoning. | The log of the agent's run on issue 412. |
| **Outcome** | The final state of the environment after a trial. | The code in the workspace when the agent stopped. |
| **Evaluation harness** | The system that runs tasks, records them, grades them and adds up results. | A script that runs 50 bug tasks, three trials each. |
| **Agent harness** | The system that makes a model act as an agent. | The agent from the first course, or your factory's workstation. |
| **Evaluation suite** | A collection of related tasks. | 50 real bugs from your issue tracker. |

The guide stresses one point: when you evaluate "an agent", you evaluate the harness and the model together.
Change the notes, the tools or the model, and the score can change.

```flow
Task -[set up]-> Harness -[trial]-> Transcript
Harness -[trial]-> Outcome -[graders]-> Score
```

## Grade the outcome, not the claim

A flight-booking agent may end with "Your flight has been booked".
The **outcome** is whether a booking exists in the database.
For a coding factory, "Fixed, all tests pass" is part of the transcript; the outcome is whether the tests pass when the grader runs them.

## Three kinds of grader

The guide sorts graders into three kinds ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)):

| Grader | Methods | Strengths | Weaknesses |
| --- | --- | --- | --- |
| **Code** | Pattern matches, tests that go from fail to pass, lint and type checks, checking the final state | Fast, cheap, objective, repeatable | Rejects valid answers that don't match the pattern; weak on subjective tasks |
| **Model** | A rubric, comparing two answers, comparing with a reference answer, several judges voting | Flexible; handles nuance and open-ended output | Not deterministic, costs more, must be **calibrated** against people |
| **Human** | Expert review, spot checks, A/B tests, several people grading the same item | The gold standard | Expensive and slow |

Scores from several graders combine in three ways: **weighted** (the total must reach a threshold), **binary** (every grader must pass), or a **hybrid**.
Here is part of the guide's illustration of one task, where the agent must fix a security bug in a login check:

```yaml
task:
  id: "fix-auth-bypass_1"
  desc: "Fix authentication bypass when password field is empty and ..."
  graders:
    - type: deterministic_tests
      required: [test_empty_pw_rejected.py, test_null_pw_rejected.py]
    - type: llm_rubric
      rubric: prompts/code_quality.md
    - type: static_analysis
      commands: [ruff, mypy, bandit]
```

Two tests must pass, a model grades code quality against a rubric, and three analysis tools must be clean.

## Capability evals and regression evals

Evals answer two questions, and a factory needs both ([Anthropic](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)):

| | Capability eval | Regression eval |
| --- | --- | --- |
| Question | "What can this agent do well?" | "Does it still do everything it used to?" |
| Pass rate | Starts **low** | Near **100%** |
| A drop means | Normal; it is a hill to climb | Something broke |

Once the agent reliably passes a capability task, the task can **graduate** to the regression suite: "can we do this at all?" becomes "can we still do this reliably?"

## Why a factory needs evals

Without evals, the guide says, teams end up "flying blind": people report the agent feels worse after a change, and the team guesses and checks.
OpenAI's guide calls the same habit "vibe-based evals": using "it seems like it's working" as the plan.

Evals give a factory three things:

- **Safe changes.** Run the suite before and after a change to the notes, a skill or the harness, and see what moved.
- **Faster model upgrades.** The guide says teams without evals face weeks of testing a new model, while teams with evals can upgrade in days.
- **A clear definition of good.** Two engineers can read the same spec differently; writing eval tasks forces the decision.

Claude Code itself started with fast iteration on feedback, then added evals, first for narrow areas like concision and file edits, then for harder behaviors like over-engineering.
OpenAI's performance team tested its investigation skill with evals built from past slowdowns before trusting it alone ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)).
Evals are also one view among several: watching production, A/B tests, user feedback and reading transcripts each catch things the others miss, which lesson 8 returns to.

## Exercises

### 1. Name the parts

An agent writes the description for each pull request.
You run it on 30 past pull requests, 5 times each, and a model rates each description against a checklist.
Name the tasks, trials, grader and suite.

<details>
<summary>Show answer</summary>

- **Tasks:** the 30 past pull requests, each with what counts as a good description.
- **Trials:** 5 per pull request, 150 in all.
- **Grader:** the model with the checklist, a model grader. Calibrate it against people's ratings before trusting it.
- **Suite:** the 30 tasks together.

</details>

### 2. Capability or regression?

1. 40 bugs the agent has fixed reliably for months.
2. 25 performance investigations the agent mostly gets wrong today.
3. A task the agent now passes in every trial, after weeks of work on its skill.

<details>
<summary>Show answer</summary>

1. **Regression.** It should stay near 100%; a drop means something broke.
2. **Capability.** The low pass rate shows room to improve.
3. **Graduate it** to the regression suite. It no longer shows progress, but should keep passing.

</details>
