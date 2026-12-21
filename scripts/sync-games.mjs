import { readFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const source = join(root, 'data/game');
const output = join(root, 'public/games');
const games = JSON.parse(readFileSync(join(root, 'src/data/games.json'), 'utf8'));
mkdirSync(output, { recursive: true });
for (const game of games) {
  const input = join(source, game.file);
  const thumbnail = join(root, 'public/video-thumbnails', game.thumbnail);
  if (!existsSync(input)) throw new Error(`Không tìm thấy game: ${game.file}`);
  if (!existsSync(thumbnail)) throw new Error(`Không tìm thấy thumbnail: ${game.thumbnail}`);
  copyFileSync(input, join(output, `${game.id}.html`));
}
console.log(`Đã đồng bộ ${games.length} game vào public/games.`);
