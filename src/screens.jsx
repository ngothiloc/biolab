import React, { useEffect, useRef, useState } from "react";
import DOMPurify from "dompurify";
import videoNameMigration from "./data/videoNameMigration.json";
import videoQuestions from "./data/videoQuestions.json";
import { readVideoProgress, VIDEO_PROGRESS_KEY } from "./videoProgress.js";
import {
  BookOpen,
  CirclePlay,
  FlaskConical,
  SquareCheckBig,
  ArrowRight,
} from "lucide-react";

export const chapterData = [
  ["Chương 1", "Trao đổi chất và chuyển hoá năng lượng ở sinh vật", "Bài 1–13"],
  ["Chương 2", "Cảm ứng ở sinh vật", "Bài 14–18"],
  ["Chương 3", "Sinh trưởng và phát triển ở sinh vật", "Bài 19–23"],
  ["Chương 4", "Sinh sản ở sinh vật", "Bài 24–27"],
  [
    "Chương 5",
    "Mối quan hệ giữa các quá trình sinh lí trong cơ thể sinh vật và một số ngành nghề liên quan đến sinh học cơ thể",
    "Bài 28–29",
  ],
];
const lessonFiles = import.meta.glob("../data/giao_an_ct/**/*.docx", {
  query: "?url",
  import: "default",
  eager: true,
});
const lessonDocuments = Object.entries(lessonFiles)
  .map(([path, url]) => {
    const fileName = path.split("/").at(-1);
    const number = Number(
      fileName.match(/\bBÀI\s*(\d+)/i)?.[1] ||
        fileName.match(/\bBAI\s*(\d+)/i)?.[1],
    );
    return { fileName, number, url };
  })
  .filter(({ fileName }) => !fileName.startsWith("~$"))
  .sort(
    (a, b) =>
      (a.number || Infinity) - (b.number || Infinity) ||
      a.fileName.localeCompare(b.fileName, "vi"),
  );
// Four page-border corner drawings are embedded as ordinary images in the first lessons.
// Keep them together as a scaled frame instead of laying them out as full-size paragraphs.
const pageBorderImagePrefixes = [
  "iVBORw0KGgoAAAANSUhEUgAAAcIAAAIgCAIAAACZHv4G",
  "iVBORw0KGgoAAAANSUhEUgAAAcEAAAIgCAIAAAByKUUF",
  "iVBORw0KGgoAAAANSUhEUgAAAcIAAAIhCAIAAABSQi2j",
  "iVBORw0KGgoAAAANSUhEUgAAAcEAAAIhCAIAAAC5dZag",
];
function cleanLessonHtml(html) {
  const container = document.createElement("div");
  container.innerHTML = DOMPurify.sanitize(html);
  const borderImages = [];
  container.querySelectorAll("img").forEach((image) => {
    const borderIndex = pageBorderImagePrefixes.findIndex((prefix) =>
      image.getAttribute("src")?.includes(prefix),
    );
    if (borderIndex >= 0) {
      const parent = image.parentElement;
      borderImages[borderIndex] = image;
      image.remove();
      if (
        parent?.tagName === "P" &&
        !parent.textContent.trim() &&
        !parent.querySelector("img")
      )
        parent.remove();
    }
  });
  if (borderImages.length) {
    const frame = document.createElement("div");
    frame.className = "reader-page-border";
    borderImages.forEach((image, index) => {
      if (image) {
        image.className = `reader-corner reader-corner-${index + 1}`;
        frame.append(image);
      }
    });
    container.prepend(frame);
    container.classList.add("reader-with-border");
  }
  return container.innerHTML;
}
const documentsForChapter = (index) =>
  lessonDocuments.filter(({ number }) =>
    index === 4
      ? number >= 28
      : index === 0
        ? number >= 1 && number <= 13
        : index === 1
          ? number >= 14 && number <= 18
          : index === 2
            ? number >= 19 && number <= 23
            : number >= 24 && number <= 27,
  );
