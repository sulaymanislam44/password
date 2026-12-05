/* =========================================================
   ১. HTML এলিমেন্টগুলো ধরে রাখা
   ========================================================= */
const display   = document.getElementById("passwordDisplay");
const slider    = document.getElementById("lengthSlider");
const lengthOut = document.getElementById("lengthValue");
const copyBtn   = document.getElementById("copyBtn");
const regenBtn  = document.getElementById("regenBtn");
const bars      = document.getElementById("strengthBars");
const strengthLabel = document.getElementById("strengthLabel");
const entropyLabel  = document.getElementById("entropyLabel");
const errorMsg  = document.getElementById("errorMsg");
const copyPop   = document.getElementById("copyPop");          // 'Copied!' পপ-আপ
const excludeInput = document.getElementById("excludeInput");  // বাদ দেওয়ার অক্ষরের ঘর
const crackBox  = document.getElementById("crackBox");
const crackTime = document.getElementById("crackTime");        // ভাঙার সময় দেখানোর জায়গা
const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const clearHistoryBtn = document.getElementById("clearHistory");
const themeBtn  = document.getElementById("themeToggle");

// চেকবক্স অপশনগুলো
const opts = {
  upper:     document.getElementById("optUpper"),
  lower:     document.getElementById("optLower"),
  number:    document.getElementById("optNumber"),
  symbol:    document.getElementById("optSymbol"),
  ambiguous: document.getElementById("optAmbiguous"),
};

/* =========================================================
   ২. ক্যারেক্টার সেট (কোন গ্রুপে কোন কোন অক্ষর থাকবে)
   ========================================================= */
const SETS = {
  upper:  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower:  "abcdefghijklmnopqrstuvwxyz",
  number: "0123456789",
  symbol: "!@#$%^&*()-_=+[]{};:,.?/",
};
// দেখতে প্রায় একই রকম অক্ষর (এগুলো বাদ দেওয়ার অপশন আছে)
const AMBIGUOUS = "O0oIl1|";

let currentPassword = "";
let animationId = null;

/* =========================================================
   ৩. নিরাপদ র‍্যান্ডম সংখ্যা তৈরি
   Math.random() নিরাপদ নয়, তাই ব্রাউজারের crypto API ব্যবহার করা হয়েছে।
   rejection sampling ব্যবহার করায় কোনো অক্ষরের সম্ভাবনা বেশি হয় না।
   ========================================================= */
function secureRandom(max) {
  const limit = Math.floor(4294967296 / max) * max;
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % max;
}

/* =========================================================
   ৪. বাছাই করা অপশন অনুযায়ী সক্রিয় ক্যারেক্টার সেট ফেরত দেয়
   ========================================================= */
function activeSets() {
  // ব্যবহারকারী যে অক্ষরগুলো বাদ দিতে চান (স্পেস উপেক্ষা করা হয়)
  const excluded = new Set(excludeInput.value.replace(/\s/g, ""));

  return Object.keys(SETS)
    .filter((key) => opts[key].checked)
    .map((key) =>
      [...SETS[key]]
        .filter((ch) => !excluded.has(ch))                              // বাদ দেওয়া অক্ষর সরানো
        .filter((ch) => !(opts.ambiguous.checked && AMBIGUOUS.includes(ch))) // look-alike সরানো
        .join("")
    )
    .filter((set) => set.length > 0); // কোনো গ্রুপের সব অক্ষর বাদ পড়লে গ্রুপটিই বাদ
}

/* =========================================================
   ৫. মূল ফাংশন: পাসওয়ার্ড তৈরি করা
   ========================================================= */
