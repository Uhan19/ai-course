export function lessonRef(courses, courseId, lessonId) {
  const course = courses.find((candidate) => candidate.id === courseId);
  const index = course ? course.lessons.findIndex((lesson) => String(lesson.id) === lessonId) : -1;
  const lesson = course?.lessons[index];
  return {
    courseTitle: course?.title ?? courseId,
    lessonTitle: lesson ? `Lesson ${lesson.id}: ${lesson.title}` : `Lesson ${lessonId}`,
    href: lesson ? `#${course.id}-${lesson.id}` : null,
    order: lesson ? index : Number.MAX_SAFE_INTEGER,
  };
}

const lessonKey = (row) => `${row.course_id}/${row.lesson_id}`;

// Finished lessons grouped by course, in the order the courses and their lessons are listed; ones no course lists any more come last.
export function finishedByCourse(courses, completions, rounds) {
  const roundCounts = new Map();
  for (const round of rounds) roundCounts.set(lessonKey(round), (roundCounts.get(lessonKey(round)) ?? 0) + 1);
  const groups = new Map();
  for (const completion of completions) {
    const ref = lessonRef(courses, completion.course_id, completion.lesson_id);
    const entry = { ...ref, lessonId: completion.lesson_id, completedAt: completion.completed_at, score: completion.score, total: completion.total, rounds: roundCounts.get(lessonKey(completion)) ?? 0 };
    if (!groups.has(completion.course_id)) groups.set(completion.course_id, []);
    groups.get(completion.course_id).push(entry);
  }
  const courseOrder = (id) => {
    const index = courses.findIndex((course) => course.id === id);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => courseOrder(a) - courseOrder(b) || a.localeCompare(b))
    .map(([courseId, lessons]) => ({
      courseId,
      title: lessons[0].courseTitle,
      lessonCount: courses.find((course) => course.id === courseId)?.lessons.length ?? null,
      lessons: lessons.sort((a, b) => a.order - b.order || a.lessonId.localeCompare(b.lessonId, undefined, { numeric: true })),
    }));
}
