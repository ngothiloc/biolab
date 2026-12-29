import http from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { sendWorkbook } from './excel.mjs';
import { makeAssessmentExam, gradeAssessmentExam, completeAssessmentAnswers } from '../src/assessmentLogic.js';

const port = Number(process.env.PORT || 8080);
const dataFile = process.env.LIVE_DATA_FILE || '/data/rooms.json';
const soloDataFile = process.env.SOLO_DATA_FILE || '/data/solo.sqlite';
const teacherKey = process.env.LIVE_TEACHER_KEY || '';
if (teacherKey.length < 6) throw new Error('LIVE_TEACHER_KEY phải có ít nhất 6 ký tự');
const games = JSON.parse(readFileSync(new URL('../src/data/games.json', import.meta.url)));
const gameIds = new Set(games.map(g => g.id));
const videoIds = new Set(JSON.parse(readFileSync(new URL('../src/data/videoCatalog.json', import.meta.url))));
const assessmentBanks = Object.fromEntries(Object.entries({
  digestion:'assessmentBank', respiration:'respirationBank', circulation:'circulationBank',
  immunity:'immunityBank', balance:'balanceBank'
}).map(([topic,file]) => [topic,JSON.parse(readFileSync(new URL(`../src/data/${file}.json`,import.meta.url)))]));
const assessmentTitles={digestion:'Dinh dưỡng và tiêu hoá ở động vật',respiration:'Hô hấp ở động vật',circulation:'Tuần hoàn ở động vật',immunity:'Miễn dịch ở người và động vật',balance:'Bài tiết và cân bằng nội môi'};
mkdirSync(dirname(soloDataFile), {recursive:true});
const soloDb = new DatabaseSync(soloDataFile);
const schoolKey=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('vi').replace(/^(truong\s+)?(thpt|thcs)\s+/,'').replace(/[^a-z0-9]+/g,' ').trim();
const classKey=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
soloDb.function('school_key',{deterministic:true},schoolKey);
soloDb.function('class_key',{deterministic:true},classKey);
soloDb.exec('CREATE TABLE IF NOT EXISTS video_views (video_id TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)');
const addVideoView=soloDb.prepare('INSERT INTO video_views (video_id,views) VALUES (?,1) ON CONFLICT(video_id) DO UPDATE SET views=views+1');
const getVideoView=soloDb.prepare('SELECT views FROM video_views WHERE video_id = ?');
const schoolOptions=rows=>{
  const options=new Map();
  for(const row of rows){const key=schoolKey(row.name);const current=options.get(key);if(!current || /^(trường\s+)?(THPT|THCS)\b/i.test(row.name) && !/^(trường\s+)?(THPT|THCS)\b/i.test(current.name))options.set(key,{key,name:row.name||'Chưa khai báo trường'});}
  return [...options.values()].sort((a,b)=>a.name.localeCompare(b.name,'vi'));
};
const classOptions=rows=>{
  const options=new Map();
  for(const row of rows){const key=classKey(row.className),school=schoolKey(row.schoolName);options.set(`${school}:${key}`,{key,className:key,schoolKey:school});}
  return [...options.values()].sort((a,b)=>a.className.localeCompare(b.className,'vi'));
};
soloDb.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS solo_attempts (
    id TEXT PRIMARY KEY,
    game_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    school_name TEXT NOT NULL DEFAULT '',
    class_name TEXT NOT NULL,
    score INTEGER CHECK (score BETWEEN 0 AND 100),
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at TEXT
  );
  CREATE INDEX IF NOT EXISTS solo_attempts_game_finished ON solo_attempts(game_id, finished_at);`);
if (!soloDb.prepare('PRAGMA table_info(solo_attempts)').all().some(column => column.name === 'school_name')) {
  soloDb.exec("ALTER TABLE solo_attempts ADD COLUMN school_name TEXT NOT NULL DEFAULT ''");
}
const createSolo = soloDb.prepare('INSERT INTO solo_attempts (id, game_id, player_name, school_name, class_name) VALUES (?, ?, ?, ?, ?)');
const finishSolo = soloDb.prepare("UPDATE solo_attempts SET score = ?, finished_at = datetime('now') WHERE id = ? AND finished_at IS NULL");
const findSolo = soloDb.prepare('SELECT game_id AS gameId, score, finished_at AS finishedAt FROM solo_attempts WHERE id = ?');
soloDb.exec(`CREATE TABLE IF NOT EXISTS assessment_attempts (
  id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,
  exam_number INTEGER NOT NULL CHECK (exam_number BETWEEN 1 AND 4),
  player_name TEXT NOT NULL,
  school_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  score REAL CHECK (score BETWEEN 0 AND 10),
  answers_json TEXT,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS assessment_attempts_finished ON assessment_attempts(finished_at, school_name, class_name);`);
const createAssessment=soloDb.prepare('INSERT INTO assessment_attempts (id, topic, exam_number, player_name, school_name, class_name) VALUES (?, ?, ?, ?, ?, ?)');
const findAssessment=soloDb.prepare('SELECT topic, exam_number AS examNumber, score, answers_json AS answersJson, finished_at AS finishedAt FROM assessment_attempts WHERE id = ?');
const finishAssessment=soloDb.prepare("UPDATE assessment_attempts SET score = ?, answers_json = ?, finished_at = datetime('now') WHERE id = ? AND finished_at IS NULL");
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
const ranking = room => Object.values(room.players).sort((a,b) => b.score-a.score || b.progress-a.progress || a.joinedAt-b.joinedAt).map((p,i) => ({id:p.id,name:p.name,schoolName:p.schoolName || '',className:p.className || '',score:p.score,progress:p.progress,finished:p.finished,rank:i+1}));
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
  for await (const chunk of req) { value += chunk; if (value.length > (req.method==='DELETE'?32768:4096)) throw new Error('Dữ liệu quá dài'); }
  return value ? JSON.parse(value) : {};
};

http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if (url.pathname === '/healthz') return send(res,200,{ok:true});
  if (!url.pathname.startsWith('/api/live/')) return send(res,404,{error:'Không tìm thấy'});
  try {
    if (req.method === 'DELETE' && url.pathname === '/api/live/admin/results') {
      if (!safeEqual(token(req),teacherKey)) return send(res,403,{error:'Mã giáo viên không đúng'});
      const input=await body(req),kind=input.kind,ids=input.ids;
      if (!['solo','assessment','rooms'].includes(kind) || !Array.isArray(ids) || !ids.length || ids.length>500 || ids.some(value=>typeof value!=='string' || !/^[A-Za-z0-9_-]{6,64}$/.test(value)) || new Set(ids).size!==ids.length) return send(res,400,{error:'Danh sách xoá không hợp lệ'});
      if (kind==='rooms') {
        if (ids.some(value=>!rooms[value])) return send(res,409,{error:'Danh sách phòng đã thay đổi, vui lòng tải lại'});
        for (const roomCode of ids) {const room=rooms[roomCode];for (const client of subscribers.get(roomCode)||[]) client.res.end();subscribers.delete(roomCode);delete rooms[roomCode];}
        persist();
      } else {
        const table=kind==='solo'?'solo_attempts':'assessment_attempts';
        const placeholders=ids.map(()=>'?').join(',');
        const found=soloDb.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE finished_at IS NOT NULL AND id IN (${placeholders})`).get(...ids).total;
        if(found!==ids.length)return send(res,409,{error:'Danh sách kết quả đã thay đổi, vui lòng tải lại'});
        soloDb.prepare(`DELETE FROM ${table} WHERE finished_at IS NOT NULL AND id IN (${placeholders})`).run(...ids);
      }
      return send(res,200,{deleted:ids.length});
    }
    if (url.pathname === '/api/live/video-views' && req.method === 'GET') {
      const rows=soloDb.prepare('SELECT video_id AS id, views FROM video_views').all();
      return send(res,200,{views:Object.fromEntries(rows.map(row=>[row.id,row.views]))});
    }
    if (url.pathname === '/api/live/video-views' && req.method === 'POST') {
      const input=await body(req),videoId=String(input.id||'');
      if(!videoIds.has(videoId))return send(res,400,{error:'Video không hợp lệ'});
      addVideoView.run(videoId);
      return send(res,200,{id:videoId,views:getVideoView.get(videoId).views});
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/live/admin/')) {
      if (!safeEqual(token(req),teacherKey)) return send(res,403,{error:'Mã giáo viên không đúng'});
      if (url.pathname === '/api/live/admin/overview') {
        const solo=soloDb.prepare('SELECT COUNT(*) AS total FROM solo_attempts WHERE finished_at IS NOT NULL').get().total;
        const assessment=soloDb.prepare('SELECT COUNT(*) AS total FROM assessment_attempts WHERE finished_at IS NOT NULL').get().total;
        return send(res,200,{solo,assessment,rooms:Object.keys(rooms).length});
      }
      if (url.pathname === '/api/live/admin/rooms') {
        const from=url.searchParams.get('from')||'',to=url.searchParams.get('to')||'',name=url.searchParams.get('name')||'';
        const gameIdsSelected=url.searchParams.getAll('game').filter(Boolean),classesSelected=url.searchParams.getAll('class').filter(Boolean).map(classKey);
        if ([from,to].some(value=>value && (value.length>30||Number.isNaN(Date.parse(value)))) || from && to && from>to || name.length>60 || gameIdsSelected.length>30 || classesSelected.length>30 || gameIdsSelected.some(value=>!gameIds.has(value)) || classesSelected.some(value=>value.length>30)) return send(res,400,{error:'Bộ lọc không hợp lệ'});
        const all=Object.values(rooms).filter(room=>{
          if(from && room.createdAt<Date.parse(from) || to && room.createdAt>Date.parse(to) || gameIdsSelected.length && !gameIdsSelected.includes(room.gameId))return false;
          return !name && !classesSelected.length || Object.values(room.players).some(player=>(!classesSelected.length||classesSelected.includes(classKey(player.className))) && (!name||player.name.toLocaleLowerCase('vi').includes(name.toLocaleLowerCase('vi'))));
        }).sort((a,b)=>b.createdAt-a.createdAt);
        const classes=[...new Set(Object.values(rooms).flatMap(room=>Object.values(room.players).map(player=>classKey(player.className)).filter(Boolean)))].sort();
        return send(res,200,{total:all.length,rows:all.slice(0,100).map(room => ({code:room.code,gameId:room.gameId,gameTitle:games.find(game=>game.id===room.gameId)?.title || room.gameId,status:room.status,createdAt:room.createdAt,players:Object.keys(room.players).length})),classes,games:games.map(({id,title,lesson})=>({id,title,lesson}))});
      }
      const detail=url.pathname.match(/^\/api\/live\/admin\/rooms\/([A-Z0-9]{6})$/);
      if (detail) {
        const room=rooms[detail[1]];
        if (!room) return send(res,404,{error:'Không tìm thấy phòng thi'});
        return send(res,200,{code:room.code,gameTitle:games.find(game=>game.id===room.gameId)?.title || room.gameId,status:room.status,createdAt:room.createdAt,leaderboard:ranking(room)});
      }
      return send(res,404,{error:'Không tìm thấy'});
    }
    if (req.method === 'GET' && (url.pathname === '/api/live/assessment-results' || url.pathname === '/api/live/assessment-results/export')) {
      if (!safeEqual(token(req),teacherKey)) return send(res,403,{error:'Mã giáo viên không đúng'});
      const from=url.searchParams.get('from') || '',to=url.searchParams.get('to') || '';
      const school=url.searchParams.get('school') || '',className=url.searchParams.get('class') || '';
      const topic=url.searchParams.get('topic') || '',examValue=url.searchParams.get('exam') || '',exam=Number(examValue || 0),name=url.searchParams.get('name') || '';
      if ([from,to].some(value=>value && (value.length>30 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || Number.isNaN(Date.parse(value)))) || from && to && from>to) return send(res,400,{error:'Khoảng thời gian không hợp lệ'});
      if (school.length>100 || className.length>30 || name.length>60 || topic && !assessmentBanks[topic] || examValue && !/^[1-4]$/.test(examValue)) return send(res,400,{error:'Bộ lọc không hợp lệ'});
      const where=['finished_at IS NOT NULL'],params=[];
      if(from){where.push('finished_at >= datetime(?)');params.push(from);}
      if(to){where.push('finished_at <= datetime(?)');params.push(to);}
      if(school){where.push('school_name = ?');params.push(school);}
      if(className){where.push('class_name = ?');params.push(className);}
      if(topic){where.push('topic = ?');params.push(topic);}
      if(exam){where.push('exam_number = ?');params.push(exam);}
      if(name){where.push('player_name LIKE ?');params.push(`%${name}%`);}
      const clause=where.join(' AND ');
      if(url.pathname.endsWith('/export')) {
        const rows=soloDb.prepare(`SELECT topic,exam_number AS examNumber,player_name AS name,school_name AS schoolName,class_name AS className,score,finished_at AS finishedAt FROM assessment_attempts WHERE ${clause} ORDER BY finished_at DESC,id DESC`).all(...params);
        return await sendWorkbook(res,`biolab-diem-kiem-tra-${new Date().toISOString().slice(0,10)}.xlsx`,[{name:'Kết quả kiểm tra',columns:[['Hoàn thành (UTC)','finishedAt',22],['Họ và tên','name',28],['Trường','schoolName',34],['Lớp','className',16],['Chủ đề','topicTitle',42],['Đề số','examNumber',12],['Điểm / 10','score',14]],rows:rows.map(row=>({...row,topicTitle:assessmentTitles[row.topic]}))}]);
      }
      const summary=soloDb.prepare(`SELECT COUNT(*) AS total,ROUND(AVG(score),1) AS averageScore FROM assessment_attempts WHERE ${clause}`).get(...params);
      const rows=soloDb.prepare(`SELECT id,topic,exam_number AS examNumber,player_name AS name,school_name AS schoolName,class_name AS className,score,finished_at AS finishedAt FROM assessment_attempts WHERE ${clause} ORDER BY finished_at DESC,id DESC LIMIT 500`).all(...params);
      const groups=soloDb.prepare(`SELECT school_name AS schoolName,class_name AS className,COUNT(*) AS attempts,ROUND(AVG(score),1) AS averageScore FROM assessment_attempts WHERE ${clause} GROUP BY school_name,class_name ORDER BY school_name,class_name`).all(...params);
      const schools=soloDb.prepare('SELECT DISTINCT school_name AS name FROM assessment_attempts WHERE finished_at IS NOT NULL ORDER BY school_name').all();
      const classes=soloDb.prepare('SELECT DISTINCT school_name AS schoolName,class_name AS className FROM assessment_attempts WHERE finished_at IS NOT NULL ORDER BY school_name,class_name').all();
      return send(res,200,{summary,rows,groups,schools,classes,topics:assessmentTitles,limit:500});
    }
    if (req.method === 'POST' && url.pathname === '/api/live/assessment') {
      const input=await body(req);
      const topic=String(input.topic || '');
      const examNumber=Number(input.examNumber);
      const name=String(input.name || '').trim().replace(/\s+/g,' ');
      const schoolName=String(input.schoolName || '').trim().replace(/\s+/g,' ');
      const className=String(input.className || '').trim().replace(/\s+/g,' ');
      if (!assessmentBanks[topic] || !Number.isInteger(examNumber) || examNumber<1 || examNumber>4) return send(res,400,{error:'Đề kiểm tra không hợp lệ'});
      if (name.length<2 || name.length>60 || schoolName.length<2 || schoolName.length>100 || className.length<2 || className.length>30) return send(res,400,{error:'Họ tên, trường hoặc lớp không hợp lệ'});
      const attemptId=id(24);
      createAssessment.run(attemptId,topic,examNumber,name,schoolName,className);
      return send(res,201,{attemptId});
    }
    const assessmentMatch=url.pathname.match(/^\/api\/live\/assessment\/([A-Za-z0-9_-]{32})\/complete$/);
    if (req.method === 'POST' && assessmentMatch) {
      const attempt=findAssessment.get(assessmentMatch[1]);
      if (!attempt) return send(res,404,{error:'Lượt kiểm tra không tồn tại'});
      const questions=makeAssessmentExam(assessmentBanks[attempt.topic],attempt.examNumber);
      if (attempt.finishedAt) return send(res,200,{saved:true,...gradeAssessmentExam(questions,JSON.parse(attempt.answersJson))});
      const input=await body(req);
      if (!completeAssessmentAnswers(questions,input.answers)) return send(res,400,{error:'Vui lòng trả lời đầy đủ trước khi nộp bài'});
      const graded=gradeAssessmentExam(questions,input.answers);
      finishAssessment.run(graded.score,JSON.stringify(input.answers),assessmentMatch[1]);
      return send(res,200,{saved:true,...graded});
    }
    if (req.method === 'POST' && url.pathname === '/api/live/solo') {
      const input = await body(req);
      const gameId = String(input.gameId || '');
      const name = String(input.name || '').trim().replace(/\s+/g,' ');
      const schoolName = String(input.schoolName || '').trim().replace(/\s+/g,' ');
      const className = String(input.className || '').trim().replace(/\s+/g,' ');
      if (!gameIds.has(gameId)) return send(res,400,{error:'Trò chơi không hợp lệ'});
      if (name.length < 2 || name.length > 60 || schoolName.length < 2 || schoolName.length > 100 || className.length < 2 || className.length > 30) return send(res,400,{error:'Họ tên, trường hoặc lớp không hợp lệ'});
      const attemptId = id(24);
      createSolo.run(attemptId,gameId,name,schoolName,className);
      return send(res,201,{attemptId});
    }
    if (req.method === 'GET' && (url.pathname === '/api/live/solo-results' || url.pathname === '/api/live/solo-results/export')) {
      if (!safeEqual(token(req),teacherKey)) return send(res,403,{error:'Mã giáo viên không đúng'});
      const from=url.searchParams.get('from') || '', to=url.searchParams.get('to') || '';
      const schoolsSelected=url.searchParams.getAll('school').filter(Boolean).map(value=>value==='__missing__'?'':schoolKey(value)), classesSelected=url.searchParams.getAll('class').filter(Boolean).map(classKey);
      const gamesSelected=url.searchParams.getAll('game').filter(Boolean), name=url.searchParams.get('name') || '';
      if ([from,to].some(value => value && (value.length > 30 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) || Number.isNaN(Date.parse(value)))) || from && to && from > to) return send(res,400,{error:'Khoảng thời gian không hợp lệ'});
      if (schoolsSelected.length>30 || classesSelected.length>30 || gamesSelected.length>30 || schoolsSelected.some(value=>value.length>100) || classesSelected.some(value=>value.length>30) || name.length > 60 || gamesSelected.some(value=>!gameIds.has(value))) return send(res,400,{error:'Bộ lọc không hợp lệ'});
      const where=["finished_at IS NOT NULL"], params=[];
      if (from) {where.push('finished_at >= datetime(?)');params.push(from);}
      if (to) {where.push('finished_at <= datetime(?)');params.push(to);}
      if (schoolsSelected.length) {where.push(`school_key(school_name) IN (${schoolsSelected.map(()=>'?').join(',')})`);params.push(...schoolsSelected);}
      if (classesSelected.length) {where.push(`class_key(class_name) IN (${classesSelected.map(()=>'?').join(',')})`);params.push(...classesSelected);}
      if (gamesSelected.length) {where.push(`game_id IN (${gamesSelected.map(()=>'?').join(',')})`);params.push(...gamesSelected);}
      if (name) {where.push('player_name LIKE ?');params.push(`%${name}%`);}
      const clause=where.join(' AND ');
      if (url.pathname.endsWith('/export')) {
        const results=soloDb.prepare(`SELECT game_id AS gameId, player_name AS name, school_name AS schoolName, class_name AS className, score, started_at AS startedAt, finished_at AS finishedAt FROM solo_attempts WHERE ${clause} ORDER BY finished_at DESC, id DESC`).all(...params);
        const titles=Object.fromEntries(games.map(game => [game.id,`Bài ${game.lesson} · ${game.title}`]));
        return await sendWorkbook(res,`biolab-diem-choi-mot-minh-${new Date().toISOString().slice(0,10)}.xlsx`,[{name:'Kết quả chơi một mình',columns:[['Hoàn thành (UTC)','finishedAt',22],['Họ và tên','name',28],['Trường','schoolName',34],['Lớp','className',16],['Trò chơi','gameTitle',42],['Điểm','score',12]],rows:results.map(row => ({...row,gameTitle:titles[row.gameId] || row.gameId}))}]);
      }
      const summary=soloDb.prepare(`SELECT COUNT(*) AS total, ROUND(AVG(score), 1) AS averageScore FROM solo_attempts WHERE ${clause}`).get(...params);
      const rows=soloDb.prepare(`SELECT id, game_id AS gameId, player_name AS name, school_name AS schoolName, class_name AS className, score, started_at AS startedAt, finished_at AS finishedAt FROM solo_attempts WHERE ${clause} ORDER BY finished_at DESC, id DESC LIMIT 500`).all(...params);
      const schoolRows=soloDb.prepare("SELECT DISTINCT school_name AS name FROM solo_attempts WHERE finished_at IS NOT NULL ORDER BY school_name").all();
      const schools=schoolOptions(schoolRows);
      const classRows=soloDb.prepare("SELECT DISTINCT school_name AS schoolName, class_name AS className FROM solo_attempts WHERE finished_at IS NOT NULL").all();
      const classes=classOptions(classRows);
      const schoolNames=Object.fromEntries(schools.map(item=>[item.key,item.name]));
      const groups=soloDb.prepare(`SELECT school_key(school_name) AS schoolKey, class_key(class_name) AS className, COUNT(*) AS attempts, ROUND(AVG(score), 1) AS averageScore FROM solo_attempts WHERE ${clause} GROUP BY school_key(school_name), class_key(class_name) ORDER BY schoolKey, className`).all(...params).map(group=>({...group,schoolName:schoolNames[group.schoolKey]||'Chưa khai báo'}));
      return send(res,200,{summary,rows,groups,schools,classes,games:games.map(({id,title,lesson}) => ({id,title,lesson})),limit:500});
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
    const match = url.pathname.match(/^\/api\/live\/rooms\/([A-Z0-9]{6})(?:\/(join|start|finish|progress|stream|export))?$/);
    if (!match) return send(res,404,{error:'Không tìm thấy'});
    const room=rooms[match[1]], action=match[2] || '';
    if (!room) return send(res,404,{error:'Mã phòng không tồn tại hoặc đã hết hạn'});
    if (action === 'export' && req.method === 'GET' && safeEqual(token(req),teacherKey)) {
      const game=games.find(item=>item.id===room.gameId);
      const classes=url.searchParams.getAll('class').filter(Boolean).map(classKey),name=url.searchParams.get('name')||'';
      if(classes.length>30||classes.some(value=>value.length>30)||name.length>60)return send(res,400,{error:'Bộ lọc không hợp lệ'});
      return await sendWorkbook(res,`biolab-phong-${room.code}.xlsx`,[{name:'Bảng xếp hạng',columns:[['Hạng','rank',10],['Họ và tên','name',28],['Lớp','className',16],['Trò chơi','gameTitle',42],['Mã phòng','roomCode',14],['Điểm','score',12],['Tiến độ','progress',12],['Hoàn thành','finished',16],['Trường','schoolName',34]],rows:ranking(room).filter(row=>(!classes.length||classes.includes(classKey(row.className)))&&(!name||row.name.toLocaleLowerCase('vi').includes(name.toLocaleLowerCase('vi')))).map(row=>({...row,className:classKey(row.className),gameTitle:game?.title || room.gameId,roomCode:room.code,finished:row.finished?'Có':'Chưa'}))}]);
    }
    if (action === 'join' && req.method === 'POST') {
      if (room.status === 'finished') return send(res,409,{error:'Trận đấu đã kết thúc'});
      const input=await body(req); const name=String(input.name || '').trim().replace(/\s+/g,' ');
      const className=String(input.className || '').trim().replace(/\s+/g,' ');
      const schoolName=String(input.schoolName || '').trim().replace(/\s+/g,' ');
      if (name.length < 2 || name.length > 60) return send(res,400,{error:'Vui lòng nhập tên từ 2 đến 60 ký tự'});
      if (className.length < 2 || className.length > 30) return send(res,400,{error:'Vui lòng nhập lớp từ 2 đến 30 ký tự'});
      if (schoolName.length > 100) return send(res,400,{error:'Tên trường quá dài'});
      if (Object.keys(room.players).length >= 100) return send(res,409,{error:'Phòng đã đủ 100 người chơi'});
      const player={id:id(12),token:id(),name,schoolName,className,score:0,progress:0,finished:false,joinedAt:Date.now()};
      room.players[player.id]=player; persist(); publish(room);
      return send(res,201,{playerToken:player.token,room:snapshot(room,player.id)});
    }
    if (!activeRoom(room)) return send(res,404,{error:'Mã phòng không tồn tại hoặc đã hết hạn'});
    const viewer=viewerFor(room,token(req));
    if (!viewer) return send(res,403,{error:'Bạn chưa tham gia phòng này'});
    if (action === 'export' && req.method === 'GET') {
      if (viewer !== 'host') return send(res,403,{error:'Chỉ giáo viên được xuất bảng xếp hạng'});
      const game=games.find(item => item.id === room.gameId);
      return await sendWorkbook(res,`biolab-phong-${room.code}.xlsx`,[{name:'Bảng xếp hạng',columns:[['Hạng','rank',10],['Họ và tên','name',28],['Lớp','className',16],['Trò chơi','gameTitle',42],['Mã phòng','roomCode',14],['Điểm','score',12],['Tiến độ','progress',12],['Hoàn thành','finished',16],['Trường','schoolName',34]],rows:ranking(room).map(row => ({...row,gameTitle:game?.title || room.gameId,roomCode:room.code,finished:row.finished?'Có':'Chưa'}))}]);
    }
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
