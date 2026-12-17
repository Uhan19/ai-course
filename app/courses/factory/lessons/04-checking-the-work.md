# Checking the work

An agent stops when the work looks done.
Whether it *is* done is another question.

Claude Code's guide describes what happens when the agent has nothing to run that tells the difference: "looks done" is all it has to go on, which makes **you** the test suite, and every mistake waits until you notice it ([Claude Code docs](https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run)).
A factory can't have a person as its test suite.
This lesson is about **checks**: things the agent can run that come back pass or fail.

## What counts as a check

Anything with a clear result the agent can read: a test file, a build's exit code, a linter, a script that compares output with a known-good file, a screenshot next to the design.
With a check, the agent closes the loop itself:

```flow
Agent -[edit]-> Code -[run]-> Check
Check -[fail: the output]-> Agent
Check -[pass + evidence]-> Done
```

You built half of this in the harness course: a tool runs, and its result goes back to the model.
A check is a tool result that says "not yet".

## The check defines the problem

An agent will work hard to make the check pass.
If the check is wrong, it will work hard on the wrong thing.

Anthropic had 16 Claude agents build a C compiler from scratch, over nearly 2,000 sessions, until it could build the Linux kernel.
The researcher behind it writes that the task verifier must be nearly perfect, otherwise Claude solves the wrong problem.
Most of his effort went into tests: good test suites, verifiers, and a new test for each mistake he saw Claude make ([Anthropic](https://www.anthropic.com/research/building-c-compiler)).

OpenAI's guide for engineering teams says tests become the **source of truth** as agents make code cheap ([OpenAI](https://learn.chatgpt.com/guides/build-ai-native-engineering-team)).
Two of its tips: write the tests as a separate step before the feature, and check that the new tests **fail** first.
A test that passes before the fix proves nothing about the fix.
For a bug: write a test that reproduces it, see it fail, fix the code, see it pass.

## Check like a user

Passing unit tests doesn't mean the feature works.
Anthropic's team building long-running agents saw Claude mark features complete after unit tests or `curl` requests, without noticing the feature didn't work end to end.
Told to use browser automation and test as a person would, it found and fixed bugs that weren't obvious from the code ([Anthropic](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents)).

OpenAI gave its agents what a tester has: a running copy of the app per worktree, the browser's developer tools, and logs and metrics, so a goal like "service startup completes in under 800ms" becomes checkable ([OpenAI](https://openai.com/index/harness-engineering/)).

## Checks an agent can read

The C compiler project found that tests written for people can hurt agents, and fixed two problems ([Anthropic](https://www.anthropic.com/research/building-c-compiler)):

| Problem | What went wrong | The fix |
| --- | --- | --- |
| **Context pollution** | Thousands of lines of output filled the agent's context. | Print a few lines, log details to a file, and put `ERROR` and the reason on one line so `grep` finds it. |
| **Time blindness** | The agent can't tell time and will run slow tests for hours. | A default `--fast` option that runs a random 1% or 10% sample. |

Check output lands in the agent's context and spends its attention budget (lesson 3).
One clear failing line teaches more than a thousand.

## Make the check hard to skip

Ask an agent to run the tests and it will, nearly every time.
"Nearly" is the problem.
The options, from softest to firmest ([Claude Code docs](https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run)):

| How | Who decides it is done |
| --- | --- |
| In the prompt: "run the auth tests after, and keep going until they pass" | The agent |
| As a goal that a separate model checks after every turn | Another model |
| As a **Stop hook**: a script runs each time the agent tries to finish, and sends it back if it fails | The harness, every time |
| In CI, with the merge blocked until it passes | The repository, every time |

A Stop hook is a few lines of Claude Code configuration.
This one runs the TypeScript type check whenever Claude tries to stop; exit code 2 sends it back to work with the errors:

```json
{
  "hooks": {
    "Stop": [
      { "hooks": [{ "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }] }
    ]
  }
}
```

CI is the last gate.
When the C compiler agents started breaking old features while adding new ones, the fix was a CI pipeline that stopped new commits from breaking existing code.

## Don't let the doer grade its own work

Some things a script can't check, like whether a page looks right.
The obvious judge, the agent that did the work, is a bad one.
Anthropic found that agents asked to evaluate their own work tend to confidently praise it, even when it's obviously mediocre.
**Separating the agent doing the work from the agent judging it** helped a lot: tuning a separate judge to be skeptical was far easier than making the worker critical of itself ([Anthropic](https://www.anthropic.com/research/harness-design-long-running-apps)).

It still takes tuning: out of the box, the post says, Claude is a poor QA agent that found real issues and then talked itself into approving the work anyway.
The fix was to read the judge's logs, find where it disagreed with the researcher, and improve its instructions; lessons 5 to 7 turn that into a method.

When you set up a reviewer, have it check the work against the work order, and tell it what to skip.
A reviewer asked to find problems will always find something, so say "report gaps that affect correctness and skip style" ([Claude Code docs](https://code.claude.com/docs/en/best-practices#review-against-your-spec)).

## Ask for evidence

"All tests pass" on its own tells you very little.
Ask for **evidence**: the command and its output, or the screenshot.
For a run nobody watched, it's the only evidence you have ([Claude Code docs](https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run)).

And stay humble about what checks prove.
The C compiler post warns that for autonomous systems, it is easy to see tests pass and assume the job is done, when this is rarely the case.
Lesson 8 adds the layers that catch the rest.

## Try it

The coffee count from harness lesson 7 is a good test of checking, because the obvious command gives a wrong answer.
Open [lesson 4 of the harness course](#harness-4), where commands run without asking, and send:

1. *"Count exactly how many times the word coffee appears in rfc2324-coffee-pot.txt, in any case."*
2. *"Check your answer with a second, different method. Show me each command and its output."*

Did the methods agree?
Did both share the same mistake, such as counting the `coffee` inside `coffeepot`?

If you run Primer on your own computer, you also have an **oracle**, a known-good answer, like the trusted compiler the C compiler project compared against.
In a terminal, in the `~/harness-course-workspace` folder, `grep -iow coffee rfc2324-coffee-pot.txt | wc -l` prints 76, the right answer.
Inside the Docker sandbox the same command prints 77, because the container's smaller `grep` has a bug.
A check is a program too, and it can be wrong.

## Exercises

### 1. A test that proves nothing

An agent fixes a bug where discounts above 100% gave a negative price.
It adds a test with a 50% discount that checks the price is halved, and the test passes.
What's wrong?

<details>
<summary>Show answer</summary>

The test would have passed before the fix, so it proves nothing about the bug.
The right test reproduces the bug: a 150% discount must not give a negative price.
See it fail before the fix and pass after.

</details>

### 2. Firm up the check

Agents keep opening pull requests with type errors, though `CLAUDE.md` says "Always run the type check before you finish."
What would you change?

<details>
<summary>Show answer</summary>

Keep the command in the notes so the agent knows how to check.
Then make it firm twice: a **Stop hook** that runs the type check when the agent tries to finish, and a **required CI check** so a pull request with type errors can't merge.
The note works most of the time; the hook and CI make it every time.

</details>
