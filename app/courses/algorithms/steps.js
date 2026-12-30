// Each step-through runs its algorithm and records a frame per step, so the pictures can't drift from the code.
// A frame is { rows, note }; a row is { label, cells, pointers: { name: index }, good: [index], faded: [index] }.
const range = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

function hasDuplicate(nums) {
  const frames = [];
  const seen = [];
  const frame = (i, note, good = []) =>
    frames.push({
      rows: [
        { label: "nums", cells: [...nums], pointers: { i }, good, faded: range(0, i).filter((at) => !good.includes(at)) },
        { label: "seen", cells: [...seen], pointers: {}, good: [], faded: [] },
      ],
      note,
    });
  for (let i = 0; i < nums.length; i++) {
    if (seen.includes(nums[i])) {
      frame(i, `${nums[i]} is already in seen, so there is a duplicate. One pass was enough.`, [nums.indexOf(nums[i]), i]);
      return frames;
    }
    seen.push(nums[i]);
    frame(i, `${nums[i]} is new. Remember it in seen and move on.`);
  }
  return frames;
}

function twoSum(nums, target) {
  const frames = [];
  let left = 0;
  let right = nums.length - 1;
  while (left < right) {
    const sum = nums[left] + nums[right];
    const found = sum === target;
    const text = `${nums[left]} + ${nums[right]} = ${sum}`;
    frames.push({
      rows: [{ label: `target ${target}`, cells: [...nums], pointers: { left, right }, good: found ? [left, right] : [], faded: [...range(0, left), ...range(right + 1, nums.length)] }],
      note: found ? `${text}. Found it.` : sum > target ? `${text}, more than ${target}. Move right to the left for a smaller sum.` : `${text}, less than ${target}. Move left to the right for a bigger sum.`,
    });
    if (found) break;
    if (sum > target) right--;
    else left++;
  }
  return frames;
}

function container(heights) {
  const frames = [];
  let left = 0;
  let right = heights.length - 1;
  let best = 0;
  while (left < right) {
    const area = Math.min(heights[left], heights[right]) * (right - left);
    best = Math.max(best, area);
    const moveLeft = heights[left] < heights[right];
    frames.push({
      rows: [{ label: `best so far ${best}`, cells: [...heights], pointers: { left, right }, good: [], faded: [...range(0, left), ...range(right + 1, heights.length)] }],
      note: `The shorter wall is ${Math.min(heights[left], heights[right])} and the width is ${right - left}, so the area is ${area}. ${right - left === 1 ? `The pointers meet next, so the answer is ${best}.` : `Move ${moveLeft ? "left" : "right"}, the shorter wall.`}`,
    });
    if (moveLeft) left++;
    else right--;
  }
  return frames;
}

function removeDuplicates(input) {
  const nums = [...input];
  const frames = [];
  let slow = 0;
  const frame = (fast, note) => frames.push({ rows: [{ label: "nums", cells: [...nums], pointers: { slow, fast }, good: range(0, slow + 1), faded: [] }], note });
  frame(0, "The first value is always unique, so slow starts on it. fast reads the rest.");
  for (let fast = 1; fast < nums.length; fast++) {
    if (nums[fast] === nums[slow]) {
      frame(fast, `${nums[fast]} equals the last unique value. Only fast moves.`);
    } else {
      slow++;
      nums[slow] = nums[fast];
      frame(fast, `${nums[fast]} is new. Move slow first, then write ${nums[fast]} at index ${slow}.`);
    }
  }
  frame(nums.length - 1, `Done. slow is on the last unique value, so return slow + 1 = ${slow + 1}. Everything after it is leftover.`);
  return frames;
}

function moveZeroes(input) {
  const nums = [...input];
  const frames = [{ rows: [{ label: "nums", cells: [...nums], pointers: { slow: 0, fast: 0 }, good: [], faded: [] }], note: "slow marks the next free position for a non-zero value. fast reads." }];
  let slow = 0;
  for (let fast = 0; fast < nums.length; fast++) {
    let note = "0 stays where it is. Only fast moves.";
    if (nums[fast] !== 0) {
      note = `${nums[fast]} is not zero. Swap it into index ${slow}, then move slow.`;
      [nums[slow], nums[fast]] = [nums[fast], nums[slow]];
      slow++;
    }
    frames.push({ rows: [{ label: "nums", cells: [...nums], pointers: { slow, fast }, good: range(0, slow), faded: [] }], note });
  }
  return frames;
}

function cycle(names, next) {
  const back = names[next[next.length - 1]];
  const label = `${names.at(-1)} points back to ${back}`;
  const frames = [{ rows: [{ label, cells: [...names], pointers: { slow: 0, fast: 0 }, good: [], faded: [] }], note: "Both start at the first node." }];
  let slow = 0;
  let fast = 0;
  do {
    slow = next[slow];
    fast = next[next[fast]];
    const met = slow === fast;
    frames.push({
      rows: [{ label, cells: [...names], pointers: { slow, fast }, good: met ? [slow] : [], faded: [] }],
      note: met ? `One step for slow, two for fast, and they meet at ${names[slow]}. There is a cycle.` : `slow takes one step to ${names[slow]}, fast takes two to ${names[fast]}.`,
    });
  } while (slow !== fast);
  return frames;
}

function findMissing(provider, ledger) {
  const frames = [];
  const missing = [];
  let i = 0;
  let j = 0;
  const frame = (note) =>
    frames.push({
      rows: [
        { label: "provider", cells: [...provider], pointers: { i }, good: missing.map((id) => provider.indexOf(id)), faded: range(0, i).filter((at) => !missing.includes(provider[at])) },
        { label: "ledger", cells: [...ledger], pointers: { j }, good: [], faded: range(0, j) },
      ],
      note,
    });
  while (i < provider.length && j < ledger.length) {
    if (provider[i] === ledger[j]) {
      frame(`${provider[i]} is in both. Move both pointers.`);
      i++;
      j++;
    } else if (provider[i] < ledger[j]) {
      missing.push(provider[i]);
      frame(`${provider[i]} is smaller than ${ledger[j]}, so the ledger can't have it later. It is missing. Move i.`);
      i++;
    } else {
      frame(`${ledger[j]} is only in the ledger. Move j.`);
      j++;
    }
  }
  while (i < provider.length) {
    missing.push(provider[i]);
    frame(`The ledger has run out, so ${provider[i]} is missing too.`);
    i++;
  }
  return frames;
}

export const STEPS = {
  "has-duplicate": { title: "One pass with a set", frames: hasDuplicate([3, 8, 5, 8, 1]) },
  "two-sum": { title: "Two Sum on a sorted array", frames: twoSum([1, 2, 4, 7, 11, 15], 9) },
  container: { title: "The biggest container", frames: container([2, 7, 3, 8, 5]) },
  "remove-duplicates": { title: "Remove duplicates, with three 1s", frames: removeDuplicates([1, 1, 1, 2, 3]) },
  "move-zeroes": { title: "Move zeroes to the end", frames: moveZeroes([0, 3, 0, 1, 12]) },
  cycle: { title: "Find a cycle", frames: cycle(["A", "B", "C", "D", "E"], [1, 2, 3, 4, 2]) },
  "find-missing": { title: "Find what the ledger is missing", frames: findMissing([101, 102, 104, 105, 108], [101, 102, 105, 108]) },
};
