// ALS Middle School LMS – headless browser smoke test runner (no npm dependencies).
// Run from the project root:  node tests/run_smoke.js [rootDir]
//
// Serves the project over a throwaway local HTTP server, opens tests/smoke.html in headless
// Microsoft Edge or Google Chrome, and prints the SMOKE_RESULT report that smoke.html writes.
// Exit code 0 = PASS, 1 = FAIL, 2 = no browser found / could not run.

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json",
  ".map": "application/json", ".webp": "image/webp", ".ico": "image/x-icon"
};

function findBrowser() {
  const candidates = [
    process.env.BROWSER_BIN,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"
  ].filter(Boolean);
  return candidates.find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  const file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(buf);
  });
});

const browser = findBrowser();
if (!browser) { console.error("No Edge/Chrome found. Set BROWSER_BIN to a Chromium-based browser."); process.exit(2); }

server.listen(0, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${server.address().port}/tests/smoke.html`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "als-smoke-"));
  const args = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    `--user-data-dir=${profile}`, "--virtual-time-budget=90000", "--dump-dom", url];
  execFile(browser, args, { maxBuffer: 64 * 1024 * 1024, timeout: 180000 }, (err, stdout) => {
    server.close();
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* profile still locked */ }
    const m = /SMOKE_RESULT ([\s\S]*?)<\/pre>/.exec(stdout || "");
    if (!m) { console.error("Smoke report not found in page output." + (err ? " " + err.message : "")); process.exit(2); }
    const json = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
    const report = JSON.parse(json);
    console.log(JSON.stringify(report, null, 1));
    console.log("\nSmoke: " + (report.ok ? "PASS" : "FAIL") + ` – ${report.screens.length} screens, ${report.flows.length} flows, ${report.errors.length} errors, ${report.brokenImages.length} broken images`);
    process.exit(report.ok ? 0 : 1);
  });
});
