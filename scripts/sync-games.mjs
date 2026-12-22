import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const root = process.cwd();
const source = join(root, 'data/game');
const output = join(root, 'public/games');
const games = JSON.parse(readFileSync(join(root, 'src/data/games.json'), 'utf8'));
const lobbyVersion = createHash('sha256').update(readFileSync(join(output, 'lobby.css'))).digest('hex').slice(0, 10);
mkdirSync(output, { recursive: true });
for (const game of games) {
  const input = join(source, game.file);
  const thumbnail = join(root, 'public/video-thumbnails', game.thumbnail);
  if (!existsSync(input)) throw new Error(`Không tìm thấy game: ${game.file}`);
  if (!existsSync(thumbnail)) throw new Error(`Không tìm thấy thumbnail: ${game.thumbnail}`);
  const html = readFileSync(input, 'utf8');
  const page = html.replace('</head>', `  <link rel="stylesheet" href="/games/lobby.css?v=${lobbyVersion}" />\n</head>`)
    .replace('</body>', '  <script src="/games/lobby.js" defer></script>\n</body>');
  if (page === html) throw new Error(`Game thiếu cấu trúc HTML hợp lệ: ${game.file}`);
  const target = join(output, `${game.id}.html`);
  writeFileSync(target, page);
}
console.log(`Đã đồng bộ ${games.length} game vào public/games.`);
