// --- State Variables ---
let selectedQuestions = [];
let currentQuestionIndex = 0;
let score = 0;
let hintsLeft = 3;
let readingTimerInterval;
let readingTimeSeconds = 0;
let currentPassageWordCount = 0;
let currentWPM = 0;
let missedQuestions = [];
let userSelectedIndex = null;
let quizData = null; 

// --- Initialize Setup Screen ---
function initQuizSelector() {
    const selector = document.getElementById('quiz-selector');
    if (!selector) return;
    
    selector.innerHTML = '';
    
    // ดึงรายชื่อจาก data.js
    for (const key in allQuizzes) {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = allQuizzes[key].quiz_title;
        selector.appendChild(option);
    }

    selector.addEventListener('change', (e) => {
        loadQuizSetup(e.target.value);
    });

    // โหลดชุดแรก
    const firstKey = Object.keys(allQuizzes)[0];
    loadQuizSetup(firstKey);
    updateDashboard();
}

function updateDashboard() {
    const validWords = parseInt(localStorage.getItem('ecoQuiz_validWords')) || 0;
    const progressPercent = Math.min((validWords / 5000) * 100, 100);
    
    document.getElementById('dash-word-count').innerText = `${validWords.toLocaleString()} / 5,000`;
    document.getElementById('dash-word-progress').style.width = `${progressPercent}%`;
    
    if (validWords >= 5000) {
        document.getElementById('dash-word-progress').classList.replace('bg-blue-600', 'bg-green-500');
        document.getElementById('dash-word-count').classList.replace('text-blue-600', 'text-green-600');
    }
}

function loadQuizSetup(quizKey) {
    quizData = allQuizzes[quizKey]; 
    
    document.getElementById('quiz-title').innerText = quizData.quiz_title;
    document.getElementById('quiz-desc').innerText = quizData.description;

    const chapterContainer = document.getElementById('chapter-selection');
    chapterContainer.innerHTML = ''; 
    
    // ใช้ Radio Button ให้เลือกทำทีละ 1 บทความ
    quizData.chapters.forEach((ch, index) => {
        const div = document.createElement('div');
        div.innerHTML = `
            <label class="flex items-center space-x-3 cursor-pointer bg-white border border-blue-100 p-3 rounded-xl hover:bg-blue-50 transition shadow-sm">
                <input type="radio" name="selected_passage" value="${ch.chapter_id}" class="w-5 h-5 text-blue-600 focus:ring-blue-500" ${index === 0 ? 'checked' : ''}>
                <div>
                    <span class="block text-gray-800 font-semibold">${ch.chapter_name}</span>
                    <span class="block text-gray-500 text-xs mt-1">ข้อสอบ ${ch.questions ? ch.questions.length : 0} ข้อ</span>
                </div>
            </label>
        `;
        chapterContainer.appendChild(div);
    });
}

initQuizSelector();

// --- Start Reading Logic ---
document.getElementById('start-btn').addEventListener('click', () => {
    const selectedRadio = document.querySelector('input[name="selected_passage"]:checked');
    if (!selectedRadio) return alert("กรุณาเลือกบทความที่ต้องการอ่าน");

    const chapterId = selectedRadio.value;
    const chapterData = quizData.chapters.find(c => c.chapter_id === chapterId);
    
    if (!chapterData || !chapterData.questions || chapterData.questions.length === 0) {
        return alert("ไม่พบข้อมูลคำถามในบทความนี้");
    }

    // เตรียมคำถามของบทความนี้
    // สุ่มสลับข้อสอบก่อน แล้วตัดมาแค่จำนวนที่ต้องการ (เช่น เอามาแค่ 20 ข้อ)
    let maxQuestions = 20; // <--- ปรับจำนวนข้อที่อยากให้ทำต่อบทตรงนี้ได้เลย

    selectedQuestions = chapterData.questions
        .map(q => ({...q, chapter_name: chapterData.chapter_name}))
        .sort(() => 0.5 - Math.random()) // สลับลำดับข้อ
        .slice(0, maxQuestions); // ตัดเอามาแค่ maxQuestions
    score = 0;
    missedQuestions = [];

    document.getElementById('setup-screen').classList.add('hidden-step');

    // ตรวจสอบว่ามีเนื้อเรื่องให้อ่านหรือไม่
    if (chapterData.passage) {
        currentPassageWordCount = chapterData.passage.trim().split(/\s+/).length;
        
        let formattedPassage = `<h3 class="font-bold text-2xl text-blue-800 mb-4 border-b-2 border-blue-100 pb-2">${chapterData.chapter_name}</h3>`;
        formattedPassage += `<p class="mb-6">${chapterData.passage}</p>`;

        document.getElementById('reading-screen').classList.remove('hidden-step');
        document.getElementById('passage-display').innerHTML = formattedPassage;
        document.getElementById('reading-word-count').innerText = currentPassageWordCount;
        
        readingTimeSeconds = 0;
        readingTimerInterval = setInterval(() => {
            readingTimeSeconds++;
            const m = Math.floor(readingTimeSeconds / 60).toString().padStart(2, '0');
            const s = (readingTimeSeconds % 60).toString().padStart(2, '0');
            document.getElementById('reading-timer-text').innerText = `${m}:${s}`;
        }, 1000);
    } else {
        // กรณีเป็นข้อสอบเคมี (ไม่มี Passage) ให้ข้ามไปทำควิซเลย
        currentPassageWordCount = 0;
        document.getElementById('quiz-screen').classList.remove('hidden-step');
        renderQuestion();
    }
});