function buildPassword() {
  const sets = activeSets();
  if (sets.length === 0) return null; // কোনো অপশন না থাকলে তৈরি হবে না

  const length = Math.max(Number(slider.value), sets.length);
  const pool = sets.join("");
  const chars = [];

  // প্রতিটি সিলেক্ট করা গ্রুপ থেকে অন্তত ১টি অক্ষর নিশ্চিত করা
  sets.forEach((set) => chars.push(set[secureRandom(set.length)]));

  // বাকি জায়গা পুরো পুল থেকে র‍্যান্ডমভাবে ভরা
  while (chars.length < length) chars.push(pool[secureRandom(pool.length)]);

  // Fisher-Yates শাফল: নিশ্চিত অক্ষরগুলো যেন শুরুতে না থাকে
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandom(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return { text: chars.join(""), poolSize: new Set(pool).size };
}

/* =========================================================
   ৬. পাসওয়ার্ড স্ক্রিনে দেখানো
   অক্ষর, সংখ্যা ও চিহ্ন আলাদা রঙে দেখাতে প্রতিটি ক্যারেক্টারকে span এ রাখা হয়
   ========================================================= */
function charClass(ch) {
  if (/[0-9]/.test(ch)) return "n";   // সংখ্যা
  if (/[a-zA-Z]/.test(ch)) return "l"; // অক্ষর
  return "s";                          // চিহ্ন
}

function render(text) {
  display.textContent = "";
  for (const ch of text) {
    const span = document.createElement("span");
    span.className = charClass(ch);
    span.textContent = ch;
    display.appendChild(span);
  }
}

/* =========================================================
   ৭. স্ক্র্যাম্বল অ্যানিমেশন
   নতুন পাসওয়ার্ড তৈরির সময় অক্ষরগুলো এলোমেলো হয়ে বাম থেকে ডানে ঠিক হয়ে যায়
   ========================================================= */
function animateTo(finalText) {
  cancelAnimationFrame(animationId);

  // ব্যবহারকারী অ্যানিমেশন কমাতে চাইলে সরাসরি দেখাও
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    render(finalText);
    return;
  }

  const all = Object.values(SETS).join("");
  const start = performance.now();
  const duration = 450; // মিলিসেকেন্ড

  function frame(now) {
    const progress = Math.min((now - start) / duration, 1);
    const fixed = Math.floor(progress * finalText.length); // কতগুলো অক্ষর ঠিক হয়ে গেছে
    let text = finalText.slice(0, fixed);
    for (let i = fixed; i < finalText.length; i++) text += all[secureRandom(all.length)];
    render(text);
    if (progress < 1) animationId = requestAnimationFrame(frame);
    else render(finalText);
  }
  animationId = requestAnimationFrame(frame);
}

/* =========================================================
   ৮. পাসওয়ার্ডের শক্তি হিসাব (entropy = দৈর্ঘ্য × log2(পুলের আকার))
   ========================================================= */
const GUESSES_PER_SECOND = 1e10; // আক্রমণকারী প্রতি সেকেন্ডে ১০ বিলিয়ন অনুমান করতে পারে ধরে নেওয়া হয়েছে

// সেকেন্ডকে সহজ পড়ার মতো সময়ে রূপান্তর (যেমন "3 million years")
function formatDuration(s) {
  const plural = (n, unit) => n + " " + unit + (n === 1 ? "" : "s");
  if (s < 1) return "Instantly";
  if (s < 60) return plural(Math.round(s), "second");
  if (s < 3600) return plural(Math.round(s / 60), "minute");
  if (s < 86400) return plural(Math.round(s / 3600), "hour");
  if (s < 31536000) return plural(Math.round(s / 86400), "day");

  const years = s / 31536000;
  if (years < 1000) return plural(Math.round(years), "year");
  if (years < 1e6) return Math.round(years / 1e3) + " thousand years";
  if (years < 1e9) return Math.round(years / 1e6) + " million years";
  if (years < 1e12) return Math.round(years / 1e9) + " billion years";
  if (years < 1e15) return Math.round(years / 1e12) + " trillion years";
  return "Longer than the age of the universe";
}

function updateStrength(length, poolSize) {
  const exact = length * Math.log2(poolSize);
  const entropy = Math.round(exact);
  let level = 1, label = "Weak";
  if (entropy >= 100)      { level = 4; label = "Excellent"; }
  else if (entropy >= 75)  { level = 3; label = "Strong"; }
  else if (entropy >= 50)  { level = 2; label = "Fair"; }

  bars.dataset.level = level;
  strengthLabel.textContent = label;
  entropyLabel.textContent = entropy + " bits of entropy";

  // সিকিউরিটি মিটার: গড়ে অর্ধেক সম্ভাবনা ঘেঁটে পাসওয়ার্ড পাওয়া যায়, তাই 2^(entropy-1) ÷ গতি
  const seconds = Math.pow(2, exact - 1) / GUESSES_PER_SECOND;
  crackTime.textContent = formatDuration(seconds);
  crackBox.dataset.level = level;
}

/* =========================================================
   ৯. generate(): সবকিছু একসাথে চালানো (বাটন/স্লাইডার/অপশন পরিবর্তনে কল হয়)
   ========================================================= */
function generate() {
  const result = buildPassword();

  if (!result) {
    // কোনো ক্যারেক্টার টাইপ বাছাই করা না থাকলে ভুল বার্তা
    errorMsg.textContent = "No characters left. Select a character type or remove some excluded characters.";
    errorMsg.hidden = false;
    return;
  }
  errorMsg.hidden = true;
  currentPassword = result.text;
  animateTo(result.text);
  updateStrength(result.text.length, result.poolSize);
}

/* =========================================================
   ১০. স্লাইডার: সংখ্যা ও রঙিন ফিল আপডেট করা
   ========================================================= */
function syncSlider() {
  lengthOut.textContent = slider.value;
  const pct = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
  slider.style.setProperty("--fill", pct + "%");
}

