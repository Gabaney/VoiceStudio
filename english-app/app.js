// app.js - the code that makes the app work.
// It uses WORDS from words.js. Read it from top to bottom.

// ---------- 1. Saving progress on the phone ----------
// localStorage keeps small bits of data in the browser, even after closing it.
const saved = JSON.parse(localStorage.getItem("englishAppProgress") || "{}");
const progress = {
  known: saved.known || [],      // words the user marked "I know this word"
  quizRight: saved.quizRight || 0,
  quizTotal: saved.quizTotal || 0
};

function saveProgress() {
  localStorage.setItem("englishAppProgress", JSON.stringify(progress));
}

// ---------- 2. Switching between the three tabs ----------
document.querySelectorAll(".tab").forEach(function (tab) {
  tab.addEventListener("click", function () {
    document.querySelectorAll(".tab").forEach(function (t) { t.classList.remove("active"); });
    document.querySelectorAll(".screen").forEach(function (s) { s.classList.remove("active"); });
    tab.classList.add("active");
    document.getElementById(tab.dataset.screen).classList.add("active");
    if (tab.dataset.screen === "quiz") newQuestion();
    if (tab.dataset.screen === "progress") showProgress();
  });
});

// ---------- 3. Learn screen (flashcards) ----------
let cardWords = WORDS;   // the words for the chosen level
let cardIndex = 0;       // which card we are on

function showCard() {
  const w = cardWords[cardIndex];
  document.getElementById("cardWord").textContent = w.word;
  document.getElementById("cardMeaning").textContent = w.meaning;
  document.getElementById("cardExample").textContent = '"' + w.example + '"';
  document.getElementById("cardBack").classList.add("hidden");
  document.getElementById("cardHint").classList.remove("hidden");
  document.getElementById("cardCount").textContent =
    "Card " + (cardIndex + 1) + " of " + cardWords.length +
    (progress.known.includes(w.word) ? "  ✓ you know this one" : "");
}

document.getElementById("card").addEventListener("click", function () {
  document.getElementById("cardBack").classList.remove("hidden");
  document.getElementById("cardHint").classList.add("hidden");
});

document.getElementById("nextBtn").addEventListener("click", function () {
  cardIndex = (cardIndex + 1) % cardWords.length;   // % goes back to 0 after the last card
  showCard();
});

document.getElementById("prevBtn").addEventListener("click", function () {
  cardIndex = (cardIndex - 1 + cardWords.length) % cardWords.length;
  showCard();
});

document.getElementById("levelSelect").addEventListener("change", function (e) {
  const level = e.target.value;
  cardWords = level === "all" ? WORDS : WORDS.filter(function (w) { return w.level === level; });
  cardIndex = 0;
  showCard();
});

document.getElementById("knowBtn").addEventListener("click", function () {
  const word = cardWords[cardIndex].word;
  if (!progress.known.includes(word)) {
    progress.known.push(word);
    saveProgress();
  }
  document.getElementById("nextBtn").click();
});

// "Say it" reads the word aloud.
// Phones load their voices a moment after the page opens, so we keep
// the list up to date and pick an English voice when the button is tapped.
let voices = [];
function loadVoices() {
  if ("speechSynthesis" in window) voices = speechSynthesis.getVoices();
}
loadVoices();
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = loadVoices;

function pickEnglishVoice() {
  loadVoices();
  return voices.find(function (v) { return v.lang.replace("_", "-") === "en-US"; }) ||
         voices.find(function (v) { return v.lang.toLowerCase().startsWith("en"); }) ||
         null;
}

function showSpeakMessage(text) {
  document.getElementById("speakMsg").textContent = text;
}

// First we play a recorded sound from the audio folder (audio/achieve.mp3 and
// so on). Recorded files work on every phone. If a word has no file yet
// (for example a word you added yourself), we use the phone's own voice.
function sayWord(word) {
  showSpeakMessage("");
  const sound = new Audio("audio/" + word + ".mp3");
  sound.play().catch(function () {
    speakWithPhoneVoice(word);
  });
}

function speakWithPhoneVoice(word) {
  if (!("speechSynthesis" in window)) {
    showSpeakMessage("This browser can't read words aloud. Try Chrome.");
    return;
  }
  const speech = new SpeechSynthesisUtterance(word);
  speech.lang = "en-US";
  speech.rate = 0.9;                       // a little slower, easier to hear
  const voice = pickEnglishVoice();
  if (voice) speech.voice = voice;
  speech.onerror = function (e) {
    showSpeakMessage("The phone couldn't play the voice (" + e.error + "). Check the media volume.");
  };
  // On Android, calling cancel() right before speak() can stop the new word,
  // so we only cancel when something is still being spoken.
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
  speechSynthesis.resume();               // wakes the voice up if Chrome paused it
  speechSynthesis.speak(speech);
  if (!voice) {
    showSpeakMessage("No English voice found yet. If you hear nothing, install Speech Services by Google.");
  }
}

document.getElementById("speakBtn").addEventListener("click", function (e) {
  e.stopPropagation();
  sayWord(cardWords[cardIndex].word);
});

// ---------- 4. Quiz screen ----------
// Pick a random word, then three wrong meanings, and mix all four.
function shuffle(list) {
  return list.slice().sort(function () { return Math.random() - 0.5; });
}

function newQuestion() {
  const answer = WORDS[Math.floor(Math.random() * WORDS.length)];
  const wrong = shuffle(WORDS.filter(function (w) { return w !== answer; })).slice(0, 3);
  const options = shuffle([answer].concat(wrong));

  document.getElementById("quizWord").textContent = answer.word;
  document.getElementById("quizFeedback").textContent = "";
  document.getElementById("quizNext").classList.add("hidden");
  updateQuizScore();

  const box = document.getElementById("choices");
  box.innerHTML = "";
  options.forEach(function (option) {
    const btn = document.createElement("button");
    btn.textContent = option.meaning;
    btn.addEventListener("click", function () { checkAnswer(btn, option, answer); });
    box.appendChild(btn);
  });
}

function checkAnswer(btn, picked, answer) {
  const buttons = document.querySelectorAll("#choices button");
  buttons.forEach(function (b) {
    b.disabled = true;
    if (b.textContent === answer.meaning) b.classList.add("right");
  });

  progress.quizTotal++;
  if (picked === answer) {
    progress.quizRight++;
    document.getElementById("quizFeedback").textContent = "Correct!";
  } else {
    btn.classList.add("wrong");
    document.getElementById("quizFeedback").textContent = 'Not quite. Example: "' + answer.example + '"';
  }
  saveProgress();
  updateQuizScore();
  document.getElementById("quizNext").classList.remove("hidden");
}

function updateQuizScore() {
  document.getElementById("quizScore").textContent =
    "Score: " + progress.quizRight + " right out of " + progress.quizTotal;
}

document.getElementById("quizNext").addEventListener("click", newQuestion);

// ---------- 5. Progress screen ----------
function showProgress() {
  document.getElementById("statKnown").textContent = progress.known.length;
  document.getElementById("statTotal").textContent = WORDS.length;
  document.getElementById("statQuiz").textContent = progress.quizTotal
    ? Math.round((progress.quizRight / progress.quizTotal) * 100) + "%"
    : "0%";
  const list = document.getElementById("knownList");
  list.innerHTML = "";
  progress.known.forEach(function (word) {
    const li = document.createElement("li");
    li.textContent = word;
    list.appendChild(li);
  });
}

document.getElementById("resetBtn").addEventListener("click", function () {
  if (!confirm("Clear your saved progress on this phone?")) return;
  progress.known = [];
  progress.quizRight = 0;
  progress.quizTotal = 0;
  saveProgress();
  showProgress();
});

// ---------- 6. Start ----------
showCard();