// --- Finish Reading Logic ---
document.getElementById('finish-reading-btn').addEventListener('click', () => {
    clearInterval(readingTimerInterval);
    
    // คำนวณ WPM (ป้องกันการหาร 0)
    const minutes = readingTimeSeconds / 60;
    currentWPM = minutes > 0 ? Math.round(currentPassageWordCount / minutes) : 0;
    
    document.getElementById('reading-screen').classList.add('hidden-step');
    document.getElementById('quiz-screen').classList.remove('hidden-step');
    
    renderQuestion();
});

// --- Render Interactive Question ---
function renderQuestion() {
    userSelectedIndex = null;
    const q = selectedQuestions[currentQuestionIndex];
    
    document.getElementById('progress-text').innerText = `${currentQuestionIndex + 1} / ${selectedQuestions.length}`;
    
    const qText = document.getElementById('question-text');
    qText.classList.remove('fade-in');
    void qText.offsetWidth; 
    qText.innerText = q.question;
    qText.classList.add('fade-in');
    
    const optionsContainer = document.getElementById('options-container');
    optionsContainer.innerHTML = '';
    
    q.options.forEach((opt, index) => {
        const btn = document.createElement('button');
        btn.className = "option-btn w-full text-left p-4 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 font-medium text-gray-700 fade-in disabled:cursor-not-allowed";
        btn.style.animationDelay = `${index * 0.05}s`;
        btn.innerText = opt;
        btn.onclick = () => selectOption(btn, index);
        optionsContainer.appendChild(btn);
    });

    const hintDisplay = document.getElementById('hint-display');
    hintDisplay.className = "text-sm bg-yellow-50 border border-yellow-200 p-3 rounded-lg text-yellow-800 hidden fade-in";
    hintDisplay.innerText = "";
    
    const nextBtn = document.getElementById('next-btn');
    nextBtn.disabled = true;
    nextBtn.className = "bg-gray-200 text-gray-400 font-bold py-3 px-8 rounded-xl cursor-not-allowed transition";
}

function selectOption(selectedBtn, index) {
    if (userSelectedIndex !== null) return; 

    userSelectedIndex = index;
    const q = selectedQuestions[currentQuestionIndex];
    const isCorrect = (index === q.correct_index);

    const allBtns = document.querySelectorAll('.option-btn');
    allBtns.forEach((btn, i) => {
        btn.disabled = true; 
        btn.classList.remove('hover:bg-gray-50', 'bg-white');
        
        if (i === q.correct_index) {
            btn.classList.add('bg-green-100', 'border-green-500', 'text-green-800', 'shadow-sm');
            btn.innerHTML = `✅ ${btn.innerText}`;
        } else if (i === index && !isCorrect) {
            btn.classList.add('bg-red-100', 'border-red-500', 'text-red-800');
            btn.innerHTML = `❌ ${btn.innerText}`;
        } else {
            btn.classList.add('opacity-40', 'bg-gray-50');
        }
    });

    if (isCorrect) {
        score++;
    } else {
        missedQuestions.push({
            question: q.question,
            userAns: q.options[index],
            correctAns: q.options[q.correct_index],
            explanation: q.explanation
        });
    }

    const hintDisplay = document.getElementById('hint-display');
    hintDisplay.classList.remove('hidden', 'bg-yellow-50', 'border-yellow-200', 'text-yellow-800');
    if (isCorrect) {
        hintDisplay.classList.add('bg-green-50', 'border-green-200', 'text-green-800');
        hintDisplay.innerHTML = `<span class="font-bold text-green-700 text-base">🎉 ถูกต้อง!</span><br><span class="text-green-700 mt-1 block">💡 <b>อธิบายเพิ่ม:</b> ${q.explanation}</span>`;
    } else {
        hintDisplay.classList.add('bg-red-50', 'border-red-200', 'text-red-800');
        hintDisplay.innerHTML = `<span class="font-bold text-red-700 text-base">❌ ตอบผิดครับ!</span><br><span class="text-red-700 mt-1 block">💡 <b>คำอธิบาย:</b> ${q.explanation}</span>`;
    }

    const nextBtn = document.getElementById('next-btn');
    nextBtn.disabled = false;
    nextBtn.className = "bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-xl shadow-md transition transform hover:scale-105";
}

