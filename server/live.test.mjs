import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { DatabaseSync } from 'node:sqlite';
import ExcelJS from 'exceljs';

test('solo results survive a server restart and cannot be overwritten', async () => {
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
    child.kill(); await new Promise(resolve => child.once('exit',resolve));
    await start();
    assert.deepEqual((await post(path,{score:10})).data,{saved:true,score:80});
    assert.equal((await list('')).summary.total,2);
  } finally {
    child?.kill();
    rmSync(dir,{recursive:true,force:true});
  }
});
