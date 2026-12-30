# Big-O: what your code costs

Interviewers ask one question about almost every solution: "what is the time and space complexity?"
**Big-O** is the answer to that question.
It says how the work grows when the input grows, not how many seconds the code takes.

## The idea

Call the size of the input `n`.
Count roughly how many steps the code takes, then keep only the part that grows fastest.

| Cost | Name | Steps for n = 10,000 | Where you meet it |
| --- | --- | --- | --- |
| O(1) | constant | 1 | Reading `nums[i]`, looking up a `Map` |
| O(log n) | logarithmic | about 14 | Binary search |
| O(n) | linear | 10,000 | One pass over an array |
| O(n log n) | sort | about 133,000 | Sorting |
| O(n²) | quadratic | 100,000,000 | Comparing every pair |

The gap between the last two rows is why interviews care.
Sorting first and then making one pass is still hundreds of times less work than comparing every pair.

## The four shapes of cost

### 1. One loop after another: add

```ts
for (const n of nums) total += n;        // n steps
for (const n of nums) max = Math.max(max, n); // n steps
```

That is n + n = 2n steps, which is **O(n)**.
Constant factors like the 2 are dropped.

**Why it matters:** two clear loops cost the same Big-O as one clever loop, so don't squeeze them together just for Big-O.

**In real software:** validate a list of records, then save it.

> **The trick:** side by side, **add**. Then drop the constants and keep the biggest part.

### 2. A loop inside a loop: multiply

```ts
for (let i = 0; i < nums.length; i++) {
  for (let j = i + 1; j < nums.length; j++) {
    if (nums[i] === nums[j]) return true;
  }
}
```

The inner loop runs up to n times for each of the n outer steps, so this is **O(n²)**.

**Why it matters:** this is the brute force for most array questions.
Say it first, give its cost, then improve it.

**In real software:** calling `list.includes(id)` inside a loop. There is only one `for` on the screen, but `includes` is a loop too.

> **The trick:** nested, **multiply**. Look for loops hiding in `includes`, `indexOf`, `slice` and `filter`.

### 3. Halving: log n

```ts
while (low <= high) {
  const mid = Math.floor((low + high) / 2);
  if (sorted[mid] === target) return mid;
  if (sorted[mid] < target) low = mid + 1;
  else high = mid - 1;
}
```

Each step throws away half of what is left, so 10,000 items take about 14 steps: **O(log n)**.

**Why it matters:** it only works when something, usually sorted order, tells you which half to throw away.

**In real software:** a database index finds one row among millions in a few steps, for the same reason.

> **The trick:** cut in **half** each time, **log n**.

### 4. Remember what you saw: trade space for time

```ts
const seen = new Set<number>();
for (const num of nums) {
  if (seen.has(num)) return true;
  seen.add(num);
}
```

```steps
has-duplicate
```

The set answers "have I seen this?" in O(1), so the inner loop is gone.
Time drops from O(n²) to **O(n)**, and space goes from O(1) to **O(n)**.

**Why it matters:** this trade is the most common improvement in interviews.

**In real software:** remembering which event ids were already handled, so a repeated message isn't processed twice.

> **The trick:** "have I seen it?" means a **Set**. "Where did I see it?" means a **Map**.

## Space counts too

Space means the **extra** memory you use, not the input itself.

- A few variables, such as two pointers: O(1).
- A new array, set or string that can grow with the input: O(n).

In JavaScript, strings can't be changed in place, so `replace` and `toLowerCase` can each build a new string: O(n) space.

## Quick answers to your questions

- **Does sorting first make it O(n²)?** No. Sorting is O(n log n). Sort plus one pass is O(n log n) + O(n) = **O(n log n)**.
- **Is it still O(n) with the string clean-up?** Yes. `replace` is n, `toLowerCase` is n, the loop is n/2. Side by side, so add: 2.5n, which is **O(n)**.

## How to talk through it in an interview

1. Say the brute force and its cost: "Compare every pair, O(n²) time and O(1) space."
2. Name the repeated work: "I keep searching for the same values again."
3. Remove it: remember it (a set or map), use order (sort, then two pointers), or halve it (binary search).
4. Say the new time **and** space, before being asked.

## All the tricks on one page

| When you see | Think |
| --- | --- |
| Loops side by side | Add, keep the biggest |
| Loops nested, or `includes` in a loop | Multiply |
| Half thrown away each step | log n |
| "Seen before?" | Set, O(n) space |
| "Seen where?" | Map, O(n) space |
| Sort, then one pass | O(n log n) |

## Exercises

### 1. What does it cost?

```ts
function common(a: number[], b: number[]) {
  return a.filter((x) => b.includes(x));
}
```

<details>
<summary>Show answer</summary>

**O(n × m)** time, where n and m are the lengths of `a` and `b`.
`includes` is a loop hiding inside `filter`'s loop.
Put `b` in a `Set` first and it becomes O(n + m) time, for O(m) extra space.

</details>

### 2. Which part wins?

A function sorts the array, then runs two pointers over it, then loops over the result.

<details>
<summary>Show answer</summary>

O(n log n) + O(n) + O(n) = **O(n log n)**.
They run one after another, so add them and keep the biggest.

</details>

Now try both problems in the **Practice** pane.
Each one's last test is too big for O(n²), so the brute force gets stopped.
