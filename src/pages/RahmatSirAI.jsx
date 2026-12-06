
import React, { useCallback, useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, model, lessonModel } from "../firebase";

/* =========================
   HELPER FUNCTIONS
========================= */

function cleanText(value = "") {
  return String(value)
    .replace(/\s+/g, " ")
    .replace(/\b(\w+)(\s+\1\b)+/gi, "$1")
    .trim();
}

function extractJSON(text) {
  if (!text) {
    throw new Error("AI se khaali response mila.");
  }

  let cleaned = String(text)
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .replace(/^\uFEFF/, "")
    .trim();

  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");

  if (first === -1 || last <= first) {
    throw new Error("AI ne valid JSON format mein lesson nahi diya.");
  }

  cleaned = cleaned.slice(first, last + 1);

  // Trailing commas remove karein
  cleaned = cleaned.replace(/,\s*([}\]])/g, "$1");

  try {
    const data = JSON.parse(cleaned);

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Lesson ka JSON structure sahi nahi hai.");
    }

    return data;
  } catch (error) {
    console.error("AI Raw JSON:", cleaned);
    console.error("JSON Parse Error:", error);

    throw new Error(
      "AI ka lesson format sahi nahi mila. Dobara Generate karein."
    );
  }
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function validImageUrl(value) {
  if (!value || typeof value !== "string") return "";

  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? value : "";
  } catch {
    return "";
  }
}

/* =========================
   SMART BOARD VISUAL
========================= */

