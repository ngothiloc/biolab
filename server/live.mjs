import http from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const port = Number(process.env.PORT || 8080);
const dataFile = process.env.LIVE_DATA_FILE || '/data/rooms.json';
const soloDataFile = process.env.SOLO_DATA_FILE || '/data/solo.sqlite';
const teacherKey = process.env.LIVE_TEACHER_KEY || '';
if (teacherKey.length < 6) throw new Error('LIVE_TEACHER_KEY phải có ít nhất 6 ký tự');
const gameIds = new Set(JSON.parse(readFileSync(new URL('../src/data/games.json', import.meta.url))).map(g => g.id));
mkdirSync(dirname(soloDataFile), {recursive:true});
const soloDb = new DatabaseSync(soloDataFile);
soloDb.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS solo_attempts (
    id TEXT PRIMARY KEY,
    game_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at TEXT
  );
  CREATE INDEX IF NOT EXISTS solo_attempts_game_finished ON solo_attempts(game_id, finished_at);`);
const createSolo = soloDb.prepare('INSERT INTO solo_attempts (id, game_id, player_name, class_name) VALUES (?, ?, ?, ?)');
const finishSolo = soloDb.prepare("UPDATE solo_attempts SET score = ?, finished_at = datetime('now') WHERE id = ? AND finished_at IS NULL");
const findSolo = soloDb.prepare('SELECT game_id AS gameId, score, finished_at AS finishedAt FROM solo_attempts WHERE id = ?');
const rooms = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : {};
const subscribers = new Map();
const id = (bytes = 24) => randomBytes(bytes).toString('base64url');
const code = () => randomBytes(5).toString('hex').slice(0, 6).toUpperCase();
const send = (res, status, data) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
const safeEqual = (a, b) => {
  if (!a || !b) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const token = req => (req.headers.authorization || '').replace(/^Bearer /i, '');
const persist = () => { mkdirSync(dirname(dataFile), {recursive:true}); const tmp = `${dataFile}.tmp`; writeFileSync(tmp, JSON.stringify(rooms)); renameSync(tmp, dataFile); };
const activeRoom = value => value && Date.now() - value.createdAt < 24 * 60 * 60 * 1000;
const ranking = room => Object.values(room.players).sort((a,b) => b.score-a.score || b.progress-a.progress || a.joinedAt-b.joinedAt).map((p,i) => ({id:p.id,name:p.name,className:p.className || '',score:p.score,progress:p.progress,finished:p.finished,rank:i+1}));
const snapshot = (room, viewer) => {
  const rows = ranking(room);
  const base = {code:room.code,gameId:room.gameId,status:room.status,players:rows.length,createdAt:room.createdAt};
  if (viewer === 'host') return {...base,leaderboard:rows};
  const self = rows.find(p => p.id === viewer);
  return {...base,self:self || null};
};
const viewerFor = (room, key) => safeEqual(key, room.hostToken) ? 'host' : Object.values(room.players).find(p => safeEqual(key,p.token))?.id;
const publish = room => { for (const client of subscribers.get(room.code) || []) { try { client.res.write(`data: ${JSON.stringify(snapshot(room,client.viewer))}\n\n`); } catch { client.res.end(); } } };
const body = async req => {
  let value='';
  for await (const chunk of req) { value += chunk; if (value.length > 4096) throw new Error('Dữ liệu quá dài'); }
  return value ? JSON.parse(value) : {};
};

http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if (url.pathname === '/healthz') return send(res,200,{ok:true});
  if (!url.pathname.startsWith('/api/live/')) return send(res,404,{error:'Không tìm thấy'});
  try {
    if (req.method === 'POST' && url.pathname === '/api/live/solo') {
      const input = await body(req);
      const gameId = String(input.gameId || '');
      const name = String(input.name || '').trim().replace(/\s+/g,' ');
      const className = String(input.className || '').trim().replace(/\s+/g,' ');
      if (!gameIds.has(gameId)) return send(res,400,{error:'Trò chơi không hợp lệ'});
      if (name.length < 2 || name.length > 60 || className.length < 2 || className.length > 30) return send(res,400,{error:'Họ tên hoặc lớp không hợp lệ'});
      const attemptId = id(24);
      createSolo.run(attemptId,gameId,name,className);
      return send(res,201,{attemptId});
    }
    const soloMatch = url.pathname.match(/^\/api\/live\/solo\/([A-Za-z0-9_-]{32})\/complete$/);
    if (req.method === 'POST' && soloMatch) {
      const input = await body(req);
      const score = Number(input.score);
      if (!Number.isInteger(score) || score < 0 || score > 100) return send(res,400,{error:'Điểm không hợp lệ'});
      const attempt = findSolo.get(soloMatch[1]);
      if (!attempt) return send(res,404,{error:'Lượt chơi không tồn tại'});
      if (!attempt.finishedAt) finishSolo.run(score,soloMatch[1]);
      const saved = findSolo.get(soloMatch[1]);
      return send(res,200,{saved:true,score:saved.score});
    }
    if (req.method === 'POST' && url.pathname === '/api/live/rooms') {
      if (!safeEqual(token(req),teacherKey)) return send(res,403,{error:'Mã giáo viên không đúng'});
      const input = await body(req);
      if (!gameIds.has(input.gameId)) return send(res,400,{error:'Trò chơi không hợp lệ'});
      let roomCode; do { roomCode=code(); } while (rooms[roomCode]);
      const room={code:roomCode,gameId:input.gameId,status:'waiting',hostToken:id(),createdAt:Date.now(),players:{}};
      rooms[roomCode]=room; persist();
      return send(res,201,{hostToken:room.hostToken,room:snapshot(room,'host')});
    }
    const match = url.pathname.match(/^\/api\/live\/rooms\/([A-Z0-9]{6})(?:\/(join|start|finish|progress|stream))?$/);
    if (!match) return send(res,404,{error:'Không tìm thấy'});
    const room=rooms[match[1]], action=match[2] || '';
    if (!activeRoom(room)) return send(res,404,{error:'Mã phòng không tồn tại hoặc đã hết hạn'});
    if (action === 'join' && req.method === 'POST') {
      if (room.status === 'finished') return send(res,409,{error:'Trận đấu đã kết thúc'});
      const input=await body(req); const name=String(input.name || '').trim().replace(/\s+/g,' ');
      const className=String(input.className || '').trim().replace(/\s+/g,' ');
      if (name.length < 2 || name.length > 60) return send(res,400,{error:'Vui lòng nhập tên từ 2 đến 60 ký tự'});
      if (className.length < 2 || className.length > 30) return send(res,400,{error:'Vui lòng nhập lớp từ 2 đến 30 ký tự'});
      if (Object.keys(room.players).length >= 100) return send(res,409,{error:'Phòng đã đủ 100 người chơi'});
      const player={id:id(12),token:id(),name,className,score:0,progress:0,finished:false,joinedAt:Date.now()};
      room.players[player.id]=player; persist(); publish(room);
      return send(res,201,{playerToken:player.token,room:snapshot(room,player.id)});
    }
    const viewer=viewerFor(room,token(req));
    if (!viewer) return send(res,403,{error:'Bạn chưa tham gia phòng này'});
    if (action === 'stream' && req.method === 'GET') {
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
      res.write(`data: ${JSON.stringify(snapshot(room,viewer))}\n\n`);
      const clients=subscribers.get(room.code) || new Set(); const client={res,viewer}; clients.add(client); subscribers.set(room.code,clients);
      const keepalive=setInterval(() => res.write(': ping\n\n'),25000);
      req.on('close',() => {clearInterval(keepalive);clients.delete(client);});
      return;
    }
    if (!action && req.method === 'GET') return send(res,200,snapshot(room,viewer));
    if ((action === 'start' || action === 'finish') && req.method === 'POST') {
      if (viewer !== 'host') return send(res,403,{error:'Chỉ giáo viên được điều khiển trận đấu'});
      if (action === 'start' && room.status !== 'waiting') return send(res,409,{error:'Trận đấu đã bắt đầu'});
      room.status=action === 'start' ? 'playing':'finished'; persist(); publish(room);
      return send(res,200,snapshot(room,'host'));
    }
    if (action === 'progress' && req.method === 'POST') {
      if (viewer === 'host' || room.status !== 'playing') return send(res,403,{error:'Trận đấu chưa diễn ra'});
      const input=await body(req), player=room.players[viewer];
      const score=Number(input.score), progress=Number(input.progress);
      if (!Number.isInteger(score) || score < 0 || score > 100 || !Number.isInteger(progress) || progress < 0 || progress > 10) return send(res,400,{error:'Điểm hoặc tiến độ không hợp lệ'});
      player.score=Math.max(player.score,score); player.progress=Math.max(player.progress,progress); player.finished=Boolean(input.finished) || player.finished;
      persist(); publish(room);
      return send(res,200,snapshot(room,viewer));
    }
    return send(res,405,{error:'Phương thức không hợp lệ'});
  } catch (error) { return send(res,400,{error:error.message || 'Yêu cầu không hợp lệ'}); }
}).listen(port,'0.0.0.0');
