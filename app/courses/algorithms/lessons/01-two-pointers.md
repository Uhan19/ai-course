# Two pointers

Many array questions have an obvious answer: compare every pair, with a loop inside a loop.
That is O(n²).
**Two pointers** often gets the same answer in one pass, O(n), with O(1) extra space.

A pointer here is just an index, or a node in a linked list.
You keep two of them, and after each look you decide which one to move.

## The idea

The whole technique rests on one question:

> Does what I just compared tell me which pointer to move, **without missing an answer**?

If yes, every step rules something out for good, and one pass is enough.
If no, two pointers doesn't fit yet.
Sometimes sorting first turns the no into a yes.

## The variations at a glance

| Variation | How the pointers move | Pick it when | Example |
| --- | --- | --- | --- |
| **Opposite ends** | Toward each other | You want a pair, or compare both ends | Two Sum (sorted) |
| **Reader and writer** | Same direction, `slow` writes only sometimes | You change an array in place | Remove duplicates |
| **Tortoise and hare** | Same direction, one step and two steps | You have a linked list or a chain | Find a cycle |
| **One per list** | Each along its own list | You have two sorted lists | Find missing records |

## Variation 1: opposite ends

Find two numbers in a **sorted** array that add up to 9.

```steps
two-sum
```

```ts
function twoSum(nums: number[], target: number): number[] {
  let left = 0;
  let right = nums.length - 1;
  while (left < right) {
    const sum = nums[left] + nums[right];
    if (sum === target) return [left, right];
    if (sum > target) right--;
    else left++;
  }
  return [];
}
```

**Why this variation:** the array is sorted, so moving `left` can only raise the sum and moving `right` can only lower it.
When 1 + 15 is too big, 15 is too big with *every* number that is left, so you drop it for good.
Reader and writer wouldn't help: both pointers would start on small numbers, and nothing would tell you which one to move.

**In real software:** picking two items whose prices exactly use up a gift card, from a price-sorted list.

> **The trick**
>
> 1. The pointers move **toward each other** (opposite directions).
> 2. Compare the **sum to the target**: sum `>` target, move `right` left. Sum `<` target, move `left` right.
>
> *One line: too big, shrink from the right. Too small, grow from the left.*

### The same shape, a different reason to move

In **Container with most water**, you pick two walls that hold the most water.
Nothing is sorted, yet opposite ends still works, because there is another guarantee.

```steps
container
```

The width shrinks on every move.
If you keep the shorter wall, it still limits the height, so the area can only get smaller.
So the shorter wall is finished, and you move it.

> **The trick**
>
> 1. Start as **wide** as possible.
> 2. Move the **shorter** wall, because it is the one holding you back.

For a **palindrome**, the reason is simpler still: the two ends must match, so move both, and the first mismatch ends it.

## Variation 2: reader and writer

Remove the duplicates from a sorted array **in place**, and return how many unique values there are.

```steps
remove-duplicates
```

```ts
function removeDuplicates(nums: number[]): number {
  if (nums.length === 0) return 0;
  let slow = 0;
  for (let fast = 1; fast < nums.length; fast++) {
    if (nums[fast] !== nums[slow]) {
      slow++;
      nums[slow] = nums[fast];
    }
  }
  return slow + 1;
}
```

**Why this variation:** you build a shorter result inside the same array.
`fast` reads everything, and `slow` marks where the good part ends.
Opposite ends would bring values in from the back and break the order.

**In real software:** dropping invalid records from a huge array without making a second one.
Day to day you would write `.filter()`. This is for when memory matters.

> **The trick**
>
> 1. `fast` **reads** every element. `slow` **writes**, only when there is something to keep.
> 2. `slow` is on the **last kept** value, so **move first, then write**.
> 3. Return a **count**: `slow + 1`.

### The same shape, with a swap

**Move zeroes** pushes every 0 to the end and keeps the other numbers in order.

```steps
move-zeroes
```

```ts
function moveZeroes(nums: number[]): void {
  let slow = 0;
  for (let fast = 0; fast < nums.length; fast++) {
    if (nums[fast] !== 0) {
      [nums[slow], nums[fast]] = [nums[fast], nums[slow]];
      slow++;
    }
  }
}
```

The two look alike, and mixing them up is an easy interview mistake:

| | Remove duplicates | Move zeroes |
| --- | --- | --- |
| `slow` is | the **last kept** value | the **next free** position |
| So | move `slow`, then write | write, then move `slow` |
| Write by | overwriting | **swapping** |
| Because the rest of the array | doesn't matter | must hold the zeroes |
| Needs sorted input | yes | no |

> **The trick**
>
> 1. `slow` is the **next free** position, so **swap first, then move**.
> 2. **Leftovers matter? Swap. Leftovers don't matter? Overwrite.**

## Variation 3: tortoise and hare

Does a linked list loop back on itself?
Move one pointer a single step at a time and the other two steps.

```steps
cycle
```

```ts
type ListNode = { val: number; next: ListNode | null };

function hasCycle(head: ListNode | null): boolean {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow!.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}
```

**Why this variation:** a linked list has no indexes and no way back, so you can't start at the end.
Different speeds give you information instead.
Inside a loop, `fast` gets one node closer to `slow` every step, so it must catch it.
A `Set` of visited nodes also works, but uses O(n) space.

**Another use:** when `fast` reaches the end, `slow` is at the **middle**, because it went half as far.

**In real software:** checking a chain of settings where each one points to its parent, to be sure it doesn't point back to itself.