document.getElementById('next-btn').addEventListener('click', () => {
    if (userSelectedIndex === null) return;
    currentQuestionIndex++;
    if (currentQuestionIndex < selectedQuestions.length) {
        renderQuestion();
    } else {
        endQuiz();
    }
});

// --- Hint System ---
document.getElementById('hint-btn').addEventListener('click', () => {
    if (hintsLeft > 0 && userSelectedIndex === null) {
        hintsLeft--;
        document.getElementById('hints-left').innerText = hintsLeft;
        
        const q = selectedQuestions[currentQuestionIndex];
        const display = document.getElementById('hint-display');
        display.innerText = "💡 คำใบ้: " + q.explanation;
        display.classList.remove('hidden');

        if (hintsLeft === 0) {
            document.getElementById('hint-btn').classList.add('opacity-50', 'cursor-not-allowed');
        }
    }
});

// --- End Quiz & Competition Logic ---
function endQuiz() {
    document.getElementById('quiz-screen').classList.add('hidden-step');
    document.getElementById('result-screen').classList.remove('hidden-step');
    
    const total = selectedQuestions.length;
    const percent = Math.round((score / total) * 100);

    // ดันคะแนนและสถิติขึ้น UI
    document.getElementById('correct-count').innerText = score;
    document.getElementById('total-count').innerText = total;
    document.getElementById('percentage-score').innerText = percent;
    document.getElementById('wpm-score').innerText = currentWPM;
    document.getElementById('reading-time-spent').innerText = readingTimeSeconds;

    // ----- ตรวจสอบเกณฑ์การแข่งขัน (Verdict Logic) -----
    const passScore = percent >= 60;
    const passWPM = currentWPM <= 350 && currentWPM > 0; // ต้องมากกว่า 0 ด้วย (ป้องกันบั๊กไม่อ่าน)
    
    const uiScore = document.getElementById('verdict-score');
    const uiWPM = document.getElementById('verdict-wpm');
    const uiFinalMsg = document.getElementById('verdict-final-msg');
    const verdictCard = document.getElementById('verdict-card');
    
    // ตรวจเกณฑ์คะแนน
    if (passScore) {
        uiScore.classList.add('bg-green-50', 'text-green-800');
        uiScore.querySelector('.status-icon').innerText = '✅ ผ่าน';
    } else {
        uiScore.classList.add('bg-red-50', 'text-red-800');
        uiScore.querySelector('.status-icon').innerText = '❌ ตกเกณฑ์';
    }

    // ตรวจเกณฑ์ WPM (ถ้าเป็นโหมดไม่มี Passage ให้ถือว่าผ่าน WPM ไปเลย)
    if (currentPassageWordCount === 0) {
        uiWPM.classList.add('hidden'); 
    } else if (passWPM) {
        uiWPM.classList.add('bg-green-50', 'text-green-800');
        uiWPM.querySelector('.status-icon').innerText = '✅ ผ่าน';
    } else {
        uiWPM.classList.add('bg-red-50', 'text-red-800');
        uiWPM.querySelector('.status-icon').innerText = '❌ เร็วเกินไป (ฟาวล์)';
    }

    // สรุปผลลัพธ์
    const isOverallPass = passScore && (currentPassageWordCount === 0 || passWPM);

    if (isOverallPass) {
        verdictCard.classList.add('border-green-400', 'bg-green-50/50');
        document.getElementById('verdict-title').innerText = "🏆 การตัดสิน: ผ่านเกณฑ์การแข่งขัน!";
        document.getElementById('verdict-title').classList.add('text-green-700');
        
        // **บวกคำสะสมเมื่อผ่านเกณฑ์เท่านั้น!**
        let validWords = parseInt(localStorage.getItem('ecoQuiz_validWords')) || 0;
        validWords += currentPassageWordCount;
        localStorage.setItem('ecoQuiz_validWords', validWords);
        
        uiFinalMsg.classList.add('bg-green-100', 'text-green-800');
        uiFinalMsg.innerText = `ยินดีด้วย! คุณสะสมคำศัพท์เพิ่มได้ ${currentPassageWordCount} คำ ยอดรวมตอนนี้คือ ${validWords.toLocaleString()} คำ`;
        
        triggerConfetti();
    } else {
        verdictCard.classList.add('border-red-400', 'bg-red-50/50');
        document.getElementById('verdict-title').innerText = "⚠️ การตัดสิน: ยังไม่ผ่านเกณฑ์";
        document.getElementById('verdict-title').classList.add('text-red-700');
        
        uiFinalMsg.classList.add('bg-red-100', 'text-red-800');
        if (!passScore && !passWPM) {
            uiFinalMsg.innerText = "คะแนนไม่ถึง 60% และอ่านเร็วเกิน 350 WPM (ไม่นับยอดคำสะสมรอบนี้)";
        } else if (!passScore) {
            uiFinalMsg.innerText = "คุณต้องทำแบบทดสอบให้ได้ 60% ขึ้นไป (ไม่นับยอดคำสะสมรอบนี้)";
        } else {
            uiFinalMsg.innerText = "คุณอ่านเร็วเกิน 350 WPM (Skimming) ถือว่าผิดกติกา (ไม่นับยอดคำสะสมรอบนี้)";
        }
    }

    // Render Missed Questions (Anki-style 3D Flip Card)
    const reviewContainer = document.getElementById('review-container');
    if (missedQuestions.length === 0) {
        reviewContainer.innerHTML = "<div class='bg-green-50 p-4 rounded-xl text-green-700 text-center font-medium'>สุดยอดมากครับ คุณไม่พลาดเลยสักข้อ! 🎉</div>";
    } else {
        reviewContainer.innerHTML = ""; 
        missedQuestions.forEach((mq, idx) => {
            const card = document.createElement('div');
            card.className = "flip-card w-full mb-4"; 
            card.innerHTML = `
                <div class="flip-card-inner">
                    <div class="flip-card-front flex flex-col justify-center">
                        <div class="flex justify-between items-start mb-2">
                            <span class="bg-red-100 text-red-600 px-2 py-1 rounded text-xs font-bold">ทบทวนข้อที่ ${idx + 1}</span>
                            <span class="text-gray-400 text-xs flex items-center gap-1 animate-pulse">🔄 ชี้เพื่อพลิก</span>
                        </div>
                        <p class="font-semibold text-gray-800 text-lg mb-4">${mq.question}</p>
                        <p class="text-sm text-red-500 bg-red-50 p-3 rounded-lg border border-red-100 mt-auto">
                            <span class="font-bold">❌ คุณตอบ:</span> ${mq.userAns}
                        </p>
                    </div>
                    
                    <div class="flip-card-back flex flex-col justify-center">
                        <p class="text-sm text-green-700 bg-green-50 p-3 rounded-lg border border-green-200 mb-3">
                            <span class="font-bold">✅ เฉลยที่ถูกต้อง:</span> ${mq.correctAns}
                        </p>
                        <div class="bg-white/60 p-3 rounded-lg border border-amber-200 text-gray-700 text-sm flex-grow">
                            <span class="font-bold text-amber-600">💡 คำอธิบาย:</span> ${mq.explanation}
                        </div>
                    </div>
                </div>
            `;
            reviewContainer.appendChild(card); 
        });
    }

    // --- Study Streak ---
    let currentStreak = parseInt(localStorage.getItem('ecoQuiz_streak')) || 0;
    let lastDate = localStorage.getItem('ecoQuiz_lastDate');
    let todayDate = new Date();
    todayDate.setHours(0,0,0,0);
    
    if (!lastDate) {
        currentStreak = 1; 
    } else {
        let lastPlay = new Date(lastDate);
        lastPlay.setHours(0,0,0,0);
        let yesterdayDate = new Date(todayDate);
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        
        if (lastPlay.getTime() === yesterdayDate.getTime()) {
            currentStreak++; 
        } else if (lastPlay.getTime() < yesterdayDate.getTime()) {
            currentStreak = 1; 
        }
    }
    
    localStorage.setItem('ecoQuiz_streak', currentStreak);
    localStorage.setItem('ecoQuiz_lastDate', todayDate.toISOString());
    updateStreakBadge('streak-result-badge', currentStreak, true);
}

