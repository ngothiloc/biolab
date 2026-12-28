import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Expand, Gamepad2, LayoutGrid } from 'lucide-react';
import games from './data/games.json';
import LiveGame, { LiveJoinPage } from './LiveGames.jsx';

const lessons = [8, 9, 10, 11, 12, 13];
const thumbnail = (game) => `/video-thumbnails/${encodeURIComponent(game.thumbnail)}`;

function LegacyAdminRedirect() {
  useEffect(() => { window.location.replace('/admin'); }, []);
  return null;
}

function GameCard({ game, compact = false }) {
  return <a className={`game-card${compact ? ' game-card-compact' : ''}`} href={`#game/${game.id}`}>
    <span className="game-card-image"><img src={thumbnail(game)} alt="" loading="lazy" /><span className="game-card-play"><Gamepad2 size={22}/></span></span>
    <span className="game-card-copy"><small>Bài {game.lesson} · {game.type}</small><strong>{game.title}</strong></span>
  </a>;
}

export default function GamesScreen({ gameId }) {
  const [lesson, setLesson] = useState('all');
  const frame = useRef(null);
  const current = games.find((game) => game.id === gameId);
  if (gameId === 'live') return <LiveJoinPage/>;
  if (gameId === 'admin') return <LegacyAdminRedirect/>;
  if (current) {
    const related = [...games.filter((game) => game.lesson === current.lesson && game.id !== current.id), ...games.filter((game) => game.lesson !== current.lesson)].slice(0, 6);
    return <div className="screen games-page">
      <a className="game-back" href="#games"><ArrowLeft size={17}/> Tất cả trò chơi</a>
      <div className="game-watch-layout">
        <section className="game-main">
          <div className="game-player-bar"><div><span>BÀI {current.lesson} · {current.type.toUpperCase()}</span><h1>{current.title}</h1></div><button type="button" onClick={() => frame.current?.parentElement?.parentElement?.requestFullscreen?.()}><Expand size={17}/> Toàn màn hình</button></div>
          <LiveGame key={current.id} game={current} frame={frame}/>
        </section>
        <aside className="game-related"><div className="game-related-heading"><h2>Trò chơi khác</h2><a href="#games">Xem tất cả <ArrowRight size={15}/></a></div><div className="game-related-list">{related.map((game) => <GameCard key={game.id} game={game} compact/>)}</div></aside>
      </div>
      <section className="game-more"><h2>Khám phá thêm</h2><div className="game-grid">{games.filter((game) => game.id !== current.id && !related.slice(0, 3).some((item) => item.id === game.id)).slice(0, 4).map((game) => <GameCard key={game.id} game={game}/>)}</div></section>
    </div>;
  }
  const visible = lesson === 'all' ? games : games.filter((game) => game.lesson === Number(lesson));
  return <div className="screen games-page">
    <div className="screen-heading"><div className="screen-icon"><Gamepad2/></div><div><span className="section-kicker">TRÒ CHƠI HỌC TẬP</span><h1>Kho trò chơi Sinh học</h1><p>Chọn một trò chơi để luyện tập kiến thức theo từng bài.</p></div><div className="game-heading-links"><a className="live-join-link" href="#game/live">Nhập mã phòng <ArrowRight size={17}/></a></div></div>
    <div className="game-filter" aria-label="Lọc trò chơi theo bài"><button className={lesson === 'all' ? 'selected' : ''} onClick={() => setLesson('all')}><LayoutGrid size={16}/> Tất cả <span>{games.length}</span></button>{lessons.map((number) => <button key={number} className={lesson === String(number) ? 'selected' : ''} onClick={() => setLesson(String(number))}>Bài {number} <span>{games.filter((game) => game.lesson === number).length}</span></button>)}</div>
    <div className="game-grid">{visible.map((game) => <GameCard key={game.id} game={game}/>)}</div>
  </div>;
}
