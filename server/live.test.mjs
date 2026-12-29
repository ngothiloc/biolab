import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { DatabaseSync } from 'node:sqlite';
import ExcelJS from 'exceljs';
import { makeAssessmentExam } from '../src/assessmentLogic.js';

test('game and assessment results survive restart and cannot be overwritten', async () => {
  const dir=mkdtempSync(join(tmpdir(),'biolab-solo-'));
  const port=19000+Math.floor(Math.random()*10000);
  const base=`http://127.0.0.1:${port}`;
  const legacyDb=new DatabaseSync(join(dir,'solo.sqlite'));
  legacyDb.exec("CREATE TABLE solo_attempts (id TEXT PRIMARY KEY, game_id TEXT NOT NULL, player_name TEXT NOT NULL, class_name TEXT NOT NULL, score INTEGER, started_at TEXT NOT NULL DEFAULT (datetime('now')), finished_at TEXT)");
  legacyDb.prepare("INSERT INTO solo_attempts VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))").run('legacy-result','bai-8-giai-ma','Học sinh cũ','11A3',70);
  legacyDb.close();
  let child;
  const start=async () => {
    child=spawn(process.execPath,['server/live.mjs'],{
      cwd:new URL('..',import.meta.url).pathname,
      env:{...process.env,PORT:String(port),LIVE_TEACHER_KEY:'123456',LIVE_DATA_FILE:join(dir,'rooms.json'),SOLO_DATA_FILE:join(dir,'solo.sqlite')},
      stdio:'ignore'
    });
    for (let i=0;i<50;i++) {
      if (child.exitCode!==null) throw new Error('Server did not start');
      try {if ((await fetch(`${base}/healthz`)).ok) return;} catch {}
      await delay(50);
    }
    throw new Error('Server startup timed out');
  };
  const post=async (path,data) => {
    const response=await fetch(`${base}${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    return {status:response.status,data:await response.json()};
  };
  try {
    await start();
    const videoId='lab:TN ao 02 - Bai 12 Xac dinh nhom mau ABO.mp4';
    assert.equal((await post('/api/live/video-views',{id:'lab:unknown.mp4'})).status,400);
    assert.deepEqual((await post('/api/live/video-views',{id:videoId})).data,{id:videoId,views:1});
    assert.equal((await (await fetch(`${base}/api/live/video-views`)).json()).views[videoId],1);
    const created=await post('/api/live/solo',{gameId:'bai-8-giai-ma',name:'Nguyễn Văn An',schoolName:'THPT Lương Tài số 2',className:'11A3'});
    assert.equal(created.status,201);
    const path=`/api/live/solo/${created.data.attemptId}/complete`;
    assert.equal((await post(path,{score:101})).status,400);
    assert.deepEqual((await post(path,{score:80})).data,{saved:true,score:80});
    assert.equal((await fetch(`${base}/api/live/solo-results`)).status,403);
    const list=async query => {
      const response=await fetch(`${base}/api/live/solo-results${query}`,{headers:{Authorization:'Bearer 123456'}});
      assert.equal(response.status,200);
      return response.json();
    };
    const all=await list('');
    assert.equal(all.summary.total,2);
    assert.equal(all.rows.find(row=>row.id===created.data.attemptId).schoolName,'THPT Lương Tài số 2');
    const filtered=await list('?school=THPT%20L%C6%B0%C6%A1ng%20T%C3%A0i%20s%E1%BB%91%202&class=11A3');
    assert.equal(filtered.summary.total,1);
    const soloExport=await fetch(`${base}/api/live/solo-results/export?school=THPT%20L%C6%B0%C6%A1ng%20T%C3%A0i%20s%E1%BB%91%202`,{headers:{Authorization:'Bearer 123456'}});
    assert.equal(soloExport.status,200);
    const soloBook=new ExcelJS.Workbook();
    await soloBook.xlsx.load(Buffer.from(await soloExport.arrayBuffer()));
    assert.equal(soloBook.worksheets[0].rowCount,2);
    assert.equal(soloBook.worksheets[0].getRow(2).getCell(2).value,'Nguyễn Văn An');
    assert.equal((await fetch(`${base}/api/live/solo-results/export`)).status,403);
    const roomResponse=await fetch(`${base}/api/live/rooms`,{method:'POST',headers:{Authorization:'Bearer 123456','Content-Type':'application/json'},body:JSON.stringify({gameId:'bai-8-giai-ma'})});
    const createdRoom=await roomResponse.json();
    const roomCode=createdRoom.room.code;
    const joined=await post(`/api/live/rooms/${roomCode}/join`,{name:'Học sinh A',className:'11A4'});
    assert.equal(joined.status,201);
    const roomExport=await fetch(`${base}/api/live/rooms/${roomCode}/export`,{headers:{Authorization:`Bearer ${createdRoom.hostToken}`}});
    assert.equal(roomExport.status,200);
    const roomBook=new ExcelJS.Workbook();
    await roomBook.xlsx.load(Buffer.from(await roomExport.arrayBuffer()));
    assert.equal(roomBook.worksheets[0].getRow(2).getCell(3).value,'11A4');
    assert.equal((await fetch(`${base}/api/live/rooms/${roomCode}/export`,{headers:{Authorization:`Bearer ${joined.data.playerToken}`}})).status,403);
    assert.equal((await list('?school=__missing__')).summary.total,1);
    assert.equal((await list('?from=2020-01-01T00%3A00%3A00.000Z&to=2099-01-01T00%3A00%3A00.000Z')).summary.total,2);
    assert.equal((await list('?from=2099-01-01T00%3A00%3A00.000Z')).summary.total,0);
    const assessment=await post('/api/live/assessment',{topic:'digestion',examNumber:1,name:'Nguyễn Văn An',schoolName:'THPT Lương Tài số 2',className:'11A3'});
    assert.equal(assessment.status,201);
    const examBank=JSON.parse(readFileSync(new URL('../src/data/assessmentBank.json',import.meta.url)));
    const exam=makeAssessmentExam(examBank,1);
    const answers=Object.fromEntries(exam.map(q => [q.id,q.type==='multiple'?q.answer:q.type==='truefalse'?Object.fromEntries(q.statements.map((statement,index) => [index,statement.answer])):q.answer]));
    const assessmentPath=`/api/live/assessment/${assessment.data.attemptId}/complete`;
    assert.equal((await post(assessmentPath,{answers:{},score:10})).status,400);
    assert.equal((await post(assessmentPath,{answers,score:0})).data.score,10);
    assert.equal((await post(assessmentPath,{answers:{},score:0})).data.score,10);
    const storedAssessment=new DatabaseSync(join(dir,'solo.sqlite'));
    const assessmentRow=storedAssessment.prepare('SELECT player_name, school_name, class_name, topic, exam_number, score, finished_at FROM assessment_attempts WHERE id = ?').get(assessment.data.attemptId);
    storedAssessment.close();
    assert.deepEqual([assessmentRow.player_name,assessmentRow.school_name,assessmentRow.class_name,assessmentRow.topic,assessmentRow.exam_number,assessmentRow.score],['Nguyễn Văn An','THPT Lương Tài số 2','11A3','digestion',1,10]);
    assert.ok(assessmentRow.finished_at);
    for (const [topic,file] of Object.entries({respiration:'respirationBank',circulation:'circulationBank',immunity:'immunityBank',balance:'balanceBank'})) {
      const started=await post('/api/live/assessment',{topic,examNumber:4,name:'Học sinh B',schoolName:'THPT Lương Tài số 2',className:'11A4'});
      assert.equal(started.status,201);
      const bank=JSON.parse(readFileSync(new URL(`../src/data/${file}.json`,import.meta.url)));
      const questions=makeAssessmentExam(bank,4);
      const correct=Object.fromEntries(questions.map(q => [q.id,q.type==='multiple'?q.answer:q.type==='truefalse'?Object.fromEntries(q.statements.map((statement,index) => [index,statement.answer])):q.answer]));
      assert.equal((await post(`/api/live/assessment/${started.data.attemptId}/complete`,{answers:correct})).data.score,10);
    }
    const adminGet=async path=>fetch(`${base}/api/live/${path}`,{headers:{Authorization:'Bearer 123456'}});
    assert.equal((await fetch(`${base}/api/live/admin/overview`)).status,403);
    assert.deepEqual(await (await adminGet('admin/overview')).json(),{solo:2,assessment:5,rooms:1});
    const adminRooms=await (await adminGet('admin/rooms')).json();
    assert.equal(adminRooms.rows[0].code,roomCode);
    const adminRoom=await (await adminGet(`admin/rooms/${roomCode}`)).json();
    assert.equal(adminRoom.leaderboard[0].className,'11A4');
    const teacherRoomExport=await adminGet(`rooms/${roomCode}/export`);
    assert.equal(teacherRoomExport.status,200);
    assert.equal((await fetch(`${base}/api/live/assessment-results`)).status,403);
    const assessmentResults=await (await adminGet('assessment-results?topic=digestion&class=11A3')).json();
    assert.equal(assessmentResults.summary.total,1);
    assert.equal(assessmentResults.rows[0].name,'Nguyễn Văn An');
    assert.equal((await (await adminGet('assessment-results?topic=respiration')).json()).summary.total,1);
    const assessmentExport=await adminGet('assessment-results/export?topic=digestion');
    assert.equal(assessmentExport.status,200);
    const assessmentBook=new ExcelJS.Workbook();
    await assessmentBook.xlsx.load(Buffer.from(await assessmentExport.arrayBuffer()));
    assert.equal(assessmentBook.worksheets[0].getRow(2).getCell(2).value,'Nguyễn Văn An');
    child.kill(); await new Promise(resolve => child.once('exit',resolve));
    await start();
    assert.equal((await (await fetch(`${base}/api/live/video-views`)).json()).views[videoId],1);
    assert.deepEqual((await post(path,{score:10})).data,{saved:true,score:80});
    assert.equal((await list('')).summary.total,2);
    assert.equal((await post(assessmentPath,{answers:{}})).data.score,10);
    const variant=await post('/api/live/solo',{gameId:'bai-8-giai-ma',name:'Học sinh khác',schoolName:'Lương Tài số 2',className:'11a3'});
    assert.equal(variant.status,201);
    assert.equal((await post(`/api/live/solo/${variant.data.attemptId}/complete`,{score:90})).status,200);
    const merged=await list('?school=THPT%20L%C6%B0%C6%A1ng%20T%C3%A0i%20s%E1%BB%91%202&class=11A3');
    assert.equal(merged.summary.total,2);
    assert.equal(merged.groups.length,1);
    assert.equal(merged.groups[0].className,'11A3');
    assert.equal((await list('?class=11a3&class=11A4')).summary.total,3);
    const joinedVariant=await post(`/api/live/rooms/${roomCode}/join`,{name:'Học sinh B',className:'11a4'});
    assert.equal(joinedVariant.status,201);
    const filteredRooms=await (await adminGet('admin/rooms?class=11A4&name=H%E1%BB%8Dc%20sinh%20B')).json();
    assert.equal(filteredRooms.total,1);
    assert.deepEqual(filteredRooms.classes,['11A4']);
    const filteredRoomExport=await adminGet(`rooms/${roomCode}/export?class=11a4&name=H%E1%BB%8Dc%20sinh%20B`);
    const filteredRoomBook=new ExcelJS.Workbook();
    await filteredRoomBook.xlsx.load(Buffer.from(await filteredRoomExport.arrayBuffer()));
    assert.equal(filteredRoomBook.worksheets[0].rowCount,2);
    const remove=async (kind,ids,key='123456')=>fetch(`${base}/api/live/admin/results`,{method:'DELETE',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({kind,ids})});
    assert.equal((await remove('solo',[created.data.attemptId],'wrong-key')).status,403);
    assert.equal((await remove('solo',[created.data.attemptId,'missing-result'])).status,409);
    assert.equal((await list('')).summary.total,3);
    assert.deepEqual(await (await remove('solo',[created.data.attemptId,variant.data.attemptId])).json(),{deleted:2});
    assert.equal((await list('')).summary.total,1);
    const assessmentIds=(await (await adminGet('assessment-results')).json()).rows.map(row=>row.id);
    assert.deepEqual(await (await remove('assessment',assessmentIds.slice(0,2))).json(),{deleted:2});
    assert.equal((await (await adminGet('assessment-results')).json()).summary.total,3);
    assert.deepEqual(await (await remove('rooms',[roomCode])).json(),{deleted:1});
    assert.equal((await (await adminGet('admin/rooms')).json()).total,0);
  } finally {
    child?.kill();
    rmSync(dir,{recursive:true,force:true});
  }
});
