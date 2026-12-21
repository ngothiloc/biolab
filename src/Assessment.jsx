import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, SquareCheckBig } from "lucide-react";
import digestion from "./data/assessmentBank.json";
import balance from "./data/balanceBank.json";
import respiration from "./data/respirationBank.json";
import circulation from "./data/circulationBank.json";
import immunity from "./data/immunityBank.json";

const topics = {
  digestion: {
    title: "Dinh dưỡng và tiêu hoá ở động vật",
    lesson: "BÀI 8",
    bank: digestion,
  },
  respiration: {
    title: "Hô hấp ở động vật",
    lesson: "BÀI 9",
    bank: respiration,
  },
  circulation: {
    title: "Tuần hoàn ở động vật",
    lesson: "BÀI 10",
    bank: circulation,
  },
  immunity: {
    title: "Miễn dịch ở người và động vật",
    lesson: "BÀI 12",
    bank: immunity,
  },
  balance: {
    title: "Bài tiết và cân bằng nội môi",
    lesson: "BÀI 13",
    bank: balance,
  },
};
const letters = ["A", "B", "C", "D"];
function shuffle(items, seed) {
  const result = [...items];
  let state = seed;
  for (let i = result.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function makeExam(topic, number) {
  const bank = topics[topic].bank,
    index = number - 1;
  const mc = bank.multiple.slice(index * 5, index * 5 + 5).map((q, i) => {
    const options = shuffle(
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
  return shuffle([...mc, tf, ...short], number * 997);
}
export function gradeExam(questions, answers) {
  let points = 0;
  const details = questions.map((q) => {
    const value = answers[q.id];
    let earned = 0,
      max = q.type === "multiple" ? 0.8 : q.type === "short" ? 2 : 2;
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
function storedScores() {
  try {
    return JSON.parse(localStorage.getItem("bio11-assessment-scores") || "{}");
  } catch {
    return {};
  }
}
function Heading({ title, description }) {
  return (
    <div className="screen-heading">
      <span className="screen-icon">
        <SquareCheckBig />
      </span>
      <div>
        <span className="section-kicker">KIỂM TRA – ĐÁNH GIÁ</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}
export function AssessmentScreen({ topic }) {
  const scores = storedScores();
  if (!topic)
    return (
      <div className="screen assessment-page">
        <Heading
          title="Chọn chủ đề kiểm tra"
          description="Mỗi chủ đề có 4 đề luyện tập và chấm điểm sau khi nộp."
        />
        <div className="assessment-grid">
          {Object.entries(topics).map(([key, item]) => (
            <article className="assessment-card" key={key}>
              <span className="section-kicker">{item.lesson}</span>
              <h2>{item.title}</h2>
              <p>4 đề · 3 dạng câu hỏi · Thang điểm 10</p>
              <a href={`#assessment-${key}`} className="primary-button">
                Xem các đề <ArrowRight />
              </a>
            </article>
          ))}
        </div>
      </div>
    );
  const item = topics[topic];
  return (
    <div className="screen assessment-page">
      <a href="#assessment" className="back-link">
        <ArrowLeft /> Tất cả chủ đề
      </a>
      <Heading
        title={item.title}
        description="4 đề luyện tập từ câu hỏi trong tài liệu Word. Mỗi đề có trắc nghiệm, đúng/sai và trả lời ngắn."
      />
      <div className="assessment-grid">
        {[1, 2, 3, 4].map((n) => {
          const score =
            scores[`${topic}-${n}`] ??
            (topic === "digestion" ? scores[n] : undefined);
          return (
            <article className="assessment-card" key={n}>
              <span className="section-kicker">
                ĐỀ {String(n).padStart(2, "0")}
              </span>
              <h2>Đề luyện tập {n}</h2>
              <p>8 câu · Thang điểm 10</p>
              <ul>
                <li>5 câu trắc nghiệm</li>
                <li>1 câu đúng/sai gồm 4 ý</li>
                <li>2 câu trả lời ngắn</li>
              </ul>
              {score != null && (
                <p className="previous-score">
                  Điểm gần nhất: <strong>{score}/10</strong>
                </p>
              )}
              <a href={`#assessment-${topic}-${n}`} className="primary-button">
                {score != null ? "Làm lại đề" : "Bắt đầu làm bài"}{" "}
                <ArrowRight />
              </a>
            </article>
          );
        })}
      </div>
    </div>
  );
}
export function AssessmentTest({ topic, number }) {
  const item = topics[topic],
    questions = useMemo(() => makeExam(topic, number), [topic, number]);
  const [answers, setAnswers] = useState({}),
    [result, setResult] = useState(null),
    [message, setMessage] = useState("");
  const setAnswer = (id, value) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setMessage("");
  };
  const filled = questions.reduce(
    (sum, q) =>
      sum +
      (q.type === "truefalse"
        ? q.statements.filter((_, i) => answers[q.id]?.[i] !== undefined).length
        : answers[q.id] !== undefined && String(answers[q.id]).trim() !== ""
          ? 1
          : 0),
    0,
  );
  const total = questions.reduce(
    (sum, q) => sum + (q.type === "truefalse" ? 4 : 1),
    0,
  );
  function submit() {
    if (filled < total) {
      setMessage(`Bạn còn ${total - filled} ý chưa trả lời.`);
      return;
    }
    const graded = gradeExam(questions, answers);
    setResult(graded);
    try {
      const scores = storedScores();
      scores[`${topic}-${number}`] = graded.score;
      localStorage.setItem("bio11-assessment-scores", JSON.stringify(scores));
    } catch {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function retry() {
    setAnswers({});
    setResult(null);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const details = Object.fromEntries(
    result?.details.map((d) => [d.id, d]) || [],
  );
  return (
    <div className="screen assessment-page">
      <a href={`#assessment-${topic}`} className="back-link">
        <ArrowLeft /> Các đề của chủ đề
      </a>
      <div className="screen-heading">
        <span className="screen-icon">
          <SquareCheckBig />
        </span>
        <div>
          <span className="section-kicker">
            {item.lesson} · ĐỀ {String(number).padStart(2, "0")}
          </span>
          <h1>{item.title}</h1>
          <p>Chọn hoặc nhập đáp án cho tất cả câu hỏi trước khi nộp bài.</p>
        </div>
      </div>
      <div className="exam-summary">
        <strong>
          {result
            ? `Kết quả: ${result.score}/10`
            : `Đã trả lời ${filled}/${total} ý`}
        </strong>
        <span>
          Trắc nghiệm: 0,8 điểm/câu · Đúng/sai: 0,5 điểm/ý · Trả lời ngắn: 2
          điểm/câu
        </span>
      </div>
      {questions.map((q, index) => (
        <section className="exam-question" key={q.id}>
          <div className="exam-question-heading">
            <span>
              Câu {index + 1} ·{" "}
              {q.type === "multiple"
                ? "Trắc nghiệm"
                : q.type === "truefalse"
                  ? "Đúng / Sai"
                  : "Trả lời ngắn"}
            </span>
            {result && (
              <strong>
                {details[q.id].earned}/{details[q.id].max} điểm
              </strong>
            )}
          </div>
          <h2>{q.question}</h2>
          {q.images?.length > 0 && (
            <div className="exam-images">
              {q.images.map((src, i) => (
                <img
                  key={src}
                  src={`${import.meta.env.BASE_URL}${src.replace(/^\//, "")}`}
                  alt={`Hình minh hoạ câu ${index + 1}${q.images.length > 1 ? ` - phần ${i + 1}` : ""}`}
                  loading="lazy"
                />
              ))}
            </div>
          )}
          {q.type === "multiple" && (
            <div className="exam-options">
              {q.options.map((option, i) => (
                <label
                  key={i}
                  className={result && i === q.answer ? "is-correct" : ""}
                >
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === i}
                    disabled={!!result}
                    onChange={() => setAnswer(q.id, i)}
                  />
                  <span>
                    {letters[i]}. {option}
                  </span>
                </label>
              ))}
            </div>
          )}
          {q.type === "truefalse" && (
            <div className="exam-statements">
              {q.statements.map((statement, i) => (
                <div key={i}>
                  <p>
                    <strong>{letters[i]}.</strong> {statement.text}
                  </p>
                  <div>
                    <label>
                      <input
                        type="radio"
                        name={`${q.id}-${i}`}
                        checked={answers[q.id]?.[i] === true}
                        disabled={!!result}
                        onChange={() =>
                          setAnswer(q.id, { ...answers[q.id], [i]: true })
                        }
                      />{" "}
                      Đúng
                    </label>
                    <label>
                      <input
                        type="radio"
                        name={`${q.id}-${i}`}
                        checked={answers[q.id]?.[i] === false}
                        disabled={!!result}
                        onChange={() =>
                          setAnswer(q.id, { ...answers[q.id], [i]: false })
                        }
                      />{" "}
                      Sai
                    </label>
                    {result && (
                      <strong className="answer-key">
                        Đáp án: {statement.answer ? "Đúng" : "Sai"}
                      </strong>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {q.type === "short" && (
            <div className="short-answer">
              <label htmlFor={q.id}>Nhập một số</label>
              <input
                id={q.id}
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={answers[q.id] ?? ""}
                disabled={!!result}
                onChange={(e) => setAnswer(q.id, e.target.value)}
              />
            </div>
          )}
          {result && q.type !== "truefalse" && (
            <p className="answer-key">
              Đáp án:{" "}
              {q.type === "multiple"
                ? `${letters[q.answer]}. ${q.options[q.answer]}`
                : q.answer}
            </p>
          )}
        </section>
      ))}
      <div className="exam-actions">
        {message && <p role="alert">{message}</p>}
        {result ? (
          <>
            <button className="primary-button" onClick={retry}>
              <RotateCcw /> Làm lại
            </button>
            <a href={`#assessment-${topic}`} className="outline-button">
              Chọn đề khác
            </a>
          </>
        ) : (
          <button className="primary-button" onClick={submit}>
            Nộp bài và chấm điểm <ArrowRight />
          </button>
        )}
      </div>
    </div>
  );
}