function Diagram({ type = "flow", labels = [] }) {
  const items = safeArray(labels).slice(0, 6);
  const names = items.length ? items : ["Concept", "Process", "Result"];

  if (type === "cycle") {
    const cycleNames = names.slice(0, 4);

    return (
      <svg viewBox="0 0 600 350" className="rs-diagram">
        <circle
          cx="300"
          cy="175"
          r="112"
          fill="none"
          stroke="#d6a94b"
          strokeWidth="7"
          strokeDasharray="13 9"
        />

        {cycleNames.map((name, i) => {
          const angle =
            (i * Math.PI * 2) / cycleNames.length - Math.PI / 2;

          const x = 300 + Math.cos(angle) * 112;
          const y = 175 + Math.sin(angle) * 112;

          return (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r="48"
                fill={i % 2 ? "#fff0ce" : "#e1f3e7"}
                stroke={i % 2 ? "#d6a94b" : "#167346"}
                strokeWidth="3"
              />
              <text
                x={x}
                y={y + 5}
                textAnchor="middle"
                fontSize="14"
                fontWeight="bold"
                fill="#174c32"
              >
                {String(name).slice(0, 15)}
              </text>
            </g>
          );
        })}

        <text
          x="300"
          y="181"
          textAnchor="middle"
          fontSize="21"
          fontWeight="bold"
          fill="#17623d"
        >
          Cycle
        </text>
      </svg>
    );
  }

  if (type === "comparison") {
    return (
      <svg viewBox="0 0 600 310" className="rs-diagram">
        <rect
          x="20"
          y="25"
          width="265"
          height="255"
          rx="20"
          fill="#e8f5ec"
          stroke="#167346"
          strokeWidth="4"
        />
        <rect
          x="315"
          y="25"
          width="265"
          height="255"
          rx="20"
          fill="#fff3d7"
          stroke="#d6a94b"
          strokeWidth="4"
        />

        <text
          x="152"
          y="68"
          textAnchor="middle"
          fontSize="19"
          fontWeight="bold"
          fill="#17623d"
        >
          {String(names[0]).slice(0, 20)}
        </text>

        <text
          x="447"
          y="68"
          textAnchor="middle"
          fontSize="19"
          fontWeight="bold"
          fill="#94650d"
        >
          {String(names[1] || "Comparison").slice(0, 20)}
        </text>

        {names.slice(2, 6).map((item, i) => (
          <text
            key={i}
            x={i % 2 === 0 ? 152 : 447}
            y={115 + Math.floor(i / 2) * 65}
            textAnchor="middle"
            fontSize="15"
            fill="#26382d"
          >
            {String(item).slice(0, 25)}
          </text>
        ))}
      </svg>
    );
  }

  if (type === "chemistry") {
    return (
      <svg viewBox="0 0 600 320" className="rs-diagram">
        <circle
          cx="150"
          cy="130"
          r="58"
          fill="#d9edff"
          stroke="#2675ad"
          strokeWidth="4"
        />
        <circle
          cx="450"
          cy="130"
          r="58"
          fill="#ffe6df"
          stroke="#c85a42"
          strokeWidth="4"
        />

        <path
          d="M215 130 L385 130"
          stroke="#d6a94b"
          strokeWidth="7"
        />
        <path
          d="M365 112 L385 130 L365 148"
          fill="none"
          stroke="#d6a94b"
          strokeWidth="7"
        />

        <text
          x="150"
          y="137"
          textAnchor="middle"
          fontSize="23"
          fill="#174c75"
          fontWeight="bold"
        >
          {String(names[0] || "A").slice(0, 12)}
        </text>

        <text
          x="450"
          y="137"
          textAnchor="middle"
          fontSize="23"
          fill="#8e3c2a"
          fontWeight="bold"
        >
          {String(names[1] || "B").slice(0, 12)}
        </text>

        <text
          x="300"
          y="230"
          textAnchor="middle"
          fontSize="17"
          fill="#26382d"
        >
          {String(names[2] || "Chemical reaction").slice(0, 40)}
        </text>
      </svg>
    );
  }

  if (type === "pyramid") {
    return (
      <svg viewBox="0 0 600 340" className="rs-diagram">
        <polygon
          points="300,20 80,300 520,300"
          fill="#e7f4ec"
          stroke="#167346"
          strokeWidth="4"
        />
        <path d="M190 160 L410 160" stroke="#167346" strokeWidth="3" />
        <path d="M135 230 L465 230" stroke="#167346" strokeWidth="3" />

        {names.slice(0, 3).map((name, i) => (
          <text
            key={i}
            x="300"
            y={[125, 205, 275][i]}
            textAnchor="middle"
            fontSize="17"
            fontWeight="bold"
            fill="#174c32"
          >
            {String(name).slice(0, 24)}
          </text>
        ))}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 600 350" className="rs-diagram">
      {names.slice(0, 4).map((name, i) => (
        <g key={i}>
          <rect
            x="125"
            y={12 + i * 80}
            width="350"
            height="58"
            rx="14"
            fill={i % 2 ? "#fff2d5" : "#e5f4e9"}
            stroke={i % 2 ? "#d6a94b" : "#167346"}
            strokeWidth="3"
          />

          <text
            x="300"
            y={48 + i * 80}
            textAnchor="middle"
            fontSize="17"
            fontWeight="bold"
            fill="#174c32"
          >
            {String(name).slice(0, 34)}
          </text>

          {i < Math.min(names.length, 4) - 1 && (
            <path
              d={`M300 ${70 + i * 80} L300 ${90 + i * 80}`}
              stroke="#d6a94b"
              strokeWidth="5"
            />
          )}
        </g>
      ))}
    </svg>
  );
}

/* =========================
   MAIN COMPONENT
========================= */

export default function RahmatSirAI({ student, onBack }) {
  const [teacher, setTeacher] = useState({
    name: "Rahmat Sir",
    photoURL: ""
  });

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [teachingMode, setTeachingMode] = useState(false);

  const [lessonTitle, setLessonTitle] = useState("");
  const [slides, setSlides] = useState([]);
  const [slideIndex, setSlideIndex] = useState(0);

  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);

  const [autoPlay, setAutoPlay] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [liveCaption, setLiveCaption] = useState("");
  const [uploadedVisual, setUploadedVisual] = useState("");
  const [notice, setNotice] = useState("");

  const [quiz, setQuiz] = useState([]);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizScore, setQuizScore] = useState(null);

  const [showSummary, setShowSummary] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const boardRef = useRef(null);
  const autoTimerRef = useRef(null);
  const autoStartedSlideRef = useRef(-1);
  const recognitionRef = useRef(null);
  const autoPlayRef = useRef(false);
  const speechRunRef = useRef(0);

  const currentSlide = slides[slideIndex] || null;

  /* =========================
     TEACHER PHOTO SETTINGS
  ========================= */

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "aiTeacherSettings", "main"),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();

          setTeacher({
            name: data.name || "Rahmat Sir",
            photoURL: data.photoURL || data.photo || ""
          });
        }
      },
      (error) => {
        console.error("Teacher settings error:", error);
      }
    );

    return () => unsubscribe();
  }, []);

  /* =========================
     BROWSER VOICES
  ========================= */

  useEffect(() => {
    const loadVoices = () => {
      const available = window.speechSynthesis?.getVoices?.() || [];
      setVoices(available);

      if (available.length && !selectedVoice) {
        const hindi = available.filter((voice) => /^hi/i.test(voice.lang));
        const maleHint = /(male|rahul|hemant|madhur)/i;

        const preferred =
          hindi.find((voice) => maleHint.test(voice.name)) ||
          hindi[0] ||
          available.find((voice) => /en-IN/i.test(voice.lang)) ||
          available[0];

        if (preferred) setSelectedVoice(preferred.name);
      }
    };

    loadVoices();

    window.speechSynthesis?.addEventListener?.(
      "voiceschanged",
      loadVoices
    );

    return () => {
      window.speechSynthesis?.removeEventListener?.(
        "voiceschanged",
        loadVoices
      );
      window.speechSynthesis?.cancel?.();
    };
  }, [selectedVoice]);

  const getSelectedVoice = useCallback(() => {
    const all = window.speechSynthesis?.getVoices?.() || [];
    return all.find((voice) => voice.name === selectedVoice) || null;
  }, [selectedVoice]);

  /* =========================
     SPEECH ENGINE
  ========================= */

  const stopSpeech = useCallback(() => {
    speechRunRef.current += 1;
    window.speechSynthesis?.cancel?.();
    setSpeaking(false);
    setPaused(false);
    setLiveCaption("");
  }, []);

  const speakChunks = useCallback(
    (text, onComplete) => {
      if (!text || !window.speechSynthesis) {
        setSpeaking(false);
        onComplete?.();
        return;
      }

      window.speechSynthesis.cancel();

      const runId = ++speechRunRef.current;
      const normalized = cleanText(text);

      const chunks = normalized
        .split(/(?<=[.!?।])\s+/)
        .map((part) => part.trim())
        .filter(Boolean);

      let index = 0;

      const speakNext = () => {
        if (runId !== speechRunRef.current) return;

        if (index >= chunks.length) {
          setSpeaking(false);
          setPaused(false);
          setLiveCaption("");
          onComplete?.();
          return;
        }

        const part = chunks[index];
        const utterance = new SpeechSynthesisUtterance(part);
        const voice = getSelectedVoice();

        if (voice) utterance.voice = voice;

        utterance.lang = voice?.lang || "hi-IN";
        utterance.rate = 1.08;
        utterance.pitch = 0.95;

        utterance.onstart = () => {
          if (runId !== speechRunRef.current) return;
          setSpeaking(true);
          setPaused(false);
          setLiveCaption(part);
        };

        utterance.onend = () => {
          if (runId !== speechRunRef.current) return;
          index += 1;
          speakNext();
        };

        utterance.onerror = (event) => {
          if (runId !== speechRunRef.current) return;

          if (
            event.error === "canceled" ||
            event.error === "interrupted"
          ) {
            return;
          }

          index += 1;
          speakNext();
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNext();
    },
    [getSelectedVoice]
  );

  const pauseSpeech = () => {
    if (window.speechSynthesis?.speaking) {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  };

  const resumeSpeech = () => {
    if (window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    }
  };

  const buildSlideNarration = (slide) => {
    if (!slide) return "";

    return cleanText(
      [
        slide.title,
        slide.narration,
        slide.explanation,
        slide.visualExplanation,
        slide.example ? `Example: ${slide.example}` : "",
        slide.formula ? `Formula: ${slide.formula}` : ""
      ]
        .filter(Boolean)
        .join(". ")
    );
  };

  const playCurrentSlide = () => {
    if (!currentSlide) return;
    speakChunks(buildSlideNarration(currentSlide));
  };

  /* =========================
     AI AUTOMATIC CLASS
  ========================= */

  useEffect(() => {
    autoPlayRef.current = autoPlay;
  }, [autoPlay]);

  useEffect(() => {
    if (!autoPlay || !slides.length) return;
    if (autoStartedSlideRef.current === slideIndex) return;

    autoStartedSlideRef.current = slideIndex;

    const slide = slides[slideIndex];
    const narration = buildSlideNarration(slide);

    speakChunks(narration, () => {
      if (!autoPlayRef.current) return;

      const duration = Math.max(
        1,
        Math.min(20, Number(slide?.durationSeconds) || 4)
      );

      autoTimerRef.current = setTimeout(() => {
        if (!autoPlayRef.current) return;

        setSlideIndex((old) => {
          if (old >= slides.length - 1) {
            setAutoPlay(false);
            return old;
          }

          return old + 1;
        });
      }, duration * 1000);
    });

    return () => clearTimeout(autoTimerRef.current);
  }, [autoPlay, slideIndex, slides, speakChunks]);

  useEffect(() => {
    return () => {
      clearTimeout(autoTimerRef.current);
      window.speechSynthesis?.cancel?.();
      recognitionRef.current?.stop?.();
    };
  }, []);

  const startAutoPlay = () => {
    if (!slides.length) return;

    stopSpeech();
    clearTimeout(autoTimerRef.current);
    autoStartedSlideRef.current = -1;
    setAutoPlay(true);
  };

  const stopAutoPlay = () => {
    setAutoPlay(false);
    clearTimeout(autoTimerRef.current);
    stopSpeech();
  };

  const moveSlide = (direction) => {
    stopSpeech();
    clearTimeout(autoTimerRef.current);
    autoStartedSlideRef.current = -1;
    setAutoPlay(false);

    setSlideIndex((old) =>
      Math.max(0, Math.min(slides.length - 1, old + direction))
    );
  };

  /* =========================
     AI CHAT
  ========================= */

  const askAI = async (customQuestion) => {
    const text = cleanText(customQuestion || question);

    if (!text || sending) return;

    setQuestion("");
    setSending(true);
    setNotice("");

    setMessages((old) => [...old, { role: "user", text }]);

    try {
      const prompt = `
You are ${teacher.name}, a friendly and excellent Indian school teacher.

Student name: ${student?.name || "Student"}
Student class: ${student?.className || "Not specified"}

Answer in simple Hindi/Hinglish suitable for an Indian school student.
Explain step by step with examples.
Use clear headings and short paragraphs.
Avoid repeating phrases.

Question: ${text}
`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const answer = response.text();

      setMessages((old) => [
        ...old,
        { role: "assistant", text: answer }
      ]);
    } catch (error) {
      console.error("AI chat error:", error);

      setMessages((old) => [
        ...old,
        {
          role: "assistant",
          text: `Maaf kijiye, AI response nahi aa paaya. Error: ${
            error.message || "Unknown error"
          }`
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  /* =========================
     COMPLETE LESSON GENERATION
  ========================= */

  const generateLesson = async (customTopic) => {
    const topic = cleanText(customTopic || question);

    if (!topic || sending) return;

    setSending(true);
    setNotice("Rahmat Sir aapka complete lesson taiyar kar rahe hain...");
    setTeachingMode(true);

    setQuiz([]);
    setQuizAnswers({});
    setQuizScore(null);
    setShowSummary(false);

    stopSpeech();
    setAutoPlay(false);
    clearTimeout(autoTimerRef.current);

    try {
      const prompt = `
You are Rahmat Sir, an outstanding Indian school teacher.
You teach visually like a real classroom teacher using a smart board.

Student class: ${student?.className || "School"}
Topic: ${topic}

Create a complete, attractive, accurate school-level lesson.

Return ONLY valid JSON. Do not use markdown or code fences.
Do not add comments or trailing commas.
Use double quotes for every JSON key and string.
Make sure the complete response is valid JSON.

Use this structure:

{
 "title":"Lesson title",
 "summary":"Complete short summary",
 "slides":[
  {
   "title":"Slide heading",
   "explanation":"Clear detailed explanation in simple Hindi/Hinglish",
   "narration":"Natural teacher speech. Explain as if teaching students face to face.",
   "visualExplanation":"Explain what students should observe in the board diagram or image.",
   "example":"Real-life example",
   "formula":"Formula or empty string",
   "visualType":"flow",
   "visualLabels":["Label 1","Label 2","Label 3"],
   "visualDescription":"Describe the visual that should appear on the smart board",
   "visualSearchTerm":"Short name of the educational picture, or empty string",
   "imageUrl":"",
   "caption":"Important point",
   "durationSeconds":5
  }
 ],
 "quiz":[
  {
   "question":"Question",
   "options":["A","B","C","D"],
   "answer":0,
   "explanation":"Explain why this answer is correct"
  }
 ]
}

IMPORTANT TEACHING RULES:

1. Create 7 to 9 meaningful slides.
2. Begin with a friendly introduction.
3. Explain concepts in a logical sequence.
4. Use simple Hindi/Hinglish suitable for the student's class.
5. Teach using real-life examples.
6. For Science, explain diagrams, body parts, machines, experiments and processes.
7. For Biology, explain organs, cells, plants and systems with labelled visuals.
8. For Physics, explain forces, circuits, motion and experiments visually.
9. For Chemistry, explain atoms, molecules, reactions and structures.
10. For Maths, show formulas and solve examples step by step.
11. For History, Geography, Politics and Economics, use timelines, maps, charts and comparison visuals where suitable.
12. Use visualType only from: flow, cycle, comparison, chemistry, pyramid.
13. visualLabels must contain 3 to 6 short labels.
14. visualExplanation must explain the visual in teacher-style language.
15. narration should sound like a teacher speaking directly to students.
16. Use phrases naturally such as "Bachcho, board par dekhiye" and "Ab is diagram ko samajhte hain".
17. Never claim an image is displayed if no image is actually available.
18. imageUrl must be empty unless you know a genuine, direct, publicly accessible educational image URL.
19. Do not invent image URLs.
20. durationSeconds should be decided according to the amount of explanation, usually 3 to 12 seconds after narration.
21. Make 5 quiz questions.
22. Every quiz answer must be a number from 0 to 3.
23. End with a recap and encouragement.
24. Do not repeat the same explanation.
25. Keep all facts accurate for the student's class.
`;

      // IMPORTANT: Lesson generation uses JSON-specific model
      const result = await lessonModel.generateContent(prompt);
      const response = await result.response;
      const data = extractJSON(response.text());

      const generatedSlides = safeArray(data.slides)
        .filter((slide) => slide && slide.title)
        .map((slide) => ({
          ...slide,
          visualLabels: safeArray(slide.visualLabels),
          imageUrl: validImageUrl(slide.imageUrl),
          durationSeconds: Math.max(
            1,
            Math.min(20, Number(slide.durationSeconds) || 4)
          )
        }));

      if (!generatedSlides.length) {
        throw new Error("AI ne slides generate nahi ki. Dobara try karein.");
      }

      setLessonTitle(data.title || topic);
      setSlides(generatedSlides);
      setSlideIndex(0);
      setQuiz(safeArray(data.quiz));
      setQuizAnswers({});
      setQuizScore(null);
      setNotice("Lesson taiyar hai! Ab Start Automatic Class dabayein.");

      autoStartedSlideRef.current = -1;
    } catch (error) {
      console.error("Lesson generation error:", error);

      setNotice(
        `Lesson generate nahi ho paaya: ${
          error.message || "Unknown error"
        }. Dobara try karein.`
      );
    } finally {
      setSending(false);
    }
  };

  /* =========================
     QUIZ
  ========================= */

  const submitQuiz = () => {
    let score = 0;

    quiz.forEach((item, index) => {
      if (Number(quizAnswers[index]) === Number(item.answer)) {
        score += 1;
      }
    });

    setQuizScore(score);
  };

  /* =========================
     VOICE QUESTION
  ========================= */

  const startVoiceQuestion = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setNotice("Aapke browser mein voice input supported nahi hai.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "hi-IN";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || "";
      setQuestion(spoken);
    };

    recognition.onerror = (event) => {
      setNotice(`Voice input error: ${event.error}`);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (error) {
      setNotice("Voice input dobara shuru karne ki koshish karein.");
    }
  };

  /* =========================
     STUDENT IMAGE UPLOAD
  ========================= */

  const handleVisualUpload = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setNotice("Sirf image file upload karein.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setNotice("Image 8 MB se chhoti honi chahiye.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setUploadedVisual(reader.result);
      setNotice("Aapki image smart board par add ho gayi.");
    };

    reader.onerror = () => {
      setNotice("Image upload nahi ho paayi.");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  /* =========================
     DOWNLOAD NOTES
  ========================= */

  const downloadNotes = () => {
    const content = [
      lessonTitle,
      "",
      ...slides.map((slide, index) =>
        [
          `Slide ${index + 1}: ${slide.title}`,
          slide.explanation || "",
          slide.visualExplanation
            ? `Visual: ${slide.visualExplanation}`
            : "",
          slide.example ? `Example: ${slide.example}` : "",
          slide.formula ? `Formula: ${slide.formula}` : "",
          slide.caption ? `Important: ${slide.caption}` : "",
          ""
        ].join("\n")
      )
    ].join("\n");

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `${(lessonTitle || "Rahmat-Sir-Lesson")
      .replace(/[^\w-]/g, "_")}.txt`;

    anchor.click();
    URL.revokeObjectURL(url);
  };

  /* =========================
     FULLSCREEN
  ========================= */

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await boardRef.current?.requestFullscreen?.();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
  };

  /* =========================
     STYLES
  ========================= */

  const styles = `
    .rs-app {
      min-height:100vh;
      padding:20px;
      color:#f8f7ef;
      background:
        radial-gradient(circle at top left,rgba(44,120,76,.35),transparent 35%),
        linear-gradient(135deg,#071f16,#0d3827 55%,#071d16);
      font-family:Arial,sans-serif;
      box-sizing:border-box;
    }

    .rs-app * { box-sizing:border-box; }

    .rs-header {
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:14px;
      margin-bottom:20px;
      border-bottom:1px solid rgba(222,184,94,.35);
      padding-bottom:16px;
    }

    .rs-brand {
      display:flex;
      align-items:center;
      gap:13px;
    }

    .rs-brand img {
      width:62px;
      height:62px;
      object-fit:cover;
      border-radius:50%;
      border:3px solid #d6a94b;
    }

    .rs-brand h2 {
      margin:0;
      color:#f0ca70;
      font-size:22px;
    }

    .rs-brand small { color:#d6e5da; }

    .rs-btn {
      border:1px solid #d6a94b;
      color:#fff;
      background:#17623d;
      padding:10px 15px;
      border-radius:10px;
      cursor:pointer;
      font-weight:600;
      transition:.2s;
    }

    .rs-btn:hover {
      background:#21834f;
      transform:translateY(-1px);
    }

    .rs-btn:disabled {
      opacity:.45;
      cursor:not-allowed;
      transform:none;
    }

    .rs-btn.gold {
      background:#d6a94b;
      color:#183521;
    }

    .rs-btn.dark { background:#102d20; }

    .rs-layout {
      display:grid;
      grid-template-columns:minmax(0,1fr) 290px;
      gap:18px;
      align-items:start;
    }

    .rs-main { min-width:0; }

    .rs-board {
      background:
        radial-gradient(circle at 15% 15%,rgba(255,255,255,.9),transparent 40%),
        #fffdf5;
      color:#1e3929;
      border:5px solid #c69a42;
      border-radius:19px;
      padding:24px;
      min-height:520px;
      box-shadow:0 15px 45px rgba(0,0,0,.3);
      position:relative;
      overflow:hidden;
    }

    .rs-board h2 {
      color:#12623a;
      margin-top:12px;
      border-bottom:2px solid #e7d6a8;
      padding-bottom:12px;
    }

    .rs-board-content {
      line-height:1.85;
      white-space:pre-wrap;
      overflow-wrap:anywhere;
    }

    .rs-example {
      background:#eaf5ed;
      border-left:5px solid #21834f;
      padding:14px 16px;
      border-radius:8px;
      margin:16px 0;
      line-height:1.7;
    }

    .rs-formula {
      background:#fff3d7;
      border:1px dashed #c69a42;
      padding:14px;
      border-radius:8px;
      margin:13px 0;
      font-weight:bold;
      font-size:19px;
      text-align:center;
    }

    .rs-visual-card {
      background:linear-gradient(145deg,#f0f8f2,#fff8e8);
      border:2px solid #d8c58f;
      border-radius:16px;
      padding:14px;
      margin:18px 0;
      box-shadow:0 5px 15px rgba(20,60,35,.08);
    }

    .rs-visual-heading {
      color:#17623d;
      font-size:16px;
      font-weight:bold;
      margin-bottom:8px;
    }

    .rs-diagram {
      display:block;
      width:100%;
      max-height:340px;
      margin:12px auto;
    }

    .rs-board-image {
      width:100%;
      max-height:390px;
      object-fit:contain;
      display:block;
      margin:12px auto;
      border-radius:12px;
      background:#edf4ee;
      border:1px solid #d6dfd4;
    }

    .rs-visual-explanation {
      background:#e7f4ec;
      border-left:5px solid #21834f;
      padding:13px;
      border-radius:9px;
      line-height:1.7;
      margin-top:12px;
    }

    .rs-caption {
      background:#08291b;
      color:#ffe29a;
      padding:14px 18px;
      border-radius:12px;
      margin-top:18px;
      text-align:center;
      font-size:16px;
      min-height:50px;
      border:1px solid #d6a94b;
      overflow-wrap:anywhere;
      box-shadow:0 4px 15px rgba(0,0,0,.12);
    }

    .rs-side {
      display:flex;
      flex-direction:column;
      gap:15px;
      min-width:0;
    }

    .rs-panel {
      background:rgba(255,255,255,.07);
      border:1px solid rgba(214,169,75,.35);
      border-radius:14px;
      padding:16px;
      min-width:0;
    }

    .rs-panel h3 {
      color:#f0ca70;
      margin:0 0 12px;
    }

    .rs-input {
      width:100%;
      padding:12px;
      border:1px solid #b6c9ba;
      border-radius:8px;
      margin-bottom:9px;
      color:#183521;
      background:white;
      font-size:15px;
    }

    .rs-controls {
      display:flex;
      flex-wrap:wrap;
      gap:9px;
      margin-top:16px;
    }

    .rs-chat {
      max-height:330px;
      overflow:auto;
      display:flex;
      flex-direction:column;
      gap:9px;
      margin-bottom:12px;
    }

    .rs-message {
      padding:11px 13px;
      border-radius:10px;
      line-height:1.6;
      white-space:pre-wrap;
      overflow-wrap:anywhere;
    }

    .rs-user {
      background:#dcefe2;
      color:#153d27;
      align-self:flex-end;
    }

    .rs-ai {
      background:#fff6df;
      color:#403216;
      align-self:flex-start;
    }

    .rs-image {
      width:100%;
      max-height:270px;
      object-fit:contain;
      background:#edf4ee;
      border-radius:12px;
      margin-top:15px;
    }

    .rs-quiz-question {
      background:#fff;
      color:#173a27;
      padding:15px;
      border-radius:10px;
      margin:12px 0;
    }

    .rs-quiz-question label {
      display:block;
      padding:8px;
      cursor:pointer;
      line-height:1.5;
    }

    .rs-notice {
      color:#ffe29a;
      margin:10px 0;
      overflow-wrap:anywhere;
      background:rgba(255,255,255,.06);
      border-radius:9px;
      padding:10px;
    }

    .rs-muted {
      color:#d5e3d9;
      font-size:13px;
      line-height:1.6;
    }

    .rs-teacher-photo {
      width:150px;
      height:150px;
      border-radius:50%;
      object-fit:cover;
      border:4px solid #d6a94b;
      display:block;
      margin:10px auto 15px;
      box-shadow:0 7px 25px rgba(0,0,0,.25);
    }

    .rs-teacher-placeholder {
      width:150px;
      height:150px;
      border-radius:50%;
      background:linear-gradient(135deg,#d6a94b,#f7e2a5);
      color:#173d28;
      display:grid;
      place-items:center;
      font-size:55px;
      font-weight:bold;
      margin:10px auto 15px;
      border:4px solid #f3d78c;
    }

    .rs-topic-panel {
      margin-top:20px;
      background:linear-gradient(135deg,rgba(25,104,63,.4),rgba(214,169,75,.12));
      border:1px solid rgba(214,169,75,.5);
      border-radius:15px;
      padding:18px;
    }

    .rs-topic-panel h3 {
      color:#f0ca70;
      margin-top:0;
    }

    .rs-status {
      display:inline-flex;
      align-items:center;
      gap:7px;
      background:rgba(33,131,79,.25);
      border:1px solid rgba(120,220,150,.4);
      border-radius:20px;
      padding:7px 12px;
      color:#d8ffe3;
      font-size:13px;
    }

    .rs-welcome {
      min-height:420px;
      display:grid;
      place-items:center;
      text-align:center;
      padding:25px;
    }

    .rs-welcome h2 {
      font-size:30px;
      line-height:1.3;
    }

    .rs-welcome p {
      line-height:1.8;
      font-size:17px;
    }

    @media(max-width:900px) {
      .rs-layout { grid-template-columns:1fr; }
      .rs-board { min-height:400px; }
      .rs-side { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); }
    }

    @media(max-width:600px) {
      .rs-app { padding:10px; }
      .rs-board { padding:13px; min-height:350px; }
      .rs-brand h2 { font-size:18px; }
      .rs-btn { padding:9px 11px; font-size:13px; }
      .rs-side { display:flex; }
      .rs-welcome h2 { font-size:23px; }
      .rs-welcome p { font-size:15px; }
      .rs-teacher-photo,
      .rs-teacher-placeholder {
        width:125px;
        height:125px;
      }
    }
  `;

  /* =========================
     RENDER
  ========================= */

  return (
    <div className="rs-app">
      <style>{styles}</style>

      <div className="rs-header">
        <div className="rs-brand">
          {teacher.photoURL ? (
            <img src={teacher.photoURL} alt={teacher.name} />
          ) : (
            <div
              className="rs-teacher-placeholder"
              style={{
                width: 58,
                height: 58,
                fontSize: 24,
                margin: 0
              }}
            >
              R
            </div>
          )}

          <div>
            <h2>{teacher.name} AI Classroom</h2>
            <small>STAR RAHMAT CLASSES • Smart Learning Board</small>
          </div>
        </div>

        <div className="rs-controls" style={{ marginTop: 0 }}>
          <button className="rs-btn dark" onClick={onBack}>
            ← Back
          </button>

          <button
            className="rs-btn"
            onClick={() => {
              stopAutoPlay();
              setTeachingMode(false);
            }}
          >
            Chat
          </button>

          <button
            className="rs-btn gold"
            onClick={() => setTeachingMode(true)}
          >
            Smart Class
          </button>
        </div>
      </div>

      {notice && <div className="rs-notice">{notice}</div>}

      {teachingMode ? (
        <div className="rs-layout">
          <div className="rs-main">
            <div className="rs-board" ref={boardRef}>
              {currentSlide ? (
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                      alignItems: "center"
                    }}
                  >
                    <small
                      style={{
                        color: "#98702a",
                        fontWeight: "bold"
                      }}
                    >
                      STAR RAHMAT CLASSES • SMART BOARD
                    </small>

                    <small style={{ color: "#98702a" }}>
                      Slide {slideIndex + 1} / {slides.length}
                    </small>
                  </div>

                  <h2 style={{ fontSize: 22 * zoom }}>
                    {currentSlide.title}
                  </h2>

                  <div
                    className="rs-board-content"
                    style={{ fontSize: 16 * zoom }}
                  >
                    {currentSlide.explanation}
                  </div>

                  {currentSlide.example && (
                    <div
                      className="rs-example"
                      style={{ fontSize: 15 * zoom }}
                    >
                      <b>🌍 Real Life Example:</b>
                      <br />
                      {currentSlide.example}
                    </div>
                  )}

                  {currentSlide.formula && (
                    <div
                      className="rs-formula"
                      style={{ fontSize: 17 * zoom }}
                    >
                      {currentSlide.formula}
                    </div>
                  )}

                  <div className="rs-visual-card">
                    <div className="rs-visual-heading">
                      👀 Smart Board Visual
                    </div>

                    {validImageUrl(currentSlide.imageUrl) ? (
                      <img
                        src={currentSlide.imageUrl}
                        className="rs-board-image"
                        alt={
                          currentSlide.visualDescription ||
                          currentSlide.title
                        }
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <Diagram
                        type={currentSlide.visualType}
                        labels={currentSlide.visualLabels}
                      />
                    )}

                    {currentSlide.visualDescription && (
                      <p
                        style={{
                          textAlign: "center",
                          color: "#31533e",
                          lineHeight: 1.6
                        }}
                      >
                        {currentSlide.visualDescription}
                      </p>
                    )}

                    {currentSlide.visualExplanation && (
                      <div className="rs-visual-explanation">
                        <b>🧑‍🏫 Rahmat Sir samjha rahe hain:</b>
                        <br />
                        {currentSlide.visualExplanation}
                      </div>
                    )}
                  </div>

                  {uploadedVisual && (
                    <div className="rs-visual-card">
                      <div className="rs-visual-heading">
                        🖼 Student Uploaded Image
                      </div>

                      <img
                        src={uploadedVisual}
                        className="rs-board-image"
                        alt="Student uploaded teaching visual"
                      />

                      <button
                        className="rs-btn dark"
                        onClick={() => setUploadedVisual("")}
                      >
                        Remove Image
                      </button>
                    </div>
                  )}

                  {currentSlide.caption && (
                    <div
                      style={{
                        background: "#fff5dc",
                        border: "1px solid #d6a94b",
                        padding: 13,
                        borderRadius: 9,
                        marginTop: 12,
                        lineHeight: 1.6
                      }}
                    >
                      <b>⭐ Important Point:</b>
                      <br />
                      {currentSlide.caption}
                    </div>
                  )}

                  <div className="rs-caption">
                    {liveCaption ||
                      "Rahmat Sir ki live explanation yahan dikhegi..."}
                  </div>
                </>
              ) : (
                <div className="rs-welcome">
                  <div>
                    <div style={{ fontSize: 55 }}>🎓</div>
                    <h2>Welcome to Smart Classroom</h2>
                    <p>
                      Bachcho, aaj hum ek naya topic seekhenge.
                      Neeche topic likhiye aur class shuru kijiye.
                    </p>
                    <p>
                      Rahmat Sir AI aapko examples, diagrams,
                      smart board visuals aur quiz ke saath padhayenge.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="rs-controls">
              <button
                className="rs-btn"
                disabled={!slides.length || slideIndex === 0}
                onClick={() => moveSlide(-1)}
              >
                ← Previous
              </button>

              <button
                className="rs-btn"
                disabled={
                  !slides.length || slideIndex === slides.length - 1
                }
                onClick={() => moveSlide(1)}
              >
                Next →
              </button>

              <button
                className="rs-btn gold"
                disabled={!currentSlide}
                onClick={playCurrentSlide}
              >
                🔊 Listen
              </button>

              {speaking && !paused && (
                <button className="rs-btn" onClick={pauseSpeech}>
                  ⏸ Pause Voice
                </button>
              )}

              {paused && (
                <button className="rs-btn" onClick={resumeSpeech}>
                  ▶ Resume Voice
                </button>
              )}

              <button className="rs-btn dark" onClick={stopSpeech}>
                ⏹ Stop Voice
              </button>

              {!autoPlay ? (
                <button
                  className="rs-btn gold"
                  disabled={!slides.length}
                  onClick={startAutoPlay}
                >
                  ▶ Start Automatic Class
                </button>
              ) : (
                <button className="rs-btn dark" onClick={stopAutoPlay}>
                  ⏹ Stop Class
                </button>
              )}

              <button className="rs-btn" onClick={toggleFullscreen}>
                {fullscreen ? "Exit Fullscreen" : "⛶ Fullscreen"}
              </button>
            </div>

            {autoPlay && (
              <div style={{ marginTop: 12 }}>
                <span className="rs-status">
                  <span>●</span> AI Automatic Class Running
                </span>
              </div>
            )}

            <div className="rs-controls">
              <button
                className="rs-btn"
                onClick={() =>
                  setZoom((value) => Math.max(0.8, value - 0.1))
                }
              >
                A− Zoom Out
              </button>

              <button
                className="rs-btn"
                onClick={() =>
                  setZoom((value) => Math.min(1.5, value + 0.1))
                }
              >
                A+ Zoom In
              </button>

              <label
                className="rs-btn"
                style={{
                  display: "inline-flex",
                  alignItems: "center"
                }}
              >
                🖼 Add Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleVisualUpload}
                  style={{ display: "none" }}
                />
              </label>

              <button
                className="rs-btn"
                onClick={downloadNotes}
                disabled={!slides.length}
              >
                ⬇ Download Notes
              </button>

              <button
                className="rs-btn gold"
                onClick={() => setShowSummary((value) => !value)}
                disabled={!slides.length}
              >
                📖 Lesson Summary
              </button>
            </div>

            {showSummary && (
              <div className="rs-panel" style={{ marginTop: 15 }}>
                <h3>📖 Lesson Summary</h3>
                <h4>{lessonTitle}</h4>

                {slides.map((slide, index) => (
                  <p key={index} style={{ lineHeight: 1.7 }}>
                    <b>{index + 1}. {slide.title}:</b>{" "}
                    {slide.caption || slide.explanation}
                  </p>
                ))}
              </div>
            )}

            {quiz.length > 0 && (
              <div className="rs-panel" style={{ marginTop: 18 }}>
                <h3>📝 Chapter Quiz</h3>

                {quiz.map((item, index) => (
                  <div className="rs-quiz-question" key={index}>
                    <b>
                      {index + 1}. {item.question}
                    </b>

                    {safeArray(item.options).map((option, optionIndex) => (
                      <label key={optionIndex}>
                        <input
                          type="radio"
                          name={`quiz-${index}`}
                          checked={
                            Number(quizAnswers[index]) === optionIndex
                          }
                          onChange={() => {
                            setQuizAnswers((old) => ({
                              ...old,
                              [index]: optionIndex
                            }));
                            setQuizScore(null);
                          }}
                        />
                        {" "}{option}
                      </label>
                    ))}

                    {quizScore !== null && (
                      <p style={{ color: "#17623d", lineHeight: 1.6 }}>
                        {Number(quizAnswers[index]) === Number(item.answer)
                          ? "✓ Correct Answer"
                          : `✗ Correct answer: ${
                              item.options?.[item.answer] || ""
                            }`}
                        <br />
                        {item.explanation}
                      </p>
                    )}
                  </div>
                ))}

                <button className="rs-btn gold" onClick={submitQuiz}>
                  Submit Quiz
                </button>

                {quizScore !== null && (
                  <h3 style={{ marginTop: 15 }}>
                    Your Score: {quizScore} / {quiz.length}
                  </h3>
                )}
              </div>
            )}

            <div className="rs-topic-panel">
              <h3>📚 Naya Chapter / Topic Padhao</h3>

              <p className="rs-muted">
                Apna chapter ya topic likhein. Rahmat Sir AI aapke liye
                complete visual classroom lesson taiyar karenge.
              </p>

              <input
                className="rs-input"
                placeholder="Example: Human Digestive System, Light, Photosynthesis..."
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !sending) {
                    generateLesson();
                  }
                }}
              />

              <div className="rs-controls">
                <button
                  className="rs-btn gold"
                  disabled={sending || !question.trim()}
                  onClick={() => generateLesson()}
                >
                  {sending
                    ? "Lesson ban raha hai..."
                    : "✨ Generate Complete Lesson"}
                </button>

                <button
                  className="rs-btn"
                  onClick={startVoiceQuestion}
                >
                  🎤 Voice se Topic Bolein
                </button>
              </div>
            </div>
          </div>

          <div className="rs-side">
            <div className="rs-panel" style={{ textAlign: "center" }}>
              <h3>👨‍🏫 Aapke Teacher</h3>

              {teacher.photoURL ? (
                <img
                  src={teacher.photoURL}
                  alt={teacher.name}
                  className="rs-teacher-photo"
                />
              ) : (
                <div className="rs-teacher-placeholder">
                  R
                </div>
              )}

              <h2
                style={{
                  color: "#f0ca70",
                  margin: "8px 0"
                }}
              >
                {teacher.name}
              </h2>

              <p className="rs-muted">
                STAR RAHMAT CLASSES
                <br />
                Your Smart Learning Teacher
              </p>
            </div>

            <div className="rs-panel">
              <h3>🎙 Live Teacher Voice</h3>

              <label className="rs-muted">
                Available browser voice
              </label>

              <select
                className="rs-input"
                value={selectedVoice}
                onChange={(event) => {
                  stopSpeech();
                  setSelectedVoice(event.target.value);
                }}
              >
                {voices.map((voice) => (
                  <option key={voice.name} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>

              <p className="rs-muted">
                Browser mein available Hindi voice se Rahmat Sir
                ki live teaching chalegi. Voice device aur browser
                ke hisaab se alag ho sakti hai.
              </p>
            </div>

            <div className="rs-panel">
              <h3>💬 Ask Rahmat Sir</h3>

              <div className="rs-chat">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`rs-message ${
                      message.role === "user" ? "rs-user" : "rs-ai"
                    }`}
                  >
                    <b>
                      {message.role === "user" ? "You" : teacher.name}
                    </b>
                    <div>{message.text}</div>
                  </div>
                ))}

                {sending && (
                  <div className="rs-muted">
                    Rahmat Sir soch rahe hain...
                  </div>
                )}
              </div>

              <textarea
                className="rs-input"
                rows="3"
                placeholder="Apna question likhein..."
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />

              <div className="rs-controls">
                <button
                  className="rs-btn gold"
                  disabled={sending}
                  onClick={() => askAI()}
                >
                  Send Question
                </button>

                <button
                  className="rs-btn"
                  onClick={startVoiceQuestion}
                >
                  🎤 Speak
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rs-layout">
          <div className="rs-panel">
            <h2 style={{ color: "#f0ca70" }}>
              Welcome, {student?.name || "Student"}!
            </h2>

            <h3>Ask Rahmat Sir AI</h3>

            <div className="rs-chat" style={{ maxHeight: 520 }}>
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`rs-message ${
                    message.role === "user" ? "rs-user" : "rs-ai"
                  }`}
                >
                  <b>
                    {message.role === "user" ? "You" : teacher.name}
                  </b>
                  <div>{message.text}</div>
                </div>
              ))}

              {sending && (
                <p className="rs-muted">
                  Rahmat Sir jawab taiyar kar rahe hain...
                </p>
              )}
            </div>

            <textarea
              className="rs-input"
              rows="4"
              placeholder="Koi bhi subject ka question poochhein..."
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
            />

            <div className="rs-controls">
              <button
                className="rs-btn gold"
                disabled={sending}
                onClick={() => askAI()}
              >
                Send Question
              </button>

              <button
                className="rs-btn"
                onClick={startVoiceQuestion}
              >
                🎤 Ask by Voice
              </button>

              <button
                className="rs-btn"
                onClick={() => setTeachingMode(true)}
              >
                Open Smart Classroom
              </button>
            </div>
          </div>

          <div className="rs-side">
            <div className="rs-panel" style={{ textAlign: "center" }}>
              <h3>👨‍🏫 Your Teacher</h3>

              {teacher.photoURL ? (
                <img
                  src={teacher.photoURL}
                  alt={teacher.name}
                  className="rs-teacher-photo"
                />
              ) : (
                <div className="rs-teacher-placeholder">
                  R
                </div>
              )}

              <h2 style={{ color: "#f0ca70" }}>
                {teacher.name}
              </h2>
            </div>

            <div className="rs-panel">
              <h3>📚 Smart Learning</h3>
              <p className="rs-muted">
                Chapter ko slides, diagrams, examples aur AI
                explanation ke saath padhein.
              </p>

              <button
                className="rs-btn gold"
                onClick={() => setTeachingMode(true)}
              >
                Start Learning
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