function DocumentList({ documents }) {
  return (
    <div className="lesson-list">
      {documents.map(({ fileName, number, url }) => (
        <a
          className="lesson-document"
          key={url}
          href={`#lesson-${lessonDocuments.findIndex((document) => document.url === url)}`}
        >
          <span>{number ? `Bài ${number}` : "Ôn tập"}</span>
          <strong>{fileName.replace(/\.docx$/i, "")}</strong>
          <span className="document-action">
            Đọc bài <ArrowRight size={16} />
          </span>
        </a>
      ))}
    </div>
  );
}
export function LessonReader({ index }) {
  const document = lessonDocuments[index];
  const [content, setContent] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!document) return;
    let cancelled = false;
    const controller = new AbortController();
    setContent(null);
    setError("");
    (async () => {
      try {
        const response = await fetch(document.url, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Không tải được tài liệu Word.");
        const arrayBuffer = await response.arrayBuffer();
        const mammoth = await import("mammoth/mammoth.browser");
        const result = await mammoth.convertToHtml({ arrayBuffer });
        if (!cancelled) setContent(cleanLessonHtml(result.value));
      } catch (err) {
        if (!cancelled && err.name !== "AbortError")
          setError(
            "Không thể mở tài liệu này trên web. Bạn có thể tải file Word để đọc.",
          );
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [document]);
  if (!document)
    return (
      <div className="screen">
        <a className="back-link" href="#curriculum">
          ← Chương trình học
        </a>
        <Notice>Không tìm thấy tài liệu.</Notice>
      </div>
    );
  return (
    <div className="screen reader-page">
      <a className="back-link" href="#curriculum">
        ← Chương trình học
      </a>
      <div className="reader-heading">
        <div>
          <span className="section-kicker">
            {document.number ? `BÀI ${document.number}` : "ÔN TẬP"} · GIÁO ÁN
            WORD
          </span>
          <h1>{document.fileName.replace(/\.docx$/i, "")}</h1>
        </div>
        <a
          className="outline-button"
          href={document.url}
          download={document.fileName}
        >
          Tải file Word
        </a>
      </div>
      {error ? (
        <Notice>{error}</Notice>
      ) : content === null ? (
        <div className="content-notice" role="status">
          Đang tải nội dung bài học…
        </div>
      ) : (
        <article
          className="reader-content"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      )}
    </div>
  );
}
function Heading({ eyebrow, title, description, icon: Icon }) {
  return (
    <div className="screen-heading">
      <span className="screen-icon">
        <Icon />
      </span>
      <div>
        <span className="section-kicker">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}
function Notice({ children }) {
  return <div className="content-notice">{children}</div>;
}
export function CurriculumScreen() {
  const [open, setOpen] = useState(0);
  return (
    <div className="screen">
      <Heading
        icon={BookOpen}
        eyebrow="CHƯƠNG TRÌNH HỌC"
        title="Sinh học 11"
        description="Chọn chương để tải giáo án Word theo thứ tự bài học."
      />
      <div className="chapter-list">
        {chapterData.map(([chapter, title, range], i) => (
          <section className="chapter-row" key={chapter}>
            <button
              className="chapter-toggle"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? -1 : i)}
            >
              <span className="chapter-index">0{i + 1}</span>
              <span>
                <strong>
                  {chapter}: {title}
                </strong>
                <small>{range}</small>
              </span>
              <span aria-hidden="true">{open === i ? "−" : "+"}</span>
            </button>
            {open === i && (
              <div className="chapter-detail">
                <DocumentList documents={documentsForChapter(i)} />
              </div>
            )}
          </section>
        ))}
        <section className="chapter-row">
          <button
            className="chapter-toggle"
            aria-expanded={open === 5}
            onClick={() => setOpen(open === 5 ? -1 : 5)}
          >
            <span className="chapter-index">+</span>
            <span>
              <strong>Ôn tập và kiểm tra</strong>
              <small>Giữa kì và cuối kì</small>
            </span>
            <span aria-hidden="true">{open === 5 ? "−" : "+"}</span>
          </button>
          {open === 5 && (
            <div className="chapter-detail">
              <DocumentList
                documents={lessonDocuments.filter(({ number }) => !number)}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
const videoLessons = [
  [8, "Dinh dưỡng và tiêu hóa ở động vật"],
  [9, "Hô hấp ở động vật"],
  [10, "Tuần hoàn ở động vật"],
  [11, "Thực hành - Một số thí nghiệm về tuần hoàn"],
  [12, "Miễn dịch ở động vật"],
  [13, "Bài tiết và cân bằng nội môi"],
];
const videoFiles = import.meta.glob("../data/video/*.mp4", {
  query: "?url",
  import: "default",
  eager: true,
});
const videoStages = [
  "Khởi động",
  "Hình thành kiến thức",
  "Hướng dẫn thực hành",
  "Vận dụng",
];
const videos = Object.entries(videoFiles)
  .map(([path, url]) => {
    const fileName = path.split("/").at(-1);
    const match = fileName.match(/^Bài\s+(\d+)\s+(.+?)\s+-\s+(.+)\.mp4$/i);
    if (!match) return null;
    const stage =
      videoStages.find(
        (item) =>
          item
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase() === match[2].toLowerCase(),
      ) || match[2];
    return {
      number: Number(match[1]),
      stage,
      title: match[3]
        .replace(/\s*\(\d+\)$/, "")
        .replace(/^./, (letter) => letter.toUpperCase()),
      url,
      fileName,
      legacyFileName: videoNameMigration[fileName],
      poster: `/video-thumbnails/${encodeURIComponent(fileName.replace(/\.mp4$/i, ".jpg"))}?v=vn-titles`,
    };
  })
  .filter(Boolean)
  .sort(
    (a, b) =>
      a.number - b.number ||
      videoStages.indexOf(a.stage) - videoStages.indexOf(b.stage) ||
      a.title.localeCompare(b.title, "vi"),
  );
export function VideoScreen({ initialLesson = 8, initialVideoFileName = null }) {
  const [lesson, setLesson] = useState(initialLesson);
  const [selectedUrl, setSelectedUrl] = useState(() =>
    videos.find((video) => video.number === initialLesson && video.fileName === initialVideoFileName)?.url || null,
  );
  const videoRef = useRef(null);
  const quizTriggeredRef = useRef(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizDismissedFor, setQuizDismissedFor] = useState(null);
  const [quizAnswers, setQuizAnswers] = useState(["", "", ""]);
  const [quizSaved, setQuizSaved] = useState(false);
  const [watched, setWatched] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("bio-video-watched") || "[]");
    } catch {
      return [];
    }
  });
  const playlist = videos.filter((video) => video.number === lesson);
  const current =
    playlist.find((video) => video.url === selectedUrl) || playlist[0];
  const currentIndex = videos.findIndex((video) => video.url === current?.url);
  const lessonTitle = videoLessons.find(([number]) => number === lesson)?.[1];
  const questions = current ? videoQuestions[current.fileName] || [] : [];
  useEffect(() => {
    quizTriggeredRef.current = false;
    setQuizOpen(false);
    setQuizDismissedFor(null);
    try {
      const saved = JSON.parse(localStorage.getItem(`bio-video-answers:${current?.fileName}`) || "null");
      setQuizAnswers(Array.isArray(saved) && saved.length === 3 ? saved : ["", "", ""]);
      setQuizSaved(Array.isArray(saved) && saved.every((answer) => answer.trim()));
    } catch {
      setQuizAnswers(["", "", ""]);
      setQuizSaved(false);
    }
  }, [current?.fileName]);
  const watchedCount = playlist.filter((video) =>
    (watched.includes(video.fileName) || watched.includes(video.legacyFileName)),
  ).length;
  function chooseLesson(number) {
    setLesson(number);
    setSelectedUrl(null);
  }
  function chooseVideo(video) {
    if (!video) return;
    setLesson(video.number);
    setSelectedUrl(video.url);
  }
  function markWatched() {
    try {
      if (readVideoProgress()?.fileName === current?.fileName) localStorage.removeItem(VIDEO_PROGRESS_KEY);
    } catch {}
    if (!current || (watched.includes(current.fileName) || watched.includes(current.legacyFileName))) return;
    const next = [...watched, current.fileName];
    setWatched(next);
    try {
      localStorage.setItem("bio-video-watched", JSON.stringify(next));
    } catch {}
  }
  function handleVideoTimeUpdate(event) {
    const player = event.currentTarget;
    if (current && player.currentTime >= 1 && Number.isFinite(player.duration) && player.duration > 0 && !player.ended) {
      const previous = readVideoProgress();
      if (previous?.fileName !== current.fileName || Math.abs(previous.time - player.currentTime) >= 3) {
        try {
          localStorage.setItem(VIDEO_PROGRESS_KEY, JSON.stringify({
            fileName: current.fileName,
            time: player.currentTime,
            duration: player.duration,
          }));
        } catch {}
      }
    }
    if (!questions.length || quizTriggeredRef.current || quizOpen || quizDismissedFor === current.url || !Number.isFinite(player.duration) || player.ended) return;
    const questionStart = player.duration - 5;
    if (player.currentTime >= questionStart) {
      quizTriggeredRef.current = true;
      player.pause();
      player.currentTime = questionStart;
      setQuizOpen(true);
    }
  }
  function saveQuiz() {
    if (!quizAnswers.every((answer) => answer.trim())) return;
    try { localStorage.setItem(`bio-video-answers:${current.fileName}`, JSON.stringify(quizAnswers)); } catch {}
    setQuizSaved(true);
  }
  function resumeVideo() {
    setQuizOpen(false);
    setQuizDismissedFor(current.url);
    videoRef.current?.play().catch(() => {});
  }
  return (
    <div className="screen video-page">
      <Heading
        icon={CirclePlay}
        eyebrow="THƯ VIỆN HỌC LIỆU"
        title="Kho video AI"
        description="Học bằng video trực quan, dễ hiểu và bám sát chương trình."
      />
      <div className="video-lesson-strip" aria-label="Chọn bài học">
        {videoLessons.map(([number]) => {
          const items = videos.filter((video) => video.number === number),
            seen = items.filter((video) =>
              (watched.includes(video.fileName) || watched.includes(video.legacyFileName)),
            ).length;
          return (
            <button
              key={number}
              className={lesson === number ? "selected" : ""}
              onClick={() => chooseLesson(number)}
              aria-pressed={lesson === number}
            >
              <strong>Bài {number}</strong>
              <span className="video-lesson-progress">
                <i
                  style={{
                    width: `${items.length ? (seen / items.length) * 100 : 0}%`,
                  }}
                />
              </span>
              <small>
                {seen}/{items.length}
              </small>
            </button>
          );
        })}
      </div>
      <div className="video-watch-layout">
        <div className="video-main-column">
          <div className="video-featured-player">
            {current ? (
              <video
                ref={videoRef}
                key={current.url}
                src={current.url}
                poster={current.poster}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(event) => {
                  const progress = readVideoProgress();
                  if (progress?.fileName === current.fileName && progress.time > 1 && progress.time < event.currentTarget.duration - 1) {
                    event.currentTarget.currentTime = progress.time;
                  }
                }}
                onTimeUpdate={handleVideoTimeUpdate}
                onSeeked={handleVideoTimeUpdate}
                onEnded={markWatched}
              />
            ) : (
              <p>Chưa có video cho bài học này.</p>
            )}
            {quizOpen && <div className="video-quiz-overlay"><div className="video-quiz-panel"><span className="section-kicker">CÂU HỎI TRONG VIDEO</span><h3>{current.title}</h3><p>Trả lời 3 câu hỏi ở cuối video. Câu trả lời được lưu trên thiết bị này.</p><div className="video-quiz-fields">{questions.map((question,index)=><label key={question}><strong>{index+1}. {question}</strong><textarea value={quizAnswers[index]} onChange={event=>{const next=[...quizAnswers];next[index]=event.target.value;setQuizAnswers(next);setQuizSaved(false)}} rows="2" placeholder="Nhập câu trả lời của bạn"/></label>)}</div><div className="video-quiz-actions"><span role="status">{quizSaved?'Đã lưu câu trả lời':''}</span><button onClick={saveQuiz} disabled={!quizAnswers.every(answer=>answer.trim())}>Lưu câu trả lời</button><button onClick={resumeVideo}>Tiếp tục video →</button></div></div></div>}
          </div>
          {current && (
            <div className="video-featured-details">
              <span className="section-kicker">
                BÀI {lesson} · {current.stage}
              </span>
              <h2>{current.title}</h2>
              <p>{lessonTitle}</p>
            </div>
          )}
        </div>
        <aside
          className="video-queue"
          aria-label={`Danh sách video Bài ${lesson}`}
        >
          <div className="video-queue-head">
            <span className="section-kicker">DANH SÁCH PHÁT</span>
            <h2>
              Bài {lesson}: {lessonTitle}
            </h2>
            <p>
              Đã xem {watchedCount}/{playlist.length} video
            </p>
            <div className="video-progress-track">
              <span
                style={{
                  width: `${playlist.length ? (watchedCount / playlist.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
          <div className="video-queue-items">
            {playlist.map((video, index) => (
              <button
                key={video.url}
                className={`video-queue-item ${current?.url === video.url ? "selected" : ""}`}
                onClick={() => setSelectedUrl(video.url)}
                aria-current={current?.url === video.url ? "true" : undefined}
              >
                <div className="video-queue-thumb">
                  <img src={video.poster} alt="" loading="lazy" />
                  <span>{String(index + 1).padStart(2, "0")}</span>
                </div>
                <div>
                  <small>{video.stage}</small>
                  <strong>{video.title}</strong>
                </div>
                <span
                  className="video-watched-mark"
                  aria-label={
                    (watched.includes(video.fileName) || watched.includes(video.legacyFileName)) ? "Đã xem" : "Chưa xem"
                  }
                >
                  {(watched.includes(video.fileName) || watched.includes(video.legacyFileName)) ? "✓" : ""}
                </span>
              </button>
            ))}
          </div>
          <div className="video-queue-nav">
            <button
              onClick={() => chooseVideo(videos[currentIndex - 1])}
              disabled={currentIndex <= 0}
            >
              ← Video trước
            </button>
            <button
              onClick={() => chooseVideo(videos[currentIndex + 1])}
              disabled={currentIndex < 0 || currentIndex === videos.length - 1}
            >
              Video tiếp theo →
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
const labVideoFiles = import.meta.glob("../data/thiNghiem/*.mp4", {
  query: "?url", import: "default", eager: true,
});
const labVideoTitles = {
  "Video 12 - Bai 11 Huong dan thuc hanh - Phong thi nghiem trai tim (1).mp4": "Hướng dẫn thực hành: Phòng thí nghiệm trái tim",
  "Video 12B - Bai 11 Thi nghiem tinh tu dong cua tim ech.mp4": "Thí nghiệm tính tự động của tim ếch",
  "TN ao 02 - Bai 12 Xac dinh nhom mau ABO.mp4": "Xác định nhóm máu ABO",
  "TN ao 03 - Bai 13 Tham thau hong cau va can bang noi moi.mp4": "Thẩm thấu hồng cầu và cân bằng nội môi",
};
const labVideos = Object.entries(labVideoFiles).map(([path,url]) => {
  const fileName=path.split('/').at(-1);
  const lesson=Number(fileName.match(/Bai\s*(\d+)/i)?.[1]);
  return {fileName,url,lesson,title:labVideoTitles[fileName] || fileName.replace(/\.mp4$/i,'').replace(/^.*?Bai\s*\d+\s*/i,'').replace(/[-_]+/g,' ').trim(),poster:`/lab-video-thumbnails/${encodeURIComponent(fileName.replace(/\.mp4$/i,'.jpg'))}`};
}).filter(video => Number.isFinite(video.lesson)).sort((a,b) => a.lesson-b.lesson || a.fileName.localeCompare(b.fileName,'vi'));
export function LabScreen() {
  const [lesson,setLesson]=useState(labVideos[0]?.lesson || 11);
  const [selectedUrl,setSelectedUrl]=useState(null);
  const [watched,setWatched]=useState(() => {try{return JSON.parse(localStorage.getItem('bio-lab-video-watched') || '[]');}catch{return [];}});
  const playlist=labVideos.filter(video => video.lesson===lesson);
  const current=playlist.find(video => video.url===selectedUrl) || playlist[0];
  const currentIndex=labVideos.findIndex(video => video.url===current?.url);
  const lessonTitle=videoLessons.find(([number]) => number===lesson)?.[1] || '';
  const seenCount=playlist.filter(video => watched.includes(video.fileName)).length;
  const selectVideo=video => {if(video){setLesson(video.lesson);setSelectedUrl(video.url);}};
  const markWatched=() => {if(!current || watched.includes(current.fileName)) return;const next=[...watched,current.fileName];setWatched(next);try{localStorage.setItem('bio-lab-video-watched',JSON.stringify(next));}catch{}};
  return (
    <div className="screen lab-page video-page">
      <Heading
        icon={FlaskConical}
        eyebrow="THỰC HÀNH"
        title="Phòng thí nghiệm ảo"
        description="Quan sát video thí nghiệm và thực hành theo từng bài học."
      />
      <div className="video-lesson-strip" aria-label="Chọn bài thực hành">
        {[...new Set(labVideos.map(video => video.lesson))].map(number => {
          const items=labVideos.filter(video => video.lesson===number);
          const seen=items.filter(video => watched.includes(video.fileName)).length;
          return <button key={number} className={lesson===number?'selected':''} onClick={()=>{setLesson(number);setSelectedUrl(null);}} aria-pressed={lesson===number}><strong>Bài {number}</strong><span className="video-lesson-progress"><i style={{width:`${seen/items.length*100}%`}}/></span><small>{seen}/{items.length}</small></button>;
        })}
      </div>
      <div className="video-watch-layout">
        <div className="video-main-column">
          <div className="video-featured-player">{current?<video key={current.url} src={current.url} poster={current.poster} controls playsInline preload="metadata" onEnded={markWatched}/>:<p>Chưa có video thí nghiệm.</p>}</div>
          {current&&<div className="video-featured-details"><span className="section-kicker">BÀI {lesson} · THÍ NGHIỆM ẢO</span><h2>{current.title}</h2><p>{lessonTitle}</p></div>}
        </div>
        <aside className="video-queue" aria-label={`Danh sách thí nghiệm Bài ${lesson}`}>
          <div className="video-queue-head"><span className="section-kicker">DANH SÁCH PHÁT</span><h2>Bài {lesson}: {lessonTitle}</h2><p>Đã xem {seenCount}/{playlist.length} video</p><div className="video-progress-track"><span style={{width:`${playlist.length?seenCount/playlist.length*100:0}%`}}/></div></div>
          <div className="video-queue-items">{playlist.map((video,index)=><button key={video.url} className={`video-queue-item ${current?.url===video.url?'selected':''}`} onClick={()=>setSelectedUrl(video.url)} aria-current={current?.url===video.url?'true':undefined}><div className="video-queue-thumb"><img src={video.poster} alt="" loading="lazy"/><span>{String(index+1).padStart(2,'0')}</span></div><div><small>Thí nghiệm ảo · Bài {lesson}</small><strong>{video.title}</strong></div><span className="video-watched-mark" aria-label={watched.includes(video.fileName)?'Đã xem':'Chưa xem'}>{watched.includes(video.fileName)?'✓':''}</span></button>)}</div>
          <div className="video-queue-nav"><button onClick={()=>selectVideo(labVideos[currentIndex-1])} disabled={currentIndex<=0}>← Video trước</button><button onClick={()=>selectVideo(labVideos[currentIndex+1])} disabled={currentIndex<0||currentIndex===labVideos.length-1}>Video tiếp theo →</button></div>
        </aside>
      </div>
      {/* Giữ mã hai phòng mô hình 3D để có thể bật lại khi cần.
      <div className="lab-rooms">
        <article className="lab-room">
          <div className="lab-room-cover lab-room-cover-anatomy" role="img" aria-label="Mô hình giải phẫu cơ thể người" />
          <div className="lab-room-body">
            <span className="section-kicker">PHÒNG 01 · ĐANG MỞ</span>
            <h2>Khám phá cơ thể người</h2>
            <p>
              Quan sát mô hình giải phẫu 3D, bật tắt các hệ cơ quan và tìm hiểu
              từng bộ phận.
            </p>
            <a className="primary-button" href="#lab-anatomy">
              Vào phòng <ArrowRight />
            </a>
          </div>
        </article>
        <article className="lab-room">
          <div className="lab-room-cover lab-room-cover-heart" role="img" aria-label="Mô hình tim người 3D" />
          <div className="lab-room-body">
            <span className="section-kicker">PHÒNG 02 · MÔ HÌNH TIM 3D</span>
            <h2>Khám phá hoạt động của tim</h2>
            <p>
              Quan sát mô hình tim 3D, điều chỉnh nhịp đập và xoay để xem từ nhiều
              góc.
            </p>
            <a className="primary-button" href="#lab-heart">
              Vào phòng <ArrowRight />
            </a>
          </div>
        </article>
      </div>
      <p className="lab-image-credits">Ảnh mô hình: <a href="https://github.com/MervinR07/open-anatomy-3d" target="_blank" rel="noreferrer">Open Anatomy 3D</a> (CC BY 4.0) · <a href="https://sketchfab.com/3d-models/beating-heart-d9845afb1ee64ad094adc96320c67d98" target="_blank" rel="noreferrer">Beating-heart trên Sketchfab</a> (CC BY 4.0).</p>
      */}
    </div>
  );
}
