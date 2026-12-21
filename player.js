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
function syncLanguage() {
  if (instance) instance.SendMessage("Solar Field","SetLanguageFromSite",language);
}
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
document.addEventListener("redt-language",syncLanguage);
start.addEventListener("click",startPlayer);
      const opening = document.querySelector("#opening");
      const film = opening.querySelector("video");
      const score = new Audio("StreamingAssets/REDT-opening-theme.mp3");
      score.loop = true;
      score.volume = 0.68;
      const musicGestures = new AbortController();
      function startMusic() {
        if (musicGestures.signal.aborted) return;
        score.play().then(() => musicGestures.abort()).catch(() => {});
      }
      // Retry audible playback on a gesture if the browser blocks it on entry.
      for (const event of ["pointerdown", "click", "keydown"]) {
        document.addEventListener(event, startMusic, { capture:true, signal:musicGestures.signal });
      }
      window.addEventListener("redt-main-menu", () => {
        musicGestures.abort();
        score.pause();
        score.removeAttribute("src");
        score.load();
      }, { once:true });

      function enterLab() {
        if (opening.classList.contains("waiting")) return;
        film.pause();
        score.pause();
        musicGestures.abort();
        opening.classList.add("waiting");
        document.querySelector("#film-skip").hidden = true;
        finishIntro();
      }
      film.addEventListener("ended", enterLab);
      film.addEventListener("error", enterLab);
      document.querySelector("#film-skip").onclick = enterLab;
      startMusic();
      if (film.error || film.ended) enterLab();
      else film.play().catch(error => {
        if (error.name === "NotAllowedError") {
          opening.addEventListener("click", () => film.play().catch(enterLab), { once:true });
        } else if (error.name !== "AbortError") enterLab();
      });

fetch("player.json?v=df63e25c2db6").then(response => {
  if (!response.ok) throw new Error("No build manifest");
  return response.json();
}).then(manifest => {
  config = manifest;
  start.hidden = true;
  if (config.loaderUrl) startPlayer();
  else if (!config.loaderUrl) setMessage("unavailable");
}).catch(() => setMessage("unavailable"));
