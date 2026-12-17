# What a software factory is

In the harness course you built one agent and sat next to it.
You typed a message, watched the x-ray and approved each command.
That works for one task at a time, with you watching.

A team gets many requests a week: bug reports in chat, ideas in the issue tracker, alerts in the night.
Sitting next to an agent for each of them does not scale.
So teams build a system around the agents instead.

A **software factory** is that system.
Requests go in.
Checked, reviewed code changes come out.
Agents do most of the steps, and people make the decisions that need judgment.

## From a partner to a factory

OpenAI's performance team, whose job is to find out why ChatGPT got slower and fix it, has described how their work moved there one step at a time ([OpenAI](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)):

| Step | Who does what |
| --- | --- |
| An agent as a partner | An engineer asks the agent "Why did this get slower?" and steers the investigation. |
| Reusable skills | The team writes its method down as a skill, tests it on past cases, and the agent goes from an alert to a diagnosis in one run. |
| The human proxy | An alert fires, an engineer pastes it into the agent, then pastes the answer into Slack. The engineer is only carrying messages. |
| The factory | A system tracks each task through its steps, hands every ready step to an agent, and brings in an engineer where a decision needs one. |

In just over three months, the first workflow of their **Performance Factory** tracked more than 1,700 investigations and found the root cause of over 600 slowdowns.
Their post sums up the pattern in a sentence that works well as a definition:

> The Regression Workflow is just one instance of the agent factory pattern that moves tasks through explicit states. Agents advance the task when more work is ready; separate reviewers challenge the conclusions; engineers step in when the next decision requires judgment.

> Numbers and product details in this course were read on **17 December 2026**, from OpenAI's and Anthropic's own posts and documentation.
> They describe the companies' own systems in their own words, and they change often.

## The line

A factory is a line of **stations**.
Each station does one kind of work, and a work item moves from one to the next.
This course builds one station per lesson:

```flow
Request -[intake]-> Work order -[dispatch]-> Workstation
Workstation -[a change]-> Checks -[passed]-> Review -[approved]-> Merge
Merge -[what went wrong]-> Evals -[a better factory]-> Workstation
```

| Station | What happens there | Lesson |
| --- | --- | --- |
| Intake | A request becomes a work order: an outcome, a definition of done and limits. | 1 |
| Workstation | One agent works on one task, alone, in a fresh locked workspace. | 2 |
| Knowledge | The notes and rules the agent reads so it works the way your team works. | 3 |
| Checks | Tests that tell the agent, and later you, whether the change is right. | 4 |
| Evals | Tests for the agents themselves: did a change make the factory better or worse? | 5 to 7 |
| Review | A person reads a short report with evidence and decides whether the change ships. | 8 |

Lesson 9 shows how OpenAI and Anthropic run each station.

The last row of the diagram matters most over time: every failure that reaches a person becomes a new check, note or eval task, so it is caught earlier next time.

## The line is a workflow, the stations are agents

Anthropic separates two kinds of AI system ([Anthropic](https://www.anthropic.com/research/building-effective-agents)):

- A **workflow** runs models and tools through code paths written in advance.
- An **agent** is a model that decides its own steps and tool calls as it goes.

A factory is both.
The order of the stations is ordinary code: a task waiting for review cannot jump to merged.
OpenAI's Performance Factory keeps this in configuration files that list the states a task can be in, the allowed moves between them, and which steps need an engineer.
Inside a station, such as "find the root cause", an agent decides what to read and run, because nobody can list those steps in advance.

In the harness course, ordinary code around a model made an agent.
Here, ordinary code around many agent runs makes a factory.

## Why build one

The scarce thing in software work is no longer typing code.
It is people's time and attention.

- An OpenAI team built and shipped an internal product with, in their words, "0 lines of manually-written code". With Codex, OpenAI's coding agent, writing the code, a team that started with three engineers and grew to seven opened and merged roughly 1,500 pull requests in five months. Their summary: "Humans steer. Agents execute." ([OpenAI](https://openai.com/index/harness-engineering/))
- Anthropic merged about 2,500 code changes a day in May 2026 and over 30,000 a day by September. They write that coding is no longer the bottleneck; the tools built for human-speed work are ([Anthropic](https://www.anthropic.com/research/redesigning-source-control)).

The same ideas help a team of two: write down what done means, let agents work unwatched, check their work automatically, and spend your attention only on decisions.
Agents do the typing; people still own the result.

## Ideas borrowed from real factories

- **Check at every station.** A defect found where it was made is cheap to fix; one found by a customer is not.
- **Make mistakes hard to make.** Japanese factories call this *poka-yoke*: shape the part so it only fits one way. Anthropic gives the same advice for agent tools ([Anthropic](https://www.anthropic.com/research/building-effective-agents)).
- **The slowest station sets the pace.** When OpenAI's agents wrote code faster, the bottleneck moved to people's time for checking the product ([OpenAI](https://openai.com/index/harness-engineering/)).

The course is reading and exercises.
Where a lesson has a real hands-on step, its **Try it** section uses the agent you built in the harness course.

## Exercises

### 1. Find the stations in a change you know

Think of the last bug your team fixed.
Write down every step it went through, from the first report to the fix reaching users, and who did each step.

<details>
<summary>Show answer</summary>

A typical list: someone reports it; someone decides it matters; a developer reproduces and fixes it; tests run; a teammate reviews it; someone merges and deploys it; someone checks the bug is gone.

Those are this course's stations.
Agents can take the first pass at most of them.
People keep the decisions: what matters, whether the change is right, and whether it ships.

</details>

### 2. Workflow or agent?

Which of these is better done by fixed code, and which by an agent?

1. When a CI check fails on the main branch, open a task in the "investigate" queue.
2. Find out why the checkout page got slower this morning.

<details>
<summary>Show answer</summary>

1. **A workflow.** The trigger and the action are known in advance, so plain code is cheaper and always does the same thing.
2. **An agent.** Nobody knows the steps in advance. It must look at metrics, recent changes and code, and decide what to check next.

Most of a factory is like the first; agents do the parts that are like the second.

</details>
