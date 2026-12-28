export function shuffleAssessment(items, seed) {
  const result = [...items];
  let state = seed;
  for (let i = result.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function makeAssessmentExam(bank, number) {
  const index = number - 1;
  const mc = bank.multiple.slice(index * 5, index * 5 + 5).map((q, i) => {
    const options = shuffleAssessment(
      q.options.map((text, original) => ({ text, original })),
      number * 101 + i * 17,
    );
    return {
      ...q,
      options: options.map((x) => x.text),
      answer: options.findIndex((x) => x.original === q.answer),
    };
  });
  const tf = bank.truefalse[index];
  const short = bank.short.slice(index * 2, index * 2 + 2);
  return shuffleAssessment([...mc, tf, ...short], number * 997);
}

export function gradeAssessmentExam(questions, answers) {
  let points = 0;
  const details = questions.map((q) => {
    const value = answers[q.id];
    let earned = 0;
    const max = q.type === "multiple" ? 0.8 : 2;
    if (q.type === "multiple") earned = value === q.answer ? 0.8 : 0;
    else if (q.type === "short")
      earned = String(value ?? "").trim() === q.answer ? 2 : 0;
    else
      earned = q.statements.reduce(
        (sum, statement, i) =>
          sum + (value?.[i] === statement.answer ? 0.5 : 0),
        0,
      );
    points += earned;
    return { id: q.id, earned, max };
  });
  return { score: Math.round(points * 10) / 10, details };
}

export function completeAssessmentAnswers(questions, answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return false;
  return questions.every((q) => {
    const value = answers[q.id];
    if (q.type === "multiple") return Number.isInteger(value) && value >= 0 && value < q.options.length;
    if (q.type === "truefalse") return q.statements.every((_, i) => typeof value?.[i] === "boolean");
    return typeof value === "string" && /^\d{1,8}$/.test(value.trim());
  });
}
