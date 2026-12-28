import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Home,
  BookOpen,
  CirclePlay,
  Gamepad2,
  FlaskConical,
  SquareCheckBig,
  Folder,
  Search,
  Bell,
  BarChart3,
  CalendarDays,
  LayoutGrid,
  BrainCircuit,
  Download,
  Target,
  ClipboardCheck,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Dna,
  Menu,
  Play,
} from "lucide-react";
import heroImage from "../assets/img/333.png";
import sidebarImage from "../assets/img/slide.png";
import { formatVideoTime, readVideoProgress } from "./videoProgress.js";
import games from "./data/games.json";
import "./styles.css";
import {
  CurriculumScreen,
  LessonReader,
  VideoScreen,
  LabScreen,
} from "./screens.jsx";
import GamesScreen from "./Games.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
const AnatomyLab = React.lazy(() => import("./AnatomyLab.jsx"));
const HeartLab = React.lazy(() => import("./HeartLab.jsx"));
import { AssessmentScreen, AssessmentTest } from "./Assessment.jsx";

const nav = [
  [Home, "Trang chủ", "#top"],
  [CirclePlay, "Kho video AI", "#videos"],
  [Gamepad2, "Trò chơi học tập", "#games"],
  [FlaskConical, "Phòng thí nghiệm ảo", "#lab"],
  [SquareCheckBig, "Kiểm tra – Đánh giá", "#assessment"],
];
const lessonCards = [
  [8, "Dinh dưỡng và tiêu hóa ở động vật", 4],
  [9, "Hô hấp ở động vật", 4],
  [10, "Tuần hoàn ở động vật", 4],
  [11, "Thực hành: Một số thí nghiệm về tuần hoàn", 3],
  [12, "Miễn dịch ở động vật", 3],
  [13, "Bài tiết và cân bằng nội môi", 3],
];
const stages = [
  [CirclePlay, "Xem video", "Học theo video Bài 8–13", "#videos"],
  [Gamepad2, "Chơi trò chơi", "Ôn kiến thức bằng trò chơi", "#games"],
  [FlaskConical, "Khám phá mô hình", "Quan sát cơ thể và tim 3D", "#lab"],
  [
    SquareCheckBig,
    "Làm bài kiểm tra",
    "Luyện tập và xem kết quả",
    "#assessment",
  ],
];
const videoCount = Object.keys(import.meta.glob("../data/video/*.mp4")).length;

