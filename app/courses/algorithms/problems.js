// Practice problems, in the order the pane shows them. Statements are our own words; `link` goes to the original.
// `name` is the function the tests call, `output(result, args)` picks what to compare when it isn't the plain return value,
// and a test's `args` can be a function, for inputs too big to write out.
const leetcode = (number, slug) => ({ number, url: `https://leetcode.com/problems/${slug}/` });
const LARGE = 200_000;

const inOrder = (values) => (Array.isArray(values) ? [...values].sort((a, b) => a - b) : values);

export const PROBLEMS = [
  {
    id: "contains-duplicate",
    lesson: 0,
    name: "containsDuplicate",
    title: "Contains duplicate",
    difficulty: "Easy",
    link: leetcode(217, "contains-duplicate"),
    statement: "Return `true` if any number appears more than once in `nums`, and `false` if every number is different.\n\nThe last test has 200,000 numbers, so comparing every pair takes too long.",
    starter: `function containsDuplicate(nums: number[]): boolean {
  // Your code here
  return false;
}
`,
    hint: "**The trick:** \"have I seen this before?\" means a `Set`. You trade O(n) space for one pass.",
    solution: `function containsDuplicate(nums: number[]): boolean {
  const seen = new Set<number>();
  for (const num of nums) {
    if (seen.has(num)) return true;
    seen.add(num);
  }
  return false;
}
`,
    explanation: "Time O(n), space O(n). Checking a `Set` takes the same time however many values it holds, so the inner loop disappears.",
    tests: [
      { args: [[1, 2, 3, 1]], expected: true },
      { args: [[1, 2, 3, 4]], expected: false },
      { args: [[]], expected: false },
      { args: [[-1, 0, -1]], expected: true },
      { label: "containsDuplicate(200,000 different numbers)", args: () => [Array.from({ length: LARGE }, (_, i) => i)], expected: false },
    ],
  },
  {
    id: "two-sum-unsorted",
    lesson: 0,
    name: "twoSum",
    title: "Two Sum",
    difficulty: "Easy",
    link: leetcode(1, "two-sum"),
    statement: "`nums` is **not** sorted. Return the indexes of the two numbers that add up to `target`, in any order.\n\nThere is exactly one answer, and you can't use the same element twice.",
    starter: `function twoSum(nums: number[], target: number): number[] {
  // Your code here
  return [];
}
`,
    hint: "**The trick:** for each number, the partner you need is `target - num`. Keep a `Map` from each value you have passed to its index, and look the partner up **before** adding the current number.",
    solution: `function twoSum(nums: number[], target: number): number[] {
  const indexOf = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const partner = indexOf.get(target - nums[i]);
    if (partner !== undefined) return [partner, i];
    indexOf.set(nums[i], i);
  }
  return [];
}
`,
    explanation: "Time O(n), space O(n). Sorting first would cost O(n log n) and lose the original indexes, so a map is the better choice when the input is unsorted.",
    output: inOrder,
    tests: [
      { args: [[7, 15, 2, 11], 9], expected: [0, 2] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
      { args: [[-4, 10, 1, 4], 0], expected: [0, 3] },
      {
        label: "twoSum(200,000 numbers, with the pair at the end)",
        args: () => [[...Array.from({ length: LARGE - 1 }, (_, i) => i * 2), 1_000_001], 1_000_001 + (LARGE - 2) * 2],
        expected: [LARGE - 2, LARGE - 1],
      },
    ],
  },
  {
    id: "valid-palindrome",
    lesson: 1,
    name: "isPalindrome",
    title: "Valid palindrome",
    difficulty: "Easy",
    link: leetcode(125, "valid-palindrome"),
    statement: "Return `true` if `s` reads the same forwards and backwards once you ignore case and everything that isn't a letter or a digit.\n\nAn empty string counts as a palindrome.",
    starter: `function isPalindrome(s: string): boolean {
  // Your code here
  return false;
}
`,
    hint: "**The trick (opposite ends):**\n\n1. One pointer at each end, moving toward each other.\n2. Skip what doesn't count. Compare the rest in lower case, and the first mismatch means `false`.",
    solution: `function isPalindrome(s: string): boolean {
  const counts = (char: string) => /[a-z0-9]/i.test(char);
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    if (!counts(s[left])) left++;
    else if (!counts(s[right])) right--;
    else if (s[left].toLowerCase() !== s[right].toLowerCase()) return false;
    else {
      left++;
      right--;
    }
  }
  return true;
}
`,
    explanation: "Time O(n), space O(1). Cleaning the string first with `s.replace(/[^a-zA-Z0-9]/g, \"\").toLowerCase()` is also O(n) time and easier to read, but it builds new strings, so it uses O(n) space.",
    tests: [
      { args: ["A man, a plan, a canal: Panama"], expected: true },
      { args: ["race a car"], expected: false },
      { args: [""], expected: true },
      { args: [".,"], expected: true },
      { args: ["0P"], expected: false },
    ],
  },
  {
    id: "two-sum-sorted",
    lesson: 1,
    name: "twoSum",
    title: "Two Sum II",
    difficulty: "Medium",
    link: leetcode(167, "two-sum-ii-input-array-is-sorted"),
    statement: "`numbers` is sorted from small to large. Return the positions of the two numbers that add up to `target`.\n\nPositions count **from 1**, there is exactly one answer, and you may use only O(1) extra space.",
    starter: `function twoSum(numbers: number[], target: number): number[] {
  // Your code here
  return [];
}
`,
    hint: "**The trick (opposite ends):**\n\n1. The pointers move toward each other.\n2. Compare the sum to the target: sum `>` target, move `right` left. Sum `<` target, move `left` right.",
    solution: `function twoSum(numbers: number[], target: number): number[] {
  let left = 0;
  let right = numbers.length - 1;
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) return [left + 1, right + 1];
    if (sum > target) right--;
    else left++;
  }
  return [];
}
`,
    explanation: "Time O(n), space O(1). Each step rules out one number for good, so there are at most n steps.",
    output: inOrder,
    tests: [
      { args: [[1, 2, 4, 7, 11, 15], 9], expected: [2, 4] },
      { args: [[2, 7, 11, 15], 9], expected: [1, 2] },
      { args: [[-1, 0], -1], expected: [1, 2] },
      { args: [[1, 3, 3, 8], 6], expected: [2, 3] },
    ],
  },
  {
    id: "remove-duplicates",
    lesson: 1,
    name: "removeDuplicates",
    title: "Remove duplicates from a sorted array",
    difficulty: "Easy",
    link: leetcode(26, "remove-duplicates-from-sorted-array"),
    statement: "`nums` is sorted. Change it in place so its first `k` elements are the unique values in order, and return `k`.\n\nWhat comes after the first `k` elements doesn't matter. The tests compare `[k, the first k elements]`.",
    starter: `function removeDuplicates(nums: number[]): number {
  // Your code here
  return 0;
}
`,
    hint: "**The trick (reader and writer):**\n\n1. `fast` reads every element, `slow` sits on the last unique value.\n2. New value: move `slow` **first**, then write.\n3. Return a count, so `slow + 1`.",
    solution: `function removeDuplicates(nums: number[]): number {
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
`,
    explanation: "Time O(n), space O(1). It relies on the input being sorted, because that puts equal values next to each other.",
    output: (result, [nums]) => (Number.isInteger(result) ? [result, nums.slice(0, result)] : result),
    tests: [
      { args: [[1, 1, 2, 2, 3, 4, 4]], expected: [4, [1, 2, 3, 4]] },
      { args: [[1, 1, 1, 2, 3]], expected: [3, [1, 2, 3]] },
      { args: [[5]], expected: [1, [5]] },
      { args: [[]], expected: [0, []] },
      { args: [[2, 2, 2]], expected: [1, [2]] },
    ],
  },
  {
    id: "move-zeroes",
    lesson: 1,
    name: "moveZeroes",
    title: "Move zeroes",
    difficulty: "Easy",
    link: leetcode(283, "move-zeroes"),
    statement: "Move every `0` in `nums` to the end, in place, and keep the other numbers in their original order.\n\nReturn nothing. The tests look at `nums` after your function runs.",
    starter: `function moveZeroes(nums: number[]): void {
  // Your code here
}
`,
    hint: "**The trick (reader and writer, with a swap):**\n\n1. `slow` is the next free position, so it starts at 0.\n2. Non-zero value: **swap**, then move `slow`.\n3. Swap instead of overwrite, because the whole array matters here.",
    solution: `function moveZeroes(nums: number[]): void {
  let slow = 0;
  for (let fast = 0; fast < nums.length; fast++) {
    if (nums[fast] !== 0) {
      [nums[slow], nums[fast]] = [nums[fast], nums[slow]];
      slow++;
    }
  }
}
`,
    explanation: "Time O(n), space O(1). The input doesn't need to be sorted: what decides the move is whether the value is zero.",
    output: (_, [nums]) => nums,
    tests: [
      { args: [[0, 3, 0, 1, 12]], expected: [3, 1, 12, 0, 0] },
      { args: [[0, 0, 1]], expected: [1, 0, 0] },
      { args: [[1, 2]], expected: [1, 2] },
      { args: [[0]], expected: [0] },
    ],
  },
  {
    id: "find-missing",
    lesson: 1,
    name: "findMissing",
    title: "Missing from the ledger",
    difficulty: "Easy",
    statement: "A payment provider and your own ledger each give you a sorted list of payment ids, with no repeats.\n\nReturn the ids that are in `provider` but not in `ledger`, in order, without searching the whole ledger for each id.",
    starter: `function findMissing(provider: number[], ledger: number[]): number[] {
  // Your code here
  return [];
}
`,
    hint: "**The trick (one pointer per list):**\n\n1. Equal: move both. Otherwise move the pointer on the **smaller** value.\n2. When one list runs out, deal with what is left of the other.",
    solution: `function findMissing(provider: number[], ledger: number[]): number[] {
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
`,
    explanation: "Time O(n + m), and O(1) space besides the answer. Forgetting the last loop is the usual mistake: it loses every id after the ledger ends.",
    tests: [
      { args: [[101, 102, 104, 105, 108], [101, 102, 105, 108]], expected: [104] },
      { args: [[1, 2, 3], []], expected: [1, 2, 3] },
      { args: [[], [1, 2]], expected: [] },
      { args: [[5, 9], [1, 5, 7]], expected: [9] },
      { args: [[1, 2, 3], [2]], expected: [1, 3] },
    ],
  },
  {
    id: "has-cycle",
    lesson: 1,
    name: "hasCycle",
    title: "Linked list cycle",
    difficulty: "Easy",
    link: leetcode(141, "linked-list-cycle"),
    statement: "Follow `next` from `head`. Return `true` if you would go around forever, and `false` if you reach `null`.\n\nUse O(1) extra space, so no set of visited nodes.",
    starter: `type ListNode = { val: number; next: ListNode | null };

function hasCycle(head: ListNode | null): boolean {
  // Your code here
  return false;
}
`,
    hint: "**The trick (tortoise and hare):**\n\n1. `slow` takes one step, `fast` takes two.\n2. They meet: cycle. `fast` runs out: no cycle.\n3. The loop checks `fast && fast.next`, because `fast` jumps two.",
    solution: `type ListNode = { val: number; next: ListNode | null };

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
`,
    explanation: "Time O(n), space O(1). Inside a cycle, `fast` gets one node closer to `slow` each step, so it can't jump past it. Compare after moving, because both start on the same node.",
    tests: [
      { label: "hasCycle(1 → 2 → 3 → 4 → back to 2)", args: () => [linkedList([1, 2, 3, 4], 1)], expected: true },
      { label: "hasCycle(1 → 2 → 3)", args: () => [linkedList([1, 2, 3])], expected: false },
      { label: "hasCycle(1 → back to 1)", args: () => [linkedList([1], 0)], expected: true },
      { label: "hasCycle(1)", args: () => [linkedList([1])], expected: false },
      { label: "hasCycle(null)", args: () => [null], expected: false },
    ],
  },
  {
    id: "max-area",
    lesson: 1,
    name: "maxArea",
    title: "Container with most water",
    difficulty: "Medium",
    link: leetcode(11, "container-with-most-water"),
    statement: "Each number in `height` is a wall, one unit apart. Pick two walls to hold water between them.\n\nThe water is as high as the shorter wall and as wide as the distance between the two. Return the largest area. Other walls in between don't matter.",
    starter: `function maxArea(height: number[]): number {
  // Your code here
  return 0;
}
`,
    hint: "**The trick (opposite ends):**\n\n1. Start as wide as possible.\n2. Always move the **shorter** wall. Keeping it can only give a smaller area, since the width shrinks and it still sets the height.",
    solution: `function maxArea(height: number[]): number {
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  while (left < right) {
    best = Math.max(best, Math.min(height[left], height[right]) * (right - left));
    if (height[left] < height[right]) left++;
    else right--;
  }
  return best;
}
`,
    explanation: "Time O(n), space O(1). No sorting: sorting would change the distances between the walls.",
    tests: [
      { args: [[2, 7, 3, 8, 5]], expected: 15 },
      { args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expected: 49 },
      { args: [[1, 1]], expected: 1 },
      { args: [[4, 3, 2, 1, 4]], expected: 16 },
    ],
  },
  {
    id: "three-sum",
    lesson: 1,
    name: "threeSum",
    title: "3Sum",
    difficulty: "Medium",
    link: leetcode(15, "3sum"),
    statement: "Return every group of three numbers in `nums` that adds up to 0, using three different positions.\n\nDon't return the same three values twice. The order of the groups, and of the numbers in them, doesn't matter.",
    starter: `function threeSum(nums: number[]): number[][] {
  // Your code here
  return [];
}
`,
    hint: "**The trick (fix one, then opposite ends):**\n\n1. **Sort** first.\n2. Fix `nums[i]`, then run sorted Two Sum on the rest for `-nums[i]`.\n3. Skip equal neighbours, for `i` and again after each match.",
    solution: `function threeSum(nums: number[]): number[][] {
  nums.sort((a, b) => a - b);
  const groups: number[][] = [];
  for (let i = 0; i < nums.length - 2; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    let left = i + 1;
    let right = nums.length - 1;
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      if (sum > 0) right--;
      else if (sum < 0) left++;
      else {
        groups.push([nums[i], nums[left], nums[right]]);
        left++;
        right--;
        while (left < right && nums[left] === nums[left - 1]) left++;
      }
    }
  }
  return groups;
}
`,
    explanation: "Time O(n²): an O(n) scan for each fixed number. The O(n log n) sort is smaller, so it doesn't change the total. In JavaScript, `sort()` without a compare function sorts numbers as text, so always pass `(a, b) => a - b`.",
    output: (result) =>
      Array.isArray(result) && result.every(Array.isArray)
        ? result.map(inOrder).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
        : result,
    tests: [
      { args: [[-1, 0, 1, 2, -1, -4]], expected: [[-1, -1, 2], [-1, 0, 1]] },
      { args: [[0, 1, 1]], expected: [] },
      { args: [[0, 0, 0, 0]], expected: [[0, 0, 0]] },
      { args: [[-2, 0, 0, 2, 2]], expected: [[-2, 0, 2]] },
      { args: [[-10, 1, 9, 10, 0]], expected: [[-10, 0, 10], [-10, 1, 9]] },
    ],
  },
  {
    id: "trap",
    lesson: 1,
    name: "trap",
    title: "Trapping rain water",
    difficulty: "Hard",
    link: leetcode(42, "trapping-rain-water"),
    statement: "Each number in `height` is a column, one unit wide. Return how many units of rain stay on top of the columns.\n\nThe water above a column rises to the lower of two heights: the tallest column on its left and the tallest on its right.",
    starter: `function trap(height: number[]): number {
  // Your code here
  return 0;
}
`,
    hint: "**The trick (opposite ends, with a running max on each side):**\n\n1. Work on the side with the **lower** column. The other side has something at least as tall, so this side's max decides the water.\n2. Update that side's max, add `max - height`, then move that pointer.",
    solution: `function trap(height: number[]): number {
  let left = 0;
  let right = height.length - 1;
  let maxLeft = 0;
  let maxRight = 0;
  let water = 0;
  while (left < right) {
    if (height[left] < height[right]) {
      maxLeft = Math.max(maxLeft, height[left]);
      water += maxLeft - height[left];
      left++;
    } else {
      maxRight = Math.max(maxRight, height[right]);
      water += maxRight - height[right];
      right--;
    }
  }
  return water;
}
`,
    explanation: "Time O(n), space O(1). Storing the tallest column on each side of every position in two arrays also works and is easier to explain first, but it uses O(n) space.",
    tests: [
      { args: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], expected: 6 },
      { args: [[4, 2, 0, 3, 2, 5]], expected: 9 },
      { args: [[3, 0, 3]], expected: 3 },
      { args: [[1, 2, 3]], expected: 0 },
      { args: [[]], expected: 0 },
    ],
  },
];

function linkedList(values, backTo = null) {
  const nodes = values.map((val) => ({ val, next: null }));
  nodes.forEach((node, i) => (node.next = nodes[i + 1] ?? null));
  if (backTo !== null) nodes.at(-1).next = nodes[backTo];
  return nodes[0] ?? null;
}