> **The trick**
>
> 1. `slow` takes **1** step, `fast` takes **2**.
> 2. They **meet**: cycle. `fast` **runs out**: no cycle, and `slow` is at the middle.
> 3. Check `fast && fast.next`, because `fast` jumps two.
>
> *One line: on a running track, the faster runner laps the slower one.*

## Variation 4: one pointer per list

A payment provider and your ledger each have a sorted list of payment ids.
Which payments is the ledger missing?

```steps
find-missing
```

```ts
function findMissing(provider: number[], ledger: number[]): number[] {
  const missing: number[] = [];
  let i = 0;
  let j = 0;
  while (i < provider.length && j < ledger.length) {
    if (provider[i] === ledger[j]) {
      i++;
      j++;
    } else if (provider[i] < ledger[j]) {
      missing.push(provider[i]);
      i++;
    } else {
      j++;
    }
  }
  while (i < provider.length) missing.push(provider[i++]);
  return missing;
}
```

**Why this variation:** both lists are sorted, so once you pass a value you never need to look back for it.
That makes it O(n + m), instead of searching the whole ledger for each payment.

**In real software:** merging log streams by time, joining two sorted tables in a database, and the merge step of merge sort.

> **The trick**
>
> 1. Equal: move **both**. Otherwise move the pointer on the **smaller** value.
> 2. Afterwards, deal with the **leftovers** of the list that is not finished.

## A close relative: the sliding window

When the question asks about a **contiguous** part of an array, such as the longest substring, both pointers move the same way and you care about everything *between* them.
That is a **sliding window**.
Rate limiters use it: the window holds the requests from the last 60 seconds, and `left` moves up as old ones expire.

## How to recognize it

| Clue in the question | Variation |
| --- | --- |
| "Sorted array", "find a pair" | Opposite ends |
| "Palindrome", "reverse", "both sides" | Opposite ends |
| "In place", "O(1) extra space", "return the new length" | Reader and writer |
| "Linked list", "cycle", "middle" | Tortoise and hare |
| "Two sorted lists", "merge", "compare" | One per list |
| "Contiguous", "substring", "subarray" | Sliding window |

## Quick answers to your questions

- **How can the output be an array if we return a number?** It isn't. The function changes the array in place and returns how many elements count. `[1, 1, 2]` becomes `[1, 2, 2]`, and returning 2 means "the first two".
- **With three 1s, doesn't the third 1 stay?** It can, and that is fine. `[1, 1, 1, 2]` becomes `[1, 2, 1, 2]` and returns 2, so the third 1 is leftover.
- **Why `slice(0, slow + 1)`?** `slow` is the last good index, and `slice` stops *before* its end index. It also makes a new array, so it costs O(n) space.
- **Does the array have to be sorted?** Only when the order decides which pointer moves. Two Sum: yes. Move zeroes, palindrome, container: no.
- **Does sorting first make it O(n²)?** No, sorting is O(n log n), so the total is O(n log n). For unsorted Two Sum, a `Map` is better still: O(n).
- **What does `[a, b] = [b, a]` do?** It swaps two values without a temporary variable.
- **How do I keep only letters and digits?** `s.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()`. The `^` means "not", and `g` means "all of them".
- **Is that still O(n)?** Yes: n + n + n/2 is O(n) time. It is O(n) space too, because it builds new strings. Skipping characters as you go makes it O(1).

## All the tricks on one page

| Problem | Start | Move | Don't forget |
| --- | --- | --- | --- |
| Two Sum (sorted) | Both ends | Sum too big: `right--`. Too small: `left++` | `left < right`, not `<=` |
| Palindrome | Both ends | Match: move both | Skip symbols, lower case |
| Container | Both ends | The shorter wall | Width is `right - left` |
| 3Sum | Fix `i`, then both ends of the rest | Like Two Sum | Sort first, skip repeats |
| Trapping rain | Both ends | The lower side | Keep a max for each side |
| Remove duplicates | `slow = 0`, `fast = 1` | New value: `slow++`, then write | Return `slow + 1` |
| Move zeroes | Both at 0 | Not zero: swap, then `slow++` | Swap, don't overwrite |
| Cycle | Both at the head | 1 step and 2 steps | `fast && fast.next` |
| Two sorted lists | Start of each | The smaller value | The leftovers |

## Exercises

### 1. Which variation?

1. Reverse an array of characters in place.
2. Merge two sorted arrays into one.
3. Remove every 7 from an array in place and return the new length.
4. Find the middle node of a linked list in one pass.

<details>
<summary>Show answer</summary>

1. **Opposite ends.** Swap the two ends, then move both in.
2. **One per list.** Take the smaller value, move that pointer, then add the leftovers.
3. **Reader and writer.** Keep what isn't 7. The leftovers don't matter, so overwrite.
4. **Tortoise and hare.** When `fast` reaches the end, `slow` is in the middle.

</details>

### 2. Two pointers or not?

"Find two numbers in an **unsorted** array that add up to the target, and return their original indexes."

<details>
<summary>Show answer</summary>

Use a **Map** instead.
Without order, the sum doesn't tell you which pointer to move.
Sorting would fix that, but it costs O(n log n) and moves the numbers away from their original indexes.
A map does it in O(n) time and O(n) space.

</details>

### 3. Say it out loud

Explain in two sentences why it is safe to move `right` when the sum is too big.

<details>
<summary>Show answer</summary>

"`left` is on the smallest number still in play, and even with that one the sum is too big.
So `right`'s number can't be part of any answer, and I can drop it."

This is the sentence interviewers are listening for: why the move can't miss an answer.

</details>

Now write them yourself in the **Practice** pane.
Before each one, say the variation and its trick first, then code.
