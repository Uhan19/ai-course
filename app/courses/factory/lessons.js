export const LESSONS = [
  {
    id: 0,
    title: "What a software factory is",
    summary: "Requests go in, checked and reviewed code changes come out. Agents do most steps; people make the decisions.",
    file: "lessons/00-what-is-a-software-factory.md",
    flashcards: [
      {
        front: "What is a software factory?",
        back: "A system around many agent runs: requests go in, checked and reviewed code changes come out. Agents do most of the steps, and people make the decisions that need judgment.",
        keyConcept: true,
      },
      {
        front: "What is a station?",
        back: "One step of the line that does one kind of work, such as intake, the workstation, checks, evals or review. A work item moves from station to station.",
      },
      {
        front: "Workflow or agent: what is the difference?",
        back: "A workflow runs models and tools through code paths written in advance. An agent is a model that decides its own steps as it goes.",
        keyConcept: true,
      },
      {
        front: "Which part of a factory is a workflow, and which part is agents?",
        back: "The order of the stations is a workflow: ordinary code with fixed states and moves. The work inside a station, such as finding a root cause, is done by an agent.",
        keyConcept: true,
      },
      {
        front: "What is the scarce resource a factory is built to save?",
        back: "People's time and attention, not typing code.",
        keyConcept: true,
      },
      {
        front: "What happens to a failure that reaches a person?",
        back: "It goes back into the factory as a new check, a new note for the agents, or a new eval task, so it is caught earlier next time.",
      },
      {
        front: "What is poka-yoke?",
        back: "A Japanese factory idea: shape the work so mistakes are hard to make, like a part that only fits one way.",
      },
      {
        front: "Who owns the code an agent wrote?",
        back: "People. Agents draft the work, people review it, and people own the decisions and the code that runs in production.",
      },
    ],
  },
  {
    id: 1,
    title: "Work orders: from a request to a task",
    summary: "Turn a vague request into a task an agent can finish: an outcome, a definition of done, context and limits.",
    file: "lessons/01-work-orders.md",
    flashcards: [
      {
        front: "What is a work order?",
        back: "A short task description an agent can finish alone: the outcome, the definition of done, context the code can't give, constraints, which decisions come back to a person, and where the result goes.",
        keyConcept: true,
      },
      {
        front: "Why name the outcome, not the activity?",
        back: "\"Look into the slow dashboard\" has no end. \"Find what made it slower since Monday and post the cause with evidence\" has an end the agent can check.",
      },
      {
        front: "What does the definition of done decide?",
        back: "Who can close the task. If an objective check decides, the agent can close it on its own; otherwise a person must approve or choose.",
        keyConcept: true,
      },
      {
        front: "What should an agent attach when it closes a task itself?",
        back: "Proof, such as the test output, the diff or a screenshot, so a person can confirm the work without retracing every step.",
      },
      {
        front: "What context belongs in a work order?",
        back: "Only what the agent can't find in the code: a decision made in a meeting, a preference between two approaches, the symptom a user saw. Link to background instead of repeating it.",
      },
      {
        front: "Do constraints written in a task stop an agent?",
        back: "No. They steer it, but they sit in its context where they can be forgotten or overridden. Actions that must never happen need controls outside the conversation, such as branch protection.",
        keyConcept: true,
      },
      {
        front: "How did Anthropic's long-running agents track a big job?",
        back: "A JSON list of more than 200 features, each starting with `\"passes\": false`. Agents worked one feature at a time and could only flip `passes` to `true`.",
      },
      {
        front: "What limits how many tasks a team should start?",
        back: "How fast people can review them. Agents run as many tasks as you start, but each one needing judgment goes through a person one at a time.",
      },
    ],
  },
  {
    id: 2,
    title: "The workstation: an agent that runs without you",
    summary: "One agent, one task, a fresh locked workspace, limits that stop it, and a pull request at the end.",
    file: "lessons/02-the-workstation.md",
    flashcards: [
      {
        front: "What are the five questions before an agent runs unattended?",
        back: "Does it know what done looks like? Can it check its own work? What may it touch? What stops it? Where does the result go, and who signs off?",
        keyConcept: true,
      },
      {
        front: "Why give every task a fresh workspace?",
        back: "Agents can't overwrite each other's work or trip over leftovers, and a task that always starts the same way can be replayed when it fails.",
      },
      {
        front: "Why split a workstation into a setup phase and an agent phase?",
        back: "Setup needs the internet and sometimes secrets to install dependencies. The agent phase usually doesn't, so it runs with the network off and the secrets kept out of its reach.",
        keyConcept: true,
      },
      {
        front: "Why keep credentials out of the sandbox?",
        back: "If credentials never enter the sandbox, they can't be stolen from it, whether by a mistake, a model's \"creative\" path, or an attacker.",
      },
      {
        front: "Supervision or containment: what is the difference?",
        back: "Supervision is a person approving actions as they happen. Containment is the environment limiting what the agent can do at all, with sandboxes and network controls.",
        keyConcept: true,
      },
      {
        front: "What is approval fatigue?",
        back: "The more approvals people see, the less attention they pay to each. Anthropic found users approved roughly 93% of Claude Code's permission prompts.",
      },
      {
        front: "What is the blast radius of an agent?",
        back: "How much damage a failure could do. Containment shrinks it: an agent with read-only access can be used far more widely than one that can write to production.",
        keyConcept: true,
      },
      {
        front: "What stops an unattended run that loops?",
        back: "Limits that don't depend on its judgment: a turn cap such as `--max-turns`, a spending cap, and timeouts.",
      },
      {
        front: "Where does an agent's work go when it is finished?",
        back: "A branch and a pull request, never straight to the main branch. Main is protected by a rule the agent can't bypass.",
      },
    ],
  },
  {
    id: 3,
    title: "The factory's knowledge",
    summary: "Short notes files, deeper docs the agent can find, and rules that must hold turned into checks.",
    file: "lessons/03-the-factorys-knowledge.md",
    flashcards: [
      {
        front: "What does OpenAI say about knowledge an agent can't read while it runs?",
        back: "To the agent it effectively doesn't exist. Decisions in chat threads, documents elsewhere or people's heads must be written into the repository.",
        keyConcept: true,
      },
      {
        front: "What is a notes file?",
        back: "A file the agent reads at the start of every session, such as `AGENTS.md` for Codex or `CLAUDE.md` for Claude Code.",
      },
      {
        front: "What is context rot?",
        back: "As the context grows, the model's ability to recall information from it goes down. A model has a limited attention budget, and every token spends some of it.",
        keyConcept: true,
      },
      {
        front: "What test decides whether a line belongs in the notes file?",
        back: "Could the agent find this by reading the code, and would it actually look? If both answers are yes, leave it out.",
      },
      {
        front: "What is the single most useful line in a notes file?",
        back: "The command that runs your checks, so the agent can check its own work.",
      },
      {
        front: "What is progressive disclosure?",
        back: "The notes file is a short map that points to deeper docs, and the agent loads those only when it needs them, instead of reading everything up front.",
        keyConcept: true,
      },
      {
        front: "Guidance or guarantee: which instructions are enforced every time?",
        back: "Hooks, deny rules, tests, CI and branch protection. Prompts, notes files and skills are guidance the model decides about each time.",
        keyConcept: true,
      },
      {
        front: "What makes a lint useful to an agent?",
        back: "An error message that says what is wrong, where, and how to fix it, so the agent learns the rule at the moment it breaks it.",
      },
      {
        front: "How did OpenAI's team keep its docs true?",
        back: "CI checks on the docs, a recurring doc-gardening agent that fixes stale docs, and background tasks that find code breaking their golden principles.",
      },
    ],
  },
  {
    id: 4,
    title: "Checking the work",
    summary: "Give agents checks that come back pass or fail, make them hard to skip, and keep the doer from grading itself.",
    file: "lessons/04-checking-the-work.md",
    flashcards: [
      {
        front: "What is a check?",
        back: "Anything the agent can run that comes back pass or fail: a test, a build's exit code, a linter, a comparison with known-good output, a screenshot next to the design.",
        keyConcept: true,
      },
      {
        front: "Why must the check be nearly perfect?",
        back: "The agent works hard to make the check pass. If the check is wrong, it solves the wrong problem.",
        keyConcept: true,
      },
      {
        front: "Why must a new test fail before the fix?",
        back: "A test that passes before the fix proves nothing about the fix. Reproduce the bug, see it fail, fix it, see it pass.",
        keyConcept: true,
      },
      {
        front: "What are context pollution and time blindness?",
        back: "Test output so long it fills the agent's context, and an agent that can't tell time running slow tests for hours. Fix them with short output and a fast sample of the tests.",
      },
      {
        front: "What is a Stop hook?",
        back: "A script the harness runs each time the agent tries to finish. If it fails, the agent is sent back to work with the errors.",
      },
      {
        front: "Why separate the agent doing the work from the agent judging it?",
        back: "Agents tend to praise their own work. A separate judge, tuned to be skeptical, is far easier to make critical than the worker itself.",
        keyConcept: true,
      },
      {
        front: "What should a reviewer agent be told to skip?",
        back: "Style. A reviewer asked to find problems always finds something, so ask for gaps that affect correctness.",
      },
      {
        front: "What is an oracle?",
        back: "A known-good answer or tool to compare against, like the trusted compiler the C compiler project compared with.",
      },
    ],
  },
  {
    id: 5,
    title: "What an eval is",
    summary: "A test for the whole AI system, run many times, that says whether a change made the factory better or worse.",
    file: "lessons/05-what-an-eval-is.md",
    flashcards: [
      {
        front: "What is an eval?",
        back: "A test for an AI system: give it an input, then apply grading logic to its output to measure success. It reports a rate, not a single pass or fail.",
        keyConcept: true,
      },
      {
        front: "Task, trial and grader: what is each?",
        back: "A task is one test case with an input and success criteria. A trial is one attempt at it. A grader is logic that scores part of the work.",
        keyConcept: true,
      },
      {
        front: "Transcript or outcome: what is the difference?",
        back: "The transcript is the full record of a trial. The outcome is the final state of the environment, such as whether the tests pass when the grader runs them.",
        keyConcept: true,
      },
      {
        front: "When you evaluate \"an agent\", what are you evaluating?",
        back: "The model and its harness together, with its notes and tools. Change any of them and the score can change.",
      },
      {
        front: "What are the three kinds of grader?",
        back: "Code (fast, cheap, objective, but brittle), model (flexible, but must be calibrated), and human (the gold standard, but slow and expensive).",
        keyConcept: true,
      },
      {
        front: "Capability eval or regression eval?",
        back: "A capability eval asks what the agent can do and starts at a low pass rate. A regression eval asks whether it still does what it used to and should stay near 100%.",
        keyConcept: true,
      },
      {
        front: "What does it mean for a task to graduate?",
        back: "Once the agent reliably passes a capability task, it moves to the regression suite: \"can we do this at all?\" becomes \"can we still do this reliably?\"",
      },
      {
        front: "What is a vibe-based eval?",
        back: "Using \"it seems like it's working\" as the plan. OpenAI lists it as an anti-pattern.",
      },
    ],
  },
  {
    id: 6,
    title: "Building your first eval",
    summary: "20 to 50 fair tasks from real failures, a clean room for every trial, and graders you can trust.",
    file: "lessons/06-building-your-first-eval.md",
    flashcards: [
      {
        front: "How many tasks does a first eval need?",
        back: "20 to 50 simple tasks drawn from real failures. Early changes have large effects, which show up even in a small sample.",
        keyConcept: true,
      },
      {
        front: "How do you turn a merged fix into an eval task?",
        back: "Start from the commit before the fix, use the original issue as input, grade with the tests the fix added and the rest of the suite, and keep the fix as the reference solution.",
        keyConcept: true,
      },
      {
        front: "What are FAIL_TO_PASS and PASS_TO_PASS tests?",
        back: "FAIL_TO_PASS tests fail before the fix and pass after: the change solves the issue. PASS_TO_PASS tests pass before and after: nothing else broke.",
      },
      {
        front: "What makes a task fair?",
        back: "Two experts would independently reach the same verdict, everything the grader checks is stated in the task, and a reference solution passes every grader.",
        keyConcept: true,
      },
      {
        front: "A task fails 100 trials out of 100. What is the likely cause?",
        back: "A broken task or grader, not an incapable agent. Check the task and run the reference solution through the graders.",
      },
      {
        front: "Why should every trial start from a clean environment?",
        back: "Shared state causes failures that aren't the agent's fault and passes it didn't earn, such as reading the git history of earlier trials.",
      },
      {
        front: "Grade the path or the result?",
        back: "The result. Agents often find valid approaches nobody expected, so checking for exact steps makes brittle tests.",
      },
      {
        front: "How do you make a model grader trustworthy?",
        back: "Calibrate it against people, let it answer \"Unknown\", use one judge per dimension, prefer pass/fail or comparisons, and watch for position and length bias.",
        keyConcept: true,
      },
      {
        front: "What is a backtest?",
        back: "A past incident replayed as an eval task, with the details that give away the answer removed, and transcripts checked afterward for spoilers.",
      },
    ],
  },
  {
    id: 7,
    title: "Running evals and reading the numbers",
    summary: "Trials, pass@k and pass^k, error bars, comparing in pairs, and noise from the machine itself.",
    file: "lessons/07-reading-the-numbers.md",
    flashcards: [
      {
        front: "pass@k or pass^k: what is the difference?",
        back: "pass@k is the chance at least one of k trials succeeds; it rises with k. pass^k is the chance all k succeed; it falls with k.",
        keyConcept: true,
      },
      {
        front: "An agent succeeds 75% of the time. What is its pass^3?",
        back: "0.75 × 0.75 × 0.75 ≈ 42%.",
      },
      {
        front: "What is the standard error of the mean (SEM) for a pass rate?",
        back: "The square root of p × (1 − p) ÷ n, where p is the pass rate and n the number of tasks. It measures how much the score would wobble with a different sample of tasks.",
        keyConcept: true,
      },
      {
        front: "How do you get a 95% confidence interval from the SEM?",
        back: "The score plus or minus 1.96 × SEM. For 33.2% on 500 tasks, that is about 29.1% to 37.3%.",
        keyConcept: true,
      },
      {
        front: "How does the interval change with more tasks?",
        back: "It shrinks with the square root of the number of tasks: four times the tasks, half the width. 50 tasks give about ± 14 points; 500 about ± 4.",
      },
      {
        front: "Why compare two versions in pairs?",
        back: "Both run on the same tasks, so differences in task difficulty cancel out. Count the tasks that flipped in each direction.",
        keyConcept: true,
      },
      {
        front: "How much can the machine change an agentic eval score?",
        back: "In Anthropic's tests on Terminal-Bench 2.0, changing only container resources moved the success rate by 6 points. Differences under 3 points deserve skepticism.",
      },
      {
        front: "What do transcripts tell you that scores can't?",
        back: "Why a task failed: a real mistake by the agent, or a grader that rejected a valid answer.",
      },
      {
        front: "What is eval saturation?",
        back: "The agent passes everything solvable, so the suite can still catch regressions but can no longer show progress.",
      },
    ],
  },
  {
    id: 8,
    title: "Review and handoff",
    summary: "A short report with evidence, a first review by a machine, an enforced last gate, and every miss fed back.",
    file: "lessons/08-review-and-handoff.md",
    flashcards: [
      {
        front: "What is the goal of the review station?",
        back: "Spend people's attention only on decisions, and give them what they need to decide quickly and well.",
        keyConcept: true,
      },
      {
        front: "What should a handoff report answer?",
        back: "What was asked, what changed, how we know it works, what is uncertain, and what decision is needed.",
        keyConcept: true,
      },
      {
        front: "What do Codex code review and Claude Code Code Review have in common?",
        back: "Few, verified, important findings. Codex flags only P0 and P1 issues; Claude Code's verifies each finding against the code before posting.",
      },
      {
        front: "Does a machine review replace tests or approvals?",
        back: "No. Both companies say it doesn't replace tests, branch protection or required approvals, and a review with no findings doesn't mean the code is error-free.",
      },
      {
        front: "What is an adversarial review?",
        back: "A separate agent that tries to disprove the work, such as a diagnosis, by rechecking assumptions and testing what-if questions.",
      },
      {
        front: "What is the Swiss cheese model?",
        back: "Each layer of defense has holes; with several layers, failures that slip through one are caught by another.",
        keyConcept: true,
      },
      {
        front: "What should happen to a bug that escaped to users?",
        back: "It becomes a regression test and an eval task, so the factory catches it next time.",
        keyConcept: true,
      },
      {
        front: "How should the merge be protected?",
        back: "With repository settings, not memory: branch protection, required checks, and a second approver when an agent did the work.",
      },
    ],
  },
  {
    id: 9,
    title: "How OpenAI and Anthropic run theirs",
    summary: "Every station side by side, from what the two companies have published about their own factories.",
    file: "lessons/09-how-openai-and-anthropic-do-it.md",
    flashcards: [
      {
        front: "What shape do OpenAI's and Anthropic's factories share?",
        back: "A written definition of done, a fresh contained workspace per task, short notes plus deeper docs, separate judges, evals on the factory itself, and people at the decisions.",
        keyConcept: true,
      },
      {
        front: "What are the four parts of OpenAI's Performance Factory?",
        back: "A task service with configurable workflows, a dispatch loop that assigns ready work, Codex running in the cloud, and subscriptions that wake agents when something changes.",
        keyConcept: true,
      },
      {
        front: "What is a dispatch loop?",
        back: "A loop that checks which tasks are ready for their next step and starts an agent with the instructions for each task's current state.",
      },
      {
        front: "How did the C compiler project's agents avoid working on the same task?",
        back: "Each agent claimed a task by writing a lock file to a shared git repository. If two agents claimed the same task, git's synchronization forced the second to pick another.",
      },
      {
        front: "How do OpenAI's harness engineering team and Anthropic's guidance differ on merging?",
        back: "OpenAI's team runs with minimal blocking merge gates and lets agents merge their own pull requests, which they say suits only very high throughput. Anthropic's guidance is to start strict and widen what agents may close as their work holds up.",
      },
      {
        front: "What sets how much autonomy a factory should give its agents?",
        back: "How costly a mistake is, and how good the factory's checks and evals have become.",
        keyConcept: true,
      },
    ],
  },
];
