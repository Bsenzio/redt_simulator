"use strict";
const canvas = document.querySelector("#unity-canvas");
const status = document.querySelector("#player-status");
const message = document.querySelector("#player-message");
const start = document.querySelector("#start-player");
const progress = document.querySelector("#player-progress");
let config;
let instance;
let finishIntro;
const introFinished = new Promise(resolve => { finishIntro = resolve; });

function setMessage(key) {
  message.dataset.t = key;
  message.textContent = copy[language][key];
}
async function localAsset(asset, mime, stagedUrls) {
  if (typeof asset === "string") return asset;
  if (!Array.isArray(asset) || asset.length === 0) throw new Error("Missing Unity build asset");
  const parts = [];
  for (const path of asset) {
    const response = await fetch(path);
    if (!response.ok) throw new Error("Missing Unity build part");
    parts.push(await response.arrayBuffer());
    progress.value = Math.max(progress.value, 0.35 * parts.length / asset.length);
  }
  const url = URL.createObjectURL(new Blob(parts, {type:mime}));
  stagedUrls.push(url);
  return url;
}
// Unity updates the document language when the visitor switches labs or
// languages. Keep the launch link and the reload screen in the same language.
new MutationObserver(() => {
  const lang = document.documentElement.lang;
  if (lang !== "ja" && lang !== "en") return;
  const url = new URL(location.href);
  if (url.searchParams.get("lang") !== lang) {
    url.searchParams.set("lang", lang);
    history.replaceState(history.state, "", url);
  }
}).observe(document.documentElement, {attributes:true, attributeFilter:["lang"]});
async function startPlayer() {
  if (!config?.loaderUrl) return;
  start.hidden = true;
  progress.hidden = false;
  canvas.hidden = false;
  setMessage("loading");
  progress.value = 0;
  const stagedUrls = [];
  try {
    const settings = {
      dataUrl: await localAsset(config.dataUrl,"application/octet-stream",stagedUrls),
      frameworkUrl: await localAsset(config.frameworkUrl,"application/javascript",stagedUrls),
      codeUrl: await localAsset(config.codeUrl,"application/wasm",stagedUrls),
      streamingAssetsUrl:"StreamingAssets",
      companyName:"Yamagata University",
      productName:"REDT Simulator",
      productVersion:config.version || "1.0",
      // Render guide text and linework at 2x on Retina screens where the
      // viewport fits the pixel budget. Keep native resolution on large monitors.
      devicePixelRatio:Math.min(window.devicePixelRatio || 1, 2,
        Math.max(1, Math.sqrt(5_000_000 / (innerWidth * innerHeight))))
    };
    const script = document.createElement("script");
    script.src = config.loaderUrl;
    await new Promise((resolve,reject) => { script.onload=resolve; script.onerror=reject; document.head.append(script); });
    await introFinished;
    instance = await createUnityInstance(canvas,settings,value => { progress.value=Math.max(progress.value,0.35 + 0.65 * value); });
    window.redtUnity = instance;
    opening.remove();
    status.hidden = true;
    canvas.focus();
  } catch (error) {
    await introFinished;
    console.error(error);
    canvas.hidden = true;
    progress.hidden = true;
    start.hidden = false;
    setMessage("playerFailure");
  } finally {
    stagedUrls.forEach(url => URL.revokeObjectURL(url));
  }
}
start.addEventListener("click",startPlayer);
// One media clock for the entire opening film and its full-length score.
// Downloads may run underneath, but Unity and the splash wait for this gate.
const opening = document.querySelector("#opening");
const film = opening.querySelector("video");
const playFilm = document.querySelector("#film-play");
const skipFilm = document.querySelector("#film-skip");
if (language === "ja") {
  playFilm.textContent = "▶ 音声付きで再生";
  skipFilm.textContent = "オープニングをスキップ ›";
}

function enterLab() {
  if (opening.hidden) return;
  film.pause();
  opening.hidden = true;
  status.hidden = false;
  finishIntro();
}

async function playOpening() {
  playFilm.hidden = true;
  try {
    await film.play();
  } catch (error) {
    if (opening.hidden) return;
    if (film.error || error.name === "NotSupportedError") return enterLab();
    // A browser that requires a gesture should wait on the poster at frame zero.
    playFilm.hidden = false;
  }
}

playFilm.addEventListener("click", playOpening);
skipFilm.addEventListener("click", enterLab);
film.addEventListener("ended", enterLab);
film.addEventListener("error", enterLab);
if (film.error) enterLab();
else playOpening();

fetch("player.json?v=e195eb188e3315").then(response => {
  if (!response.ok) throw new Error("No build manifest");
  return response.json();
}).then(manifest => {
  config = manifest;
  start.hidden = true;
  if (config.loaderUrl) startPlayer();
  else if (!config.loaderUrl) setMessage("unavailable");
}).catch(() => setMessage("unavailable"));