// --- สคริปต์แชร์คะแนน ---
function shareScore() {
    const percent = document.getElementById('percentage-score').innerText;
    const wpm = document.getElementById('wpm-score').innerText;
    const validWords = parseInt(localStorage.getItem('ecoQuiz_validWords')) || 0;
    
    const isPass = percent >= 60 && wpm <= 350;
    const passText = isPass ? "✅ ผ่านเกณฑ์!" : "❌ ยังไม่ผ่านเกณฑ์";

    const shareText = `🏆 ฝึกซ้อมแข่งอ่านภาษาอังกฤษ\nบทความล่าสุด: ทำได้ ${percent}% | ความเร็ว ${wpm} WPM\nผลตัดสิน: ${passText}\n\n📚 ตอนนี้สะสมคำศัพท์ได้: ${validWords.toLocaleString()} / 5,000 คำ\nมาสู้ไปด้วยกันนะ! 🚀`;
    
    navigator.clipboard.writeText(shareText).then(() => {
        const btn = document.getElementById('share-btn');
        const originalHTML = btn.innerHTML;
        btn.innerHTML = `✅ คัดลอกข้อความสำเร็จ!`;
        btn.classList.replace('bg-blue-500', 'bg-green-500');
        setTimeout(() => {
            btn.innerHTML = originalHTML;
            btn.classList.replace('bg-green-500', 'bg-blue-500');
        }, 3000);
    }).catch(err => {
        alert('ระบบไม่สามารถคัดลอกข้อความได้ครับ');
    });
}

