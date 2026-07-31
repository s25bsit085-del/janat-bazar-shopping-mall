/* =========================================================================
   QUIZMARKER — script.js
   Fully client-side: reads a .txt / .pdf / .docx file, extracts text,
   auto-generates multiple-choice (or true/false) questions from it using
   simple frequency-based keyword extraction, then runs an interactive quiz.
   No backend, no build step — just this file.
   ========================================================================= */

(function () {
  'use strict';

  /* ----------------------------------------------------------------------
     0. DOM REFERENCES
     -------------------------------------------------------------------- */
  const dropzone       = document.getElementById('dropzone');
  const fileInput      = document.getElementById('fileInput');
  const fileChip       = document.getElementById('fileChip');
  const fileChipName   = document.getElementById('fileChipName');
  const fileChipSize   = document.getElementById('fileChipSize');
  const uploadError    = document.getElementById('uploadError');
  const questionCount  = document.getElementById('questionCount');
  const modeMcqBtn     = document.getElementById('modeMcqBtn');
  const modeTfBtn      = document.getElementById('modeTfBtn');
  const generateBtn    = document.getElementById('generateBtn');

  const uploadPanel     = document.getElementById('uploadPanel');
  const loadingPanel    = document.getElementById('loadingPanel');
  const loadingText     = document.getElementById('loadingText');
  const quizPanel       = document.getElementById('quizPanel');
  const quizSubtitle    = document.getElementById('quizSubtitle');
  const quizForm        = document.getElementById('quizForm');
  const timerDisplay     = document.getElementById('timerDisplay');
  const shuffleBtn       = document.getElementById('shuffleBtn');
  const resetBtn         = document.getElementById('resetBtn');
  const submitBtn        = document.getElementById('submitBtn');

  const resultsPanel    = document.getElementById('resultsPanel');
  const scorePercent    = document.getElementById('scorePercent');
  const scoreFraction   = document.getElementById('scoreFraction');
  const scorePraise     = document.getElementById('scorePraise');
  const downloadTxtBtn  = document.getElementById('downloadTxtBtn');
  const downloadPdfBtn  = document.getElementById('downloadPdfBtn');
  const tryAgainBtn     = document.getElementById('tryAgainBtn');
  const reviewList      = document.getElementById('reviewList');

  /* PDF.js worker setup (only matters if a PDF is uploaded) */
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  /* ----------------------------------------------------------------------
     1. APP STATE
     -------------------------------------------------------------------- */
  const state = {
    rawText: '',
    mode: 'mcq',            // 'mcq' | 'tf'
    questions: [],           // base question objects (see generateQuestions)
    submitted: false,
    timerId: null,
    secondsLeft: 0
  };

  /* ----------------------------------------------------------------------
     2. FILE UPLOAD — drag/drop + browse
     -------------------------------------------------------------------- */
  const ACCEPTED_EXT = ['txt', 'pdf', 'docx'];

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });

  ['dragenter', 'dragover'].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    })
  );
  ['dragleave', 'drop'].forEach((evt) =>
    dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
    })
  );
  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleFileSelected(file);
  });
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) handleFileSelected(file);
  });

  function extOf(filename) {
    return filename.split('.').pop().toLowerCase();
  }

  function showUploadError(msg) {
    uploadError.textContent = msg;
    uploadError.hidden = false;
  }
  function clearUploadError() {
    uploadError.hidden = true;
    uploadError.textContent = '';
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  async function handleFileSelected(file) {
    clearUploadError();
    generateBtn.disabled = true;

    const ext = extOf(file.name);
    if (!ACCEPTED_EXT.includes(ext)) {
      showUploadError('Unsupported file type. Please upload a .txt, .pdf, or .docx file.');
      return;
    }

    fileChip.hidden = false;
    fileChipName.textContent = file.name;
    fileChipSize.textContent = formatBytes(file.size);

    try {
      loadingText.textContent = 'Reading ' + file.name + '…';
      const text = await extractText(file, ext);
      const wordCount = (text.match(/\S+/g) || []).length;

      if (wordCount < 40) {
        showUploadError(
          'That document is a little short (' + wordCount + ' words). ' +
          'Add more text — at least ~40 words — so meaningful questions can be generated.'
        );
        return;
      }

      state.rawText = text;
      generateBtn.disabled = false;
    } catch (err) {
      console.error(err);
      showUploadError('Could not read that file. ' + (err && err.message ? err.message : 'Please try another file.'));
    }
  }

  /** Dispatch to the right frontend parser based on file extension. */
  function extractText(file, ext) {
    if (ext === 'txt') return readTxt(file);
    if (ext === 'pdf') return readPdf(file);
    if (ext === 'docx') return readDocx(file);
    return Promise.reject(new Error('Unsupported file type.'));
  }

  function readTxt(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read text file.'));
      reader.readAsText(file);
    });
  }

  function readPdf(file) {
    return new Promise((resolve, reject) => {
      if (!window.pdfjsLib) return reject(new Error('PDF parser did not load. Check your connection and try again.'));
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const typedArray = new Uint8Array(reader.result);
          const pdf = await pdfjsLib.getDocument({ data: typedArray }).promise;
          let fullText = '';
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const pageText = content.items.map((item) => item.str).join(' ');
            fullText += pageText + '\n';
          }
          resolve(fullText);
        } catch (err) {
          reject(new Error('Failed to parse PDF. It may be scanned/image-only.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read PDF file.'));
      reader.readAsArrayBuffer(file);
    });
  }

  function readDocx(file) {
    return new Promise((resolve, reject) => {
      if (!window.mammoth) return reject(new Error('DOCX parser did not load. Check your connection and try again.'));
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const result = await mammoth.extractRawText({ arrayBuffer: reader.result });
          resolve(result.value || '');
        } catch (err) {
          reject(new Error('Failed to parse DOCX file.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read DOCX file.'));
      reader.readAsArrayBuffer(file);
    });
  }

  /* ----------------------------------------------------------------------
     3. MODE TOGGLE (multiple choice vs true/false)
     -------------------------------------------------------------------- */
  modeMcqBtn.addEventListener('click', () => setMode('mcq'));
  modeTfBtn.addEventListener('click', () => setMode('tf'));

  function setMode(mode) {
    state.mode = mode;
    modeMcqBtn.classList.toggle('is-active', mode === 'mcq');
    modeTfBtn.classList.toggle('is-active', mode === 'tf');
    // If a quiz is already on screen and hasn't been submitted, re-render
    // it live in the new mode instead of forcing a fresh upload.
    if (!quizPanel.hidden && !state.submitted && state.questions.length) {
      renderQuiz();
    }
  }

  /* ----------------------------------------------------------------------
     4. TEXT PROCESSING + MCQ GENERATION LOGIC (the "AI-like" part)
     -------------------------------------------------------------------- */
  const STOPWORDS = new Set(
    ('a about above after again against all am an and any are aren as at be ' +
     'because been before being below between both but by can cannot could ' +
     'did do does doing down during each few for from further had has have ' +
     'having he her here hers herself him himself his how i if in into is it ' +
     'its itself just me more most my myself no nor not now of off on once ' +
     'only or other our ours ourselves out over own same she should so some ' +
     'such than that the their theirs them themselves then there these they ' +
     'this those through to too under until up very was we were what when ' +
     'where which while who whom why will with you your yours yourself ' +
     'yourselves also into within upon these those there being been being ' +
     'thus however therefore among across per via etc will would shall ' +
     'might must may one two three said says say').split(/\s+/)
  );

  function cleanText(text) {
    return text
      .replace(/\r/g, ' ')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Split cleaned text into candidate sentences. */
  function splitSentences(text) {
    const rough = text.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [text];
    return rough
      .map((s) => s.trim())
      .filter((s) => {
        const words = s.split(/\s+/);
        return s.length >= 35 && s.length <= 220 && words.length >= 6 && /[a-zA-Z]/.test(s);
      });
  }

  function isCandidateWord(word) {
    const lower = word.toLowerCase();
    return lower.length >= 5 && /^[a-z][a-z'-]*$/.test(lower) && !STOPWORDS.has(lower);
  }

  /** Build a frequency map of "important" words across the whole document. */
  function buildKeywordFrequency(text) {
    const words = text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
    const freq = new Map();
    words.forEach((w) => {
      if (isCandidateWord(w)) {
        const key = w.toLowerCase();
        freq.set(key, (freq.get(key) || 0) + 1);
      }
    });
    return freq;
  }

  function titleCase(word) {
    return word.charAt(0).toUpperCase() + word.slice(1);
  }

  /**
   * Core generator: turns raw extracted text into an array of question
   * objects. Each question has a fill-in-the-blank sentence, a correct
   * keyword, and 3 distractor keywords — plus a pre-rolled true/false
   * variant so the mode toggle can switch instantly without re-parsing.
   */
  function generateQuestions(text, count) {
    const cleaned = cleanText(text);
    const sentences = splitSentences(cleaned);
    const freq = buildKeywordFrequency(cleaned);

    // Keyword pool sorted by importance (frequency, then length as tiebreak)
    const keywordPool = Array.from(freq.entries())
      .sort((a, b) => (b[1] - a[1]) || (b[0].length - a[0].length))
      .map((entry) => entry[0]);

    if (keywordPool.length < 4) {
      throw new Error('Not enough distinct, meaningful words were found to build a quiz from this document.');
    }

    const questions = [];
    const usedKeywords = new Set();
    const shuffledSentences = shuffleArray(sentences.slice());

    for (const sentence of shuffledSentences) {
      if (questions.length >= count) break;

      // Find every "important" word in this sentence, ranked by global frequency.
      const wordsInSentence = sentence.match(/[A-Za-z][A-Za-z'-]*/g) || [];
      const candidates = wordsInSentence
        .filter((w) => isCandidateWord(w) && !usedKeywords.has(w.toLowerCase()))
        .sort((a, b) => (freq.get(b.toLowerCase()) - freq.get(a.toLowerCase())));

      if (!candidates.length) continue;
      const chosen = candidates[0];
      const chosenKey = chosen.toLowerCase();

      // Blank out the first whole-word occurrence of the chosen keyword.
      const blankRegex = new RegExp('\\b' + escapeRegex(chosen) + '\\b');
      if (!blankRegex.test(sentence)) continue;
      const blankSentence = sentence.replace(blankRegex, '_____');

      // Pick 3 distractors from the keyword pool (excluding the answer itself).
      const distractorPool = keywordPool.filter((k) => k !== chosenKey);
      const distractors = shuffleArray(distractorPool).slice(0, 3).map(titleCase);
      if (distractors.length < 3) continue; // safety net for tiny documents

      usedKeywords.add(chosenKey);

      // Pre-roll a true/false variant so toggling modes is instant.
      const tfIsTrue = Math.random() < 0.5;
      const tfWord = tfIsTrue ? titleCase(chosenKey) : distractors[0];
      const tfStatement = blankSentence.replace('_____', tfWord);

      questions.push({
        id: 'q' + questions.length + '_' + Date.now(),
        blankSentence: blankSentence,
        correctAnswer: titleCase(chosenKey),
        distractors: distractors,
        tf: { statement: tfStatement, answer: tfIsTrue, word: tfWord }
      });
    }

    if (!questions.length) {
      throw new Error('Could not extract enough clear statements from this document to build questions.');
    }
    return questions;
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ----------------------------------------------------------------------
     5. GENERATE BUTTON — kicks off the (simulated) processing + build
     -------------------------------------------------------------------- */
  generateBtn.addEventListener('click', () => {
    if (!state.rawText) return;
    const count = parseInt(questionCount.value, 10);

    uploadPanel.hidden = true;
    loadingPanel.hidden = false;
    loadingText.textContent = 'Scanning text for key ideas…';

    // A short artificial delay gives the "AI-like processing" loading
    // animation somewhere to live, even though generation itself is fast.
    setTimeout(() => {
      try {
        const questions = generateQuestions(state.rawText, count);
        state.questions = questions;
        state.submitted = false;

        loadingPanel.hidden = true;
        quizPanel.hidden = false;
        resultsPanel.hidden = true;

        quizSubtitle.textContent =
          questions.length + ' question' + (questions.length === 1 ? '' : 's') +
          ' generated from your document. Answer them all, then submit for your score.';

        renderQuiz();
        startTimer(questions.length);
      } catch (err) {
        loadingPanel.hidden = true;
        uploadPanel.hidden = false;
        showUploadError(err.message || 'Something went wrong generating the quiz.');
      }
    }, 700);
  });

  /* ----------------------------------------------------------------------
     6. QUIZ RENDERING
     -------------------------------------------------------------------- */
  function renderQuiz() {
    quizForm.innerHTML = '';
    submitBtn.disabled = false;
    submitBtn.hidden = false;

    state.questions.forEach((q, idx) => {
      quizForm.appendChild(buildQuestionCard(q, idx));
    });
  }

  function buildQuestionCard(q, idx) {
    const card = document.createElement('div');
    card.className = 'question-card';
    card.dataset.qid = q.id;

    const indexEl = document.createElement('div');
    indexEl.className = 'question-index';
    indexEl.textContent = 'Question ' + (idx + 1) + ' of ' + state.questions.length;
    card.appendChild(indexEl);

    const textEl = document.createElement('div');
    textEl.className = 'question-text';

    const optionList = document.createElement('div');
    optionList.className = 'option-list';

    if (state.mode === 'mcq') {
      textEl.textContent = q.blankSentence;

      // Roll (or re-use) the shuffled option order for this render pass.
      if (!q._renderOptions) {
        const opts = shuffleArray([q.correctAnswer].concat(q.distractors));
        q._renderOptions = opts;
        q._renderCorrectIndex = opts.indexOf(q.correctAnswer);
      }

      q._renderOptions.forEach((optionText, i) => {
        optionList.appendChild(buildOption(q.id, String(i), optionText));
      });
    } else {
      // True/False mode: show the fully-formed statement with the
      // substituted word highlighted, then True/False radio options.
      textEl.innerHTML = '';
      const words = q.tf.statement.split(q.tf.word);
      textEl.append(document.createTextNode((words[0] || '') ));
      const markEl = document.createElement('mark');
      markEl.textContent = q.tf.word;
      textEl.appendChild(markEl);
      textEl.append(document.createTextNode(words.slice(1).join(q.tf.word)));

      optionList.appendChild(buildOption(q.id, 'true', 'True'));
      optionList.appendChild(buildOption(q.id, 'false', 'False'));
    }

    card.appendChild(textEl);
    card.appendChild(optionList);
    return card;
  }

  function buildOption(qid, value, label) {
    const wrapper = document.createElement('label');
    wrapper.className = 'option';

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'q-' + qid;
    input.value = value;

    const span = document.createElement('span');
    span.textContent = label;

    wrapper.appendChild(input);
    wrapper.appendChild(span);
    return wrapper;
  }

  /* ----------------------------------------------------------------------
     7. SHUFFLE
     -------------------------------------------------------------------- */
  shuffleBtn.addEventListener('click', () => {
    if (state.submitted) return;
    state.questions = shuffleArray(state.questions);
    // Force fresh option order / T-F rolls on next render.
    state.questions.forEach((q) => {
      delete q._renderOptions;
      delete q._renderCorrectIndex;
      const tfIsTrue = Math.random() < 0.5;
      const tfWord = tfIsTrue ? q.correctAnswer : q.distractors[0];
      q.tf = { statement: q.blankSentence.replace('_____', tfWord), answer: tfIsTrue, word: tfWord };
    });
    renderQuiz();
  });

  /* ----------------------------------------------------------------------
     8. TIMER
     -------------------------------------------------------------------- */
  function startTimer(questionTotal) {
    stopTimer();
    state.secondsLeft = Math.min(1200, Math.max(120, questionTotal * 45));
    updateTimerDisplay();
    state.timerId = setInterval(() => {
      state.secondsLeft--;
      updateTimerDisplay();
      if (state.secondsLeft <= 0) {
        stopTimer();
        if (!state.submitted) handleSubmit();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) clearInterval(state.timerId);
    state.timerId = null;
  }

  function updateTimerDisplay() {
    const m = Math.floor(state.secondsLeft / 60);
    const s = state.secondsLeft % 60;
    timerDisplay.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    timerDisplay.classList.toggle('is-low', state.secondsLeft <= 30);
  }

  /* ----------------------------------------------------------------------
     9. SUBMIT + SCORING
     -------------------------------------------------------------------- */
  submitBtn.addEventListener('click', () => handleSubmit());

  function handleSubmit() {
    if (state.submitted) return;
    state.submitted = true;
    stopTimer();
    submitBtn.disabled = true;

    let correctCount = 0;
    const breakdown = [];

    state.questions.forEach((q) => {
      const selected = quizForm.querySelector('input[name="q-' + q.id + '"]:checked');
      const selectedValue = selected ? selected.value : null;
      let isCorrect = false;
      let userAnswerLabel = '(no answer)';
      let correctAnswerLabel;

      if (state.mode === 'mcq') {
        correctAnswerLabel = q.correctAnswer;
        if (selectedValue !== null) {
          userAnswerLabel = q._renderOptions[parseInt(selectedValue, 10)];
        }
        isCorrect = selectedValue !== null && parseInt(selectedValue, 10) === q._renderCorrectIndex;
        markOptions(q.id, String(q._renderCorrectIndex), selectedValue);
      } else {
        correctAnswerLabel = q.tf.answer ? 'True' : 'False';
        if (selectedValue !== null) userAnswerLabel = selectedValue === 'true' ? 'True' : 'False';
        isCorrect = selectedValue === String(q.tf.answer);
        markOptions(q.id, String(q.tf.answer), selectedValue);
      }

      if (isCorrect) correctCount++;
      breakdown.push({
        prompt: state.mode === 'mcq' ? q.blankSentence : q.tf.statement,
        correctAnswerLabel, userAnswerLabel, isCorrect
      });
    });

    disableAllInputs();
    renderResults(correctCount, state.questions.length, breakdown);
  }

  /** Add correct/incorrect highlight classes to the option a user picked. */
  function markOptions(qid, correctValue, selectedValue) {
    const inputs = quizForm.querySelectorAll('input[name="q-' + qid + '"]');
    inputs.forEach((input) => {
      const optionEl = input.closest('.option');
      optionEl.classList.add('is-disabled');
      if (input.value === correctValue) optionEl.classList.add('is-correct');
      else if (input.value === selectedValue) optionEl.classList.add('is-incorrect');
    });
  }

  function disableAllInputs() {
    quizForm.querySelectorAll('input[type="radio"]').forEach((el) => (el.disabled = true));
  }

  /* ----------------------------------------------------------------------
     10. RESULTS PANEL
     -------------------------------------------------------------------- */
  function renderResults(correct, total, breakdown) {
    const pct = Math.round((correct / total) * 100);
    scorePercent.textContent = pct + '%';
    scoreFraction.textContent = correct + ' of ' + total + ' correct';
    scorePraise.textContent =
      pct === 100 ? 'Perfect score — the document has no secrets left.' :
      pct >= 80   ? 'Strong grasp of the material.' :
      pct >= 50   ? 'Decent start — worth a re-read.' :
                    'Give the document another pass and try again.';

    reviewList.innerHTML = '';
    breakdown.forEach((item, i) => {
      const el = document.createElement('div');
      el.className = 'review-item';
      el.innerHTML =
        '<div class="question-text">' + (i + 1) + '. ' + escapeHtml(item.prompt) + '</div>' +
        '<div class="review-row ' + (item.isCorrect ? 'correct' : 'incorrect') + '">' +
          '<span class="label">Your answer</span><span class="value">' + escapeHtml(item.userAnswerLabel) + '</span>' +
        '</div>' +
        (item.isCorrect ? '' :
          '<div class="review-row correct"><span class="label">Correct</span><span class="value">' + escapeHtml(item.correctAnswerLabel) + '</span></div>');
      reviewList.appendChild(el);
    });

    resultsPanel.hidden = false;
    resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Stash for the text-export button.
    state._lastBreakdown = breakdown;
    state._lastScore = { correct, total, pct };
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* ----------------------------------------------------------------------
     11. DOWNLOADS
     -------------------------------------------------------------------- */
  downloadTxtBtn.addEventListener('click', () => {
    if (!state._lastBreakdown) return;
    const { correct, total, pct } = state._lastScore;
    let out = 'QUIZMARKER — QUIZ RESULTS\n';
    out += 'Generated: ' + new Date().toLocaleString() + '\n';
    out += 'Score: ' + pct + '% (' + correct + '/' + total + ')\n';
    out += '----------------------------------------\n\n';
    state._lastBreakdown.forEach((item, i) => {
      out += (i + 1) + '. ' + item.prompt + '\n';
      out += '   Your answer: ' + item.userAnswerLabel + (item.isCorrect ? '  [correct]' : '  [incorrect]') + '\n';
      if (!item.isCorrect) out += '   Correct answer: ' + item.correctAnswerLabel + '\n';
      out += '\n';
    });

    const blob = new Blob([out], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quizmarker-results.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  downloadPdfBtn.addEventListener('click', () => {
    // Simplest reliable cross-browser client-only path to a PDF:
    // the browser's own print dialog offers "Save as PDF".
    window.print();
  });

  /* ----------------------------------------------------------------------
     12. RESET / START OVER
     -------------------------------------------------------------------- */
  resetBtn.addEventListener('click', resetApp);
  tryAgainBtn.addEventListener('click', resetApp);

  function resetApp() {
    stopTimer();
    state.rawText = '';
    state.questions = [];
    state.submitted = false;
    state._lastBreakdown = null;

    fileInput.value = '';
    fileChip.hidden = true;
    clearUploadError();
    generateBtn.disabled = true;

    quizForm.innerHTML = '';
    reviewList.innerHTML = '';

    uploadPanel.hidden = false;
    loadingPanel.hidden = true;
    quizPanel.hidden = true;
    resultsPanel.hidden = true;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
})();