function Header() {
  return (
    <header className="topbar" id="top">
      <a className="brand" href="#top" aria-label="BIOLAB AI – Trang chủ">
        <span className="brandmark">
          <Dna />
          <b>11</b>
        </span>
        <span>
          <strong>BIOLAB AI</strong>
          <small>Khám phá thế giới sống</small>
        </span>
      </a>
      <label className="searchbox">
        <Search aria-hidden="true" />
        <span className="sr-only">Tìm kiếm nội dung học tập</span>
        <input type="search" placeholder="Tìm bài học, video, trò chơi…" />
      </label>
      <div className="top-actions">
        <button className="icon-button" aria-label="Thông báo">
          <Bell />
          <span className="notice-dot" />
        </button>
        <a className="outline-button" href="#resources">
          <BookOpen /> Sổ tay
        </a>
        <div className="avatar" role="img" aria-label="Ảnh đại diện người dùng">
          H
        </div>
      </div>
    </header>
  );
}
function Sidebar({ page }) {
  return (
    <aside className="sidebar" aria-label="Điều hướng chính">
      <div className="sidebar-title">
        <span>KHÔNG GIAN HỌC TẬP</span>
        <button aria-label="Thu gọn menu">
          <Menu />
        </button>
      </div>
      <nav>
        {nav.map(([Icon, label, href], i) => (
          <a
            className={
              page === href.slice(1) ||
              (page.startsWith("lesson-") && href === "#curriculum") ||
              (page.startsWith("game/") && href === "#games") ||
              (page.startsWith("videos/") && href === "#videos") ||
              ((page === "lab-anatomy" || page === "lab-heart") &&
                href === "#lab") ||
              (page.startsWith("assessment-") && href === "#assessment")
                ? "active"
                : ""
            }
            href={href}
            key={label}
          >
            <Icon />
            <span>{label}</span>
          </a>
        ))}
      </nav>
      <div className="sidebar-art" aria-hidden="true">
        <img src={sidebarImage} alt="" />
      </div>
    </aside>
  );
}
function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <span className="eyebrow">SINH HỌC 11</span>
        <h1 id="hero-title">
          Khám phá thế giới sống <br /> cùng cô Hân
        </h1>
        <p>TS. Nguyễn Thị Hân - THPT Lương Tài Số 2</p>
        <a className="primary-button" href="#curriculum">
          <Play /> Xem chương trình học
        </a>
      </div>
      <div className="hero-art">
        <img src={heroImage} alt="Minh họa các hệ cơ quan trong cơ thể người" />
      </div>
    </section>
  );
}
function Curriculum() {
  const lessonStrip = useRef(null);
  return (
    <section
      id="curriculum"
      className="curriculum"
      aria-labelledby="curriculum-title"
    >
      <div className="section-heading">
        <div>
          <span className="section-kicker">KHO VIDEO AI</span>
          <h2 id="curriculum-title">Video theo bài học</h2>
        </div>
        <div className="chapter-controls">
          <button
            type="button"
            aria-label="Xem bài trước"
            onClick={() =>
              lessonStrip.current?.scrollBy({ left: -277, behavior: "smooth" })
            }
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            aria-label="Xem bài tiếp theo"
            onClick={() =>
              lessonStrip.current?.scrollBy({ left: 277, behavior: "smooth" })
            }
          >
            <ArrowRight />
          </button>
          <a href="#videos">
            Xem kho video <ArrowRight />
          </a>
        </div>
      </div>
      <div className="chapter-grid" ref={lessonStrip}>
        {lessonCards.map(([number, title, count]) => (
          <article className="chapter-card" key={number}>
            <img
              src={`/home-lessons/bai-${number}.jpg`}
              alt=""
              loading="lazy"
              width="960"
              height="540"
            />
            <div className="chapter-content">
              <div className="chapter-meta">
                <span>Bài {number}</span>
                <span>{count} video</span>
              </div>
              <h3>{title}</h3>
              <a
                href={`#videos/${number}`}
                aria-label={`Xem video Bài ${number}`}
              >
                Xem video <ChevronRight />
              </a>
            </div>
            <span className="chapter-number" aria-hidden="true">
              {String(number).padStart(2, "0")}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
function Journey() {
  return (
    <section id="journey" className="journey" aria-labelledby="journey-title">
      <div className="section-heading">
        <div>
          <span className="section-kicker">PHƯƠNG PHÁP HỌC</span>
          <h2 id="journey-title">Học với BIOLAB AI</h2>
        </div>
      </div>
      <ol className="stage-list">
        {stages.map(([Icon, title, copy, href], i) => (
          <li key={title}>
            <span className="stage-index">0{i + 1}</span>
            <Icon />
            <div>
              <h3>
                <a href={href}>
                  {title} <ArrowRight size={15} />
                </a>
              </h3>
              <p>{copy}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
function LearningPanel() {
  const progress = readVideoProgress();
  const video =
    progress && /^Bài\s+(8|9|10|11|12|13)\s/i.test(progress.fileName)
      ? {
          lesson: Number(progress.fileName.match(/^Bài\s+(\d+)/i)[1]),
          title: progress.fileName
            .replace(/^Bài\s+\d+\s+.+?\s+-\s+/i, "")
            .replace(/\s*\(\d+\)\.mp4$/i, "")
            .replace(/\.mp4$/i, ""),
        }
      : null;
  const percent =
    video && progress.duration > 0
      ? Math.min(100, Math.round((progress.time / progress.duration) * 100))
      : 0;
  return (
    <section
      className="side-panel learning-status"
      aria-labelledby="status-title"
    >
      <div className="panel-heading">
        <BarChart3 />
        <h2 id="status-title">Tiến độ học tập</h2>
      </div>
      {video ? (
        <>
          <img
            className="learning-video-thumb"
            src={`/video-thumbnails/${encodeURIComponent(progress.fileName.replace(/\.mp4$/i, ".jpg"))}?v=vn-titles`}
            alt=""
          />
          <span className="section-kicker">
            BÀI {video.lesson} · ĐANG HỌC DỞ
          </span>
          <h3 className="learning-video-title">{video.title}</h3>
          <p className="learning-video-time">
            Đã xem {formatVideoTime(progress.time)} /{" "}
            {formatVideoTime(progress.duration)} · {percent}%
          </p>
          <div
            className="learning-video-track"
            role="progressbar"
            aria-label="Tiến độ xem video"
            aria-valuenow={percent}
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span style={{ width: `${percent}%` }} />
          </div>
          <a
            className="primary-button compact"
            href={`#videos/${video.lesson}?video=${encodeURIComponent(progress.fileName)}`}
          >
            Xem tiếp video <ArrowRight />
          </a>
        </>
      ) : (
        <>
          <div className="empty-progress">
            <span>
              <BookOpen />
            </span>
            <h3>Chưa có video đang học dở</h3>
            <p>Video bạn đang xem sẽ xuất hiện ở đây.</p>
          </div>
          <a className="primary-button compact" href="#videos">
            Khám phá kho video
          </a>
        </>
      )}
    </section>
  );
}
function FeaturedLesson() {
  return (
    <section className="side-panel featured" aria-labelledby="featured-title">
      <div className="panel-heading">
        <CalendarDays />
        <h2 id="featured-title">Nội dung nổi bật</h2>
      </div>
      <span className="resource-label">BÀI 8</span>
      <h3>Dinh dưỡng và tiêu hóa ở động vật</h3>
      <p>4 video về dinh dưỡng và tiêu hóa, từ khởi động đến vận dụng.</p>
      <a href="#videos/8">
        Xem video Bài 8 <ArrowRight />
      </a>
    </section>
  );
}
function Resources() {
  const items = [
    [CirclePlay, "Kho video AI", `${videoCount} video · Bài 8–13`, "#videos"],
    [Gamepad2, "Trò chơi học tập", `${games.length} trò chơi`, "#games"],
    [FlaskConical, "Phòng thí nghiệm ảo", "2 mô hình 3D", "#lab"],
    [SquareCheckBig, "Kiểm tra – Đánh giá", "5 chủ đề kiểm tra", "#assessment"],
  ];
  return (
    <section
      className="side-panel resources"
      id="resources"
      aria-labelledby="resources-title"
    >
      <div className="panel-heading">
        <LayoutGrid />
        <h2 id="resources-title">Tài nguyên học tập</h2>
      </div>
      <ul>
        {items.map(([Icon, title, description, href]) => (
          <li key={title}>
            <Icon />
            <div>
              <a href={href}>
                <strong>{title}</strong>
              </a>
              <span>{description}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
function App() {
  const [page, setPage] = useState(location.hash.slice(1) || "top");
  useEffect(() => {
    const checkForUpdate = async () => {
      try {
        const response = await fetch("/", { cache: "no-store" });
        if (!response.ok) return;
        const html = await response.text();
        const latest = new DOMParser()
          .parseFromString(html, "text/html")
          .querySelector('script[type="module"][src]')
          ?.getAttribute("src");
        const current = document
          .querySelector('script[type="module"][src]')
          ?.getAttribute("src");
        if (latest && current && latest !== current) window.location.reload();
      } catch {
        /* Keep the open page usable while offline. */
      }
    };
    const update = () => {
      setPage(location.hash.slice(1) || "top");
      window.scrollTo(0, 0);
      checkForUpdate();
    };
    window.addEventListener("hashchange", update);
    window.addEventListener("focus", checkForUpdate);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("focus", checkForUpdate);
    };
  }, []);
  if (window.location.pathname.replace(/\/$/, "") === "/admin") return <AdminDashboard />;
  const screen =
    {
      curriculum: <CurriculumScreen />,
      videos: <VideoScreen />,
      games: <GamesScreen />,
      lab: <LabScreen />,
      "lab-anatomy": (
        <React.Suspense
          fallback={<div className="screen">Đang mở phòng giải phẫu…</div>}
        >
          <AnatomyLab />
        </React.Suspense>
      ),
      "lab-heart": (
        <React.Suspense
          fallback={<div className="screen">Đang mở phòng tim…</div>}
        >
          <HeartLab />
        </React.Suspense>
      ),
      assessment: <AssessmentScreen />,
      "assessment-digestion": <AssessmentScreen topic="digestion" />,
      "assessment-respiration": <AssessmentScreen topic="respiration" />,
      "assessment-circulation": <AssessmentScreen topic="circulation" />,
      "assessment-immunity": <AssessmentScreen topic="immunity" />,
      "assessment-balance": <AssessmentScreen topic="balance" />,
    }[page] ||
    (/^videos\/(8|9|10|11|12|13)(\?video=.+)?$/.test(page) ? (
      <VideoScreen
        key={page}
        initialLesson={Number(page.split(/[/?]/)[1])}
        initialVideoFileName={new URLSearchParams(page.split("?")[1] || "").get(
          "video",
        )}
      />
    ) : null) ||
    (page.startsWith("game/") ? (
      <GamesScreen key={page} gameId={page.slice(5)} />
    ) : null) ||
    (/^lesson-\d+$/.test(page) ? (
      <LessonReader index={Number(page.slice(7))} />
    ) : null) ||
    (/^assessment-(digestion|respiration|circulation|immunity|balance)-[1-4]$/.test(
      page,
    ) ? (
      <AssessmentTest
        key={page}
        topic={page.split("-")[1]}
        number={Number(page.at(-1))}
      />
    ) : null);
  return (
    <>
      <Header />
      <Sidebar page={page} />
      {screen ? (
        <main
          className={`page-shell screen-shell ${page === "lab-anatomy" || page === "lab-heart" ? "anatomy-shell" : ""}`}
        >
          {screen}
        </main>
      ) : (
        <main className="page-shell home-shell">
          <Hero />
          <div className="main-column">
            <Curriculum />
            <Journey />
          </div>
          <aside className="right-rail" aria-label="Thông tin học tập">
            <LearningPanel />
            <FeaturedLesson />
            <Resources />
          </aside>
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
