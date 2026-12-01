// Takes the 4 staged screenshots from shots.json using the Playwright chromium
// headless shell. Serves game/ on :8080 first (node serve.ts), then for each shot
// opens http://localhost:8080/<query> at 1280x720 and saves a JPEG into screenshots/.
import { spawn, execSync } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const repo = process.cwd();
const shots = JSON.parse(readFileSync(join(repo, 'shots.json'), 'utf8'));
mkdirSync(join(repo, 'screenshots'), { recursive: true });

const server = spawn('node', ['serve.ts'], { cwd: repo, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
try {
  for (const shot of shots) {
    const out = join(repo, 'screenshots', shot.name);
    const url = `http://localhost:8080/${shot.query}`;
    execSync(`"${CHROME}" --headless=new --disable-gpu --no-sandbox --hide-scrollbars --window-size=1280,720 --virtual-time-budget=9000 --screenshot="${out}" "${url}"`, { stdio: 'inherit' });
    console.log('shot:', shot.name);
  }
} finally {
  server.kill();
}
console.log('done');