function triggerConfetti() {
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 };

    function randomInRange(min, max) { return Math.random() * (max - min) + min; }

    const interval = setInterval(function() {
        const timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) return clearInterval(interval);

        const particleCount = 50 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { particleCount,
            origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }
        }));
        confetti(Object.assign({}, defaults, { particleCount,
            origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }
        }));
    }, 250);
}

// --- Streak System UI ---
function updateStreakBadge(badgeId, streak, isResultScreen = false) {
    const badge = document.getElementById(badgeId);
    if (!badge || streak <= 0) return;

    let theme = {};
    if (streak >= 15) {
        theme = { bg: "bg-gradient-to-r from-emerald-400 to-teal-500", shadow: "shadow-teal-500/40", fireFilter: "filter: hue-rotate(90deg) brightness(1.2);", text: "ปรมาจารย์!" };
    } else if (streak >= 7) {
        theme = { bg: "bg-gradient-to-r from-blue-500 to-indigo-500", shadow: "shadow-blue-500/40", fireFilter: "filter: hue-rotate(180deg) brightness(1.2);", text: "ร้อนแรงสุดๆ!" };
    } else if (streak >= 3) {
        theme = { bg: "bg-gradient-to-r from-fuchsia-500 to-purple-600", shadow: "shadow-purple-500/40", fireFilter: "filter: hue-rotate(250deg) brightness(1.2);", text: "กำลังมาแรง!" };
    } else {
        theme = { bg: "bg-gradient-to-r from-orange-400 to-red-500", shadow: "shadow-orange-500/40", fireFilter: "", text: "เริ่มต้นได้ดี!" };
    }

    const baseClass = isResultScreen 
        ? "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full font-extrabold shadow-lg transform scale-105 mb-2 transition-all duration-500 text-white w-full sm:w-auto" 
        : "inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full font-extrabold shadow-md transform hover:scale-105 transition-all duration-500 cursor-default text-white";
    
    badge.className = `${baseClass} ${theme.bg} ${theme.shadow}`;
    badge.classList.remove('hidden');
    
    const animation = isResultScreen ? "animate-bounce" : "animate-pulse";
    
    badge.innerHTML = `
        <span class="text-3xl drop-shadow-md ${animation}" style="${theme.fireFilter}">🔥</span> 
        <span class="tracking-wide">Streak: <span class="text-2xl text-yellow-200">${streak}</span> วันติด! 
        <span class="text-sm font-normal opacity-90 ml-1 hidden sm:inline">(${theme.text})</span></span>
    `;
}

function initStreak() {
    let streak = parseInt(localStorage.getItem('ecoQuiz_streak')) || 0;
    let lastDate = localStorage.getItem('ecoQuiz_lastDate');
    let today = new Date();
    today.setHours(0,0,0,0);
    
    if (lastDate) {
        let lastPlay = new Date(lastDate);
        lastPlay.setHours(0,0,0,0);
        let yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        if (lastPlay.getTime() < yesterday.getTime()) {
            streak = 0; 
            localStorage.setItem('ecoQuiz_streak', 0);
        }
    }
    updateStreakBadge('streak-setup-badge', streak, false);
}