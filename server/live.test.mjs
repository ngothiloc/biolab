import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

test('solo results survive a server restart and cannot be overwritten', async () => {
  const dir=mkdtempSync(join(tmpdir(),'biolab-solo-'));
  const port=19000+Math.floor(Math.random()*10000);
  const base=`http://127.0.0.1:${port}`;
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
    const created=await post('/api/live/solo',{gameId:'bai-8-giai-ma',name:'Nguyễn Văn An',className:'11A3'});
    assert.equal(created.status,201);
    const path=`/api/live/solo/${created.data.attemptId}/complete`;
    assert.equal((await post(path,{score:101})).status,400);
    assert.deepEqual((await post(path,{score:80})).data,{saved:true,score:80});
    child.kill(); await new Promise(resolve => child.once('exit',resolve));
    await start();
    assert.deepEqual((await post(path,{score:10})).data,{saved:true,score:80});
  } finally {
    child?.kill();
    rmSync(dir,{recursive:true,force:true});
  }
});
