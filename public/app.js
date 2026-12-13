const $ = id => document.getElementById(id);
let blob, dir = "auto", recorder, voice;
const MIME = { opus:"audio/ogg", ogg:"audio/ogg", mp3:"audio/mp3", m4a:"audio/m4a", wav:"audio/wav", aac:"audio/aac", flac:"audio/flac", webm:"audio/webm", mp4:"audio/mp4" };
const status = t => $("status").textContent = t;

function setAudio(file, name) {
  const ext = name.split(".").pop().toLowerCase();
  const type = MIME[ext] || file.type.split(";")[0];
  if (!type.startsWith("audio/")) return status("Sirf audio file chunein");
  if (file.size > 14 * 1024 * 1024) return status("File 14MB se bari hai");
  blob = new Blob([file], { type });
  $("name").textContent = name;
  $("preview").src = URL.createObjectURL(blob);
  $("preview").hidden = false; $("go").disabled = false; $("result").hidden = true;
  status("");
}

$("dirs").onclick = e => {
  if (!e.target.dataset.d) return;
  dir = e.target.dataset.d;
  for (const b of $("dirs").children) b.setAttribute("aria-pressed", b === e.target);
};
$("file").onchange = e => e.target.files[0] && setAudio(e.target.files[0], e.target.files[0].name);
for (const ev of ["dragover", "drop"]) addEventListener(ev, e => e.preventDefault());
$("drop").ondragover = () => $("drop").classList.add("over");
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = e => {
  $("drop").classList.remove("over");
  const f = e.dataTransfer.files[0];
  if (f) setAudio(f, f.name);
};

$("rec").onclick = async () => {
  if (recorder?.state === "recording") return recorder.stop();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      $("rec").textContent = "🎙 Record karein";
      const type = recorder.mimeType.split(";")[0];
      setAudio(new Blob(chunks, { type }), "recording." + type.split("/")[1]);
    };
    recorder.start();
    $("rec").textContent = "⏹ Rokein";
  } catch { status("Mic ki ijazat nahi mili"); }
};

async function api(url, options) {
  const r = await fetch(url, options);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Server error");
  return r;
}

$("go").onclick = async () => {
  $("go").disabled = true; status("Tarjuma ho raha hai…");
  try {
    const d = await (await api("/api/translate?dir=" + dir, { method: "POST", headers: { "Content-Type": blob.type }, body: blob })).json();
    const to = d.source === "ar" ? "ur" : "ar";
    $("src").textContent = d.transcript; $("src").lang = d.source;
    $("dst").textContent = d.translation; $("dst").lang = to;
    $("tts").hidden = true; $("send").hidden = true; $("result").hidden = false; status("");
  } catch (e) { status(e.message); }
  $("go").disabled = false;
};

$("speak").onclick = async () => {
  $("speak").disabled = true; status("Awaz ban rahi hai…");
  try {
    const r = await api("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: $("dst").textContent }) });
    voice = new File([await r.blob()], "tarjuma.wav", { type: "audio/wav" });
    $("tts").src = URL.createObjectURL(voice);
    $("send").hidden = false;
    $("tts").hidden = false; status("");
    $("tts").play().catch(() => {});
  } catch (e) { status(e.message); }
  $("speak").disabled = false;
};
$("send").onclick = async () => {
  if (navigator.canShare?.({ files: [voice] })) {
    try { await navigator.share({ files: [voice] }); }
    catch (e) { if (e.name !== "AbortError") status("Share nahi ho saka: " + e.message); }
    return;
  }
  const a = document.createElement("a");
  a.href = $("tts").src; a.download = voice.name; a.click();
  status("File download ho gayi. WhatsApp me attach karke bhejein.");
};
$("copy").onclick = () => navigator.clipboard.writeText($("dst").textContent).then(() => status("Copy ho gaya"));

// WhatsApp se Share ki hui file uthana
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
if (location.search.includes("shared")) (async () => {
  const cache = await caches.open("shared");
  const r = await cache.match("/shared-audio");
  if (!r) return;
  setAudio(await r.blob(), decodeURIComponent(r.headers.get("x-name")));
  await cache.delete("/shared-audio");
  if (blob) $("go").click();
})();