slider.addEventListener("input", () => {
  syncSlider();
  generate(); // স্লাইডার নাড়ালেই নতুন পাসওয়ার্ড
});

/* =========================================================
   ১১. চেকবক্স অপশন পরিবর্তন করলে নতুন পাসওয়ার্ড
   ========================================================= */
Object.values(opts).forEach((el) => el.addEventListener("change", generate));
// বাদ দেওয়ার ঘরে টাইপ করার সাথে সাথেই (রিয়েল-টাইমে) নতুন পাসওয়ার্ড
excludeInput.addEventListener("input", generate);

/* =========================================================
   ১২. রিজেনারেট বাটন: নতুন পাসওয়ার্ড + আইকন ঘোরানো
   ========================================================= */
regenBtn.addEventListener("click", () => {
  regenBtn.classList.remove("spin");
  void regenBtn.offsetWidth; // অ্যানিমেশন রিসেট করার কৌশল
  regenBtn.classList.add("spin");
  addHistory(currentPassword); // নতুন পাসওয়ার্ডের আগে বর্তমানটি হিস্টোরিতে রাখা
  generate();
});

/* =========================================================
   ১৩. কপি বাটন: ক্লিপবোর্ডে কপি ও কনফার্মেশন দেখানো
   ========================================================= */
async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // পুরনো ব্রাউজারের জন্য বিকল্প পদ্ধতি
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

let popTimer;
copyBtn.addEventListener("click", async () => {
  if (!currentPassword) return;
  await writeClipboard(currentPassword);
  addHistory(currentPassword); // কপি করা পাসওয়ার্ড হিস্টোরিতে সেভ

  // বাটন সবুজ হয় ও ওপরে 'Copied!' পপ-আপ দেখায়
  copyBtn.textContent = "Copied!";
  copyBtn.classList.add("done");
  copyPop.classList.add("show");
  clearTimeout(popTimer);
  popTimer = setTimeout(() => {
    copyBtn.textContent = "Copy";
    copyBtn.classList.remove("done");
    copyPop.classList.remove("show");
  }, 1800);
});

/* =========================================================
   ১৩.ক পাসওয়ার্ড হিস্টোরি
   সর্বশেষ ১০টি পাসওয়ার্ড শুধু মেমরিতে থাকে (রিফ্রেশ করলে মুছে যায়),
   কারণ পাসওয়ার্ড ব্রাউজারে স্থায়ীভাবে সেভ করা নিরাপদ নয়।
   ========================================================= */
const HISTORY_LIMIT = 10;
let passwordHistory = [];

// হিস্টোরিতে যোগ করা (একই পাসওয়ার্ড দুইবার থাকবে না)
function addHistory(pw) {
  if (!pw) return;
  passwordHistory = passwordHistory.filter((item) => item.text !== pw);
  passwordHistory.unshift({ text: pw, time: new Date() });
  passwordHistory = passwordHistory.slice(0, HISTORY_LIMIT);
  renderHistory();
}

// হিস্টোরির তালিকা স্ক্রিনে আঁকা (প্রতিটির পাশে আলাদা Copy বাটন)
function renderHistory() {
  historyList.textContent = "";
  historyEmpty.hidden = passwordHistory.length > 0;
  clearHistoryBtn.hidden = passwordHistory.length === 0;

  passwordHistory.forEach((item) => {
    const li = document.createElement("li");

    const code = document.createElement("code");
    code.textContent = item.text;

    const time = document.createElement("time");
    time.textContent = item.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mini-btn";
    btn.textContent = "Copy";
    btn.addEventListener("click", async () => {
      await writeClipboard(item.text);
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy"), 1500);
    });

    li.append(code, time, btn);
    historyList.appendChild(li);
  });
}

// 'Clear all' বাটন: পুরো হিস্টোরি মুছে ফেলা
clearHistoryBtn.addEventListener("click", () => {
  passwordHistory = [];
  renderHistory();
});

/* =========================================================
   ১৪. থিম বাটন: লাইট/ডার্ক মোড পরিবর্তন ও মনে রাখা
   ========================================================= */
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("vaultkey-theme", theme); } catch {}
}

// প্রথমবার: সেভ করা থিম, না থাকলে ডিভাইসের সেটিং অনুযায়ী
let saved = null;
try { saved = localStorage.getItem("vaultkey-theme"); } catch {}
setTheme(saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));

themeBtn.addEventListener("click", () => {
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

/* =========================================================
   ১৫. পেজ লোড হলে প্রথম পাসওয়ার্ড তৈরি + ফুটারে বছর বসানো
   ========================================================= */
document.getElementById("year").textContent = new Date().getFullYear();
syncSlider();
renderHistory();
generate();
