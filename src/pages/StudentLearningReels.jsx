
import React, {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  serverTimestamp
} from "firebase/firestore";

import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../firebase";

function StudentLearningReels({ student, onHome, onDashboard }) {
  const [reels, setReels] = useState([]);
  const [progress, setProgress] = useState({});
  const [liked, setLiked] = useState({});
  const [bookmarks, setBookmarks] = useState({});
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [showComments, setShowComments] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState("");
  const [uid, setUid] = useState("");
  const [saving, setSaving] = useState(false);
  const [reelStats, setReelStats] = useState({});

  const audioRef = useRef(null);
  const feedRef = useRef(null);
  const cardRefs = useRef({});

  const studentName =
    student?.name ||
    student?.fullName ||
    student?.displayName ||
    auth.currentUser?.displayName ||
    "Student";

  // LOGIN AUR STUDENT PROGRESS LOAD
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setUid("");
        setAuthReady(true);
        setError("Student login nahi mila. Dobara login karein.");
        return;
      }

      setUid(user.uid);
      setAuthReady(true);

      try {
        const progressRef = doc(db, "studentReelProgress", user.uid);
        const progressSnap = await getDoc(progressRef);

        if (progressSnap.exists()) {
          const saved = progressSnap.data();
          setProgress(saved.questions || {});
          setLiked(saved.liked || {});
          setBookmarks(saved.bookmarks || {});
        } else {
          setProgress({});
          setLiked({});
          setBookmarks({});
        }
      } catch (err) {
        console.error("Progress load error:", err);
        setError("Progress load nahi ho paya. Aap learning jaari rakh sakte hain.");
      }
    });

    return () => unsubscribe();
  }, []);

  // PUBLISHED REELS LOAD
  useEffect(() => {
    const q = query(
      collection(db, "learningReels"),
      where("status", "==", "published"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        setReels(data);
        setLoading(false);
      },
      (err) => {
        console.error("Reels load error:", err);
        setError("Reels load nahi ho paaye. Firebase Rules ya index check karein.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // HAR REEL KE LIVE COUNTERS
  useEffect(() => {
    if (!reels.length) return;

    const unsubscribers = [];

    reels.forEach((reel) => {
      const updateCounter = (field, value) => {
        setReelStats((previous) => ({
          ...previous,
          [reel.id]: {
            ...(previous[reel.id] || {}),
            [field]: value
          }
        }));
      };

      const paths = [
        ["likes", "likes"],
        ["bookmarks", "bookmarks"],
        ["completions", "completions"],
        ["comments", "comments"]
      ];

      paths.forEach(([collectionName, field]) => {
        const unsubscribe = onSnapshot(
          collection(db, "learningReels", reel.id, collectionName),
          (snapshot) => {
            updateCounter(field, snapshot.size);
          },
          (err) => {
            console.error(`${field} count error:`, err);
          }
        );

        unsubscribers.push(unsubscribe);
      });
    });

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [reels]);

  // SAARE QUESTIONS EK JAGAH
  const allQuestions = useMemo(() => {
    const list = [];

    reels.forEach((reel) => {
      (reel.questions || []).forEach((question, index) => {
        list.push({
          ...question,
          id: String(question.id || `${reel.id}_${index}`),
          reelId: reel.id,
          reelTitle: reel.title || "Learning Reel",
          topic: reel.topic || ""
        });
      });
    });

    return list;
  }, [reels]);

  // PERSONALIZED FEED
  const feedQuestions = useMemo(() => {
    const unseen = [];
    const wrong = [];
    const correct = [];

    allQuestions.forEach((question) => {
      const result = progress[question.id];

      if (!result?.attempted) {
        unseen.push(question);
      } else if (result.correct === false) {
        wrong.push(question);
      } else {
        correct.push(question);
      }
    });

    const shuffle = (items) => {
      const copy = [...items];

      const hash = (value) => {
        let result = 0;

        for (let i = 0; i < value.length; i++) {
          result = (result * 31 + value.charCodeAt(i)) | 0;
        }

        return Math.abs(result);
      };

      return copy.sort((a, b) => {
        const first = hash(`${uid}_${a.reelId}_${a.id}`);
        const second = hash(`${uid}_${b.reelId}_${b.id}`);
        return first - second;
      });
    };

    return [
      ...shuffle(unseen),
      ...shuffle(wrong),
      ...shuffle(correct)
    ];
  }, [allQuestions, progress, uid]);

  const currentQuestion = feedQuestions[activeIndex];

  // PROGRESS SAVE
  const saveProgress = async (
    nextProgress,
    nextLiked = liked,
    nextBookmarks = bookmarks
  ) => {
    if (!uid) return false;

    try {
      await setDoc(
        doc(db, "studentReelProgress", uid),
        {
          studentUid: uid,
          questions: nextProgress,
          liked: nextLiked,
          bookmarks: nextBookmarks,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      return true;
    } catch (err) {
      console.error("Progress save error:", err);
      return false;
    }
  };

  // REEL COMPLETION CHECK
  const checkReelCompletion = async (question, nextProgress) => {
    if (!uid || !question?.reelId) return;

    const reel = reels.find((item) => item.id === question.reelId);
    const reelQuestions = reel?.questions || [];

    if (!reelQuestions.length) return;

    const allAttempted = reelQuestions.every((item, index) => {
      const questionId = String(item.id || `${reel.id}_${index}`);
      return !!nextProgress[questionId]?.attempted;
    });

    if (!allAttempted) return;

    try {
      await setDoc(
        doc(db, "learningReels", question.reelId, "completions", uid),
        {
          studentUid: uid,
          reelId: question.reelId,
          completedAt: serverTimestamp()
        },
        { merge: true }
      );
    } catch (err) {
      console.error("Completion save error:", err);
    }
  };

  // ANSWER CHECK
  const chooseOption = async (question, optionIndex) => {
    if (!question || !uid || saving) return;

    const previousResult = progress[question.id];

    if (previousResult?.attempted) return;

    const answer = Number(question.answer);

    if (!Number.isInteger(answer) || answer < 0 || answer > 3) {
      setError(
        "Is question ka answer available nahi hai. Admin se question dobara publish karwayein."
      );
      return;
    }

    const isCorrect = optionIndex === answer;

    const nextProgress = {
      ...progress,
      [question.id]: {
        attempted: true,
        selected: optionIndex,
        correct: isCorrect,
        answeredAt: Date.now()
      }
    };

    setProgress(nextProgress);
    setError("");
    setSaving(true);

    const saved = await saveProgress(nextProgress);

    if (saved) {
      await checkReelCompletion(question, nextProgress);
    } else {
      setError("Answer check ho gaya, lekin progress save nahi ho paya.");
    }

    setSaving(false);
  };

  // LIKE / UNLIKE
  const toggleLike = async (question) => {
    if (!uid || !question) return;

    const key = question.id;
    const wasLiked = !!liked[key];

    const nextLiked = { ...liked };

    if (wasLiked) {
      delete nextLiked[key];
    } else {
      nextLiked[key] = true;
    }

    setLiked(nextLiked);

    const likeRef = doc(
      db,
      "learningReels",
      question.reelId,
      "likes",
      uid
    );

    try {
      const likeSnap = await getDoc(likeRef);
      const oldQuestions = likeSnap.exists()
        ? likeSnap.data().questionIds || []
        : [];

      const nextQuestions = wasLiked
        ? oldQuestions.filter((id) => id !== key)
        : [...new Set([...oldQuestions, key])];

      if (nextQuestions.length) {
        await setDoc(likeRef, {
          studentUid: uid,
          questionIds: nextQuestions,
          updatedAt: serverTimestamp()
        });
      } else {
        await deleteDoc(likeRef);
      }

      const saved = await saveProgress(progress, nextLiked, bookmarks);

      if (!saved) {
        setError("Like save hua, lekin progress sync nahi ho paya.");
      }
    } catch (err) {
      console.error("Like error:", err);
      setLiked((previous) => {
        const restored = { ...previous };

        if (wasLiked) restored[key] = true;
        else delete restored[key];

        return restored;
      });

      setError("Like save nahi hua. Firebase Rules check karein.");
    }
  };

  // BOOKMARK / REMOVE BOOKMARK
  const toggleBookmark = async (question) => {
    if (!uid || !question) return;

    const key = question.id;
    const wasSaved = !!bookmarks[key];

    const nextBookmarks = { ...bookmarks };

    if (wasSaved) {
      delete nextBookmarks[key];
    } else {
      nextBookmarks[key] = true;
    }

    setBookmarks(nextBookmarks);

    const privateId = encodeURIComponent(`${question.reelId}_${key}`);

    const privateBookmarkRef = doc(
      db,
      "studentBookmarks",
      uid,
      "items",
      privateId
    );

    const publicBookmarkRef = doc(
      db,
      "learningReels",
      question.reelId,
      "bookmarks",
      uid
    );

    try {
      const publicSnap = await getDoc(publicBookmarkRef);
      const oldQuestionIds = publicSnap.exists()
        ? publicSnap.data().questionIds || []
        : [];

      const nextQuestionIds = wasSaved
        ? oldQuestionIds.filter((id) => id !== key)
        : [...new Set([...oldQuestionIds, key])];

      if (wasSaved) {
        await deleteDoc(privateBookmarkRef);
      } else {
        await setDoc(privateBookmarkRef, {
          studentUid: uid,
          reelId: question.reelId,
          reelTitle: question.reelTitle || "Learning Reel",
          questionId: key,
          topic: question.topic || "",
          question: question.question || "",
          options: question.options || [],
          answer: Number(question.answer),
          explanation: question.explanation || "",
          songUrl: question.songUrl || "",
          savedAt: serverTimestamp()
        });
      }

      if (nextQuestionIds.length) {
        await setDoc(publicBookmarkRef, {
          studentUid: uid,
          questionIds: nextQuestionIds,
          updatedAt: serverTimestamp()
        });
      } else {
        await deleteDoc(publicBookmarkRef);
      }

      const saved = await saveProgress(progress, liked, nextBookmarks);

      if (!saved) {
        setError("Bookmark save hua, lekin progress sync nahi ho paya.");
      }
    } catch (err) {
      console.error("Bookmark error:", err);

      setBookmarks((previous) => {
        const restored = { ...previous };

        if (wasSaved) restored[key] = true;
        else delete restored[key];

        return restored;
      });

      setError("Bookmark save nahi hua. Firebase Rules check karein.");
    }
  };

  // COMMENTS LOAD
  useEffect(() => {
    if (!currentQuestion || !showComments) {
      setComments([]);
      return;
    }

    const q = query(
      collection(db, "learningReels", currentQuestion.reelId, "comments"),
      where("questionId", "==", currentQuestion.id),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setComments(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))
        );
      },
      (err) => {
        console.error("Comments load error:", err);
      }
    );

    return () => unsubscribe();
  }, [
    currentQuestion?.reelId,
    currentQuestion?.id,
    showComments
  ]);

  // COMMENT SEND
  const sendComment = async () => {
    if (!commentText.trim() || !currentQuestion || !uid) return;

    const text = commentText.trim();

    if (text.length > 500) {
      alert("Comment 500 characters se chhota rakhein.");
      return;
    }

    try {
      await addDoc(
        collection(db, "learningReels", currentQuestion.reelId, "comments"),
        {
          studentUid: uid,
          studentName,
          questionId: currentQuestion.id,
          text,
          createdAt: serverTimestamp()
        }
      );

      setCommentText("");
    } catch (err) {
      console.error("Comment error:", err);
      alert("Comment save nahi hua. Firebase Rules check karein.");
    }
  };

  // ACTIVE CARD DETECT
  useEffect(() => {
    const container = feedRef.current;

    if (!container || !feedQuestions.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Number(entry.target.dataset.index);

            if (Number.isInteger(index)) {
              setActiveIndex(index);
            }
          }
        });
      },
      {
        root: container,
        threshold: 0.6
      }
    );

    Object.values(cardRefs.current).forEach((card) => {
      if (card) observer.observe(card);
    });

    return () => observer.disconnect();
  }, [feedQuestions]);

  // QUESTION CHANGE HONE PAR SONG CHANGE
  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) return;

    audio.pause();
    audio.currentTime = 0;

    if (musicOn && currentQuestion?.songUrl) {
      audio.src = currentQuestion.songUrl;

      audio.play().catch((err) => {
        console.log("Audio playback blocked:", err);
      });
    }

    return () => {
      audio.pause();
    };
  }, [
    musicOn,
    currentQuestion?.songUrl,
    currentQuestion?.id
  ]);

  // MUSIC ON/OFF
  const toggleMusic = async () => {
    const audio = audioRef.current;

    if (!audio) return;

    if (musicOn) {
      audio.pause();
      setMusicOn(false);
      return;
    }

    setMusicOn(true);

    if (currentQuestion?.songUrl) {
      audio.src = currentQuestion.songUrl;

      try {
        await audio.play();
      } catch (err) {
        console.log("Browser audio permission:", err);
      }
    }
  };

  // NEXT QUESTION
  const scrollToNext = () => {
    const element = cardRefs.current[activeIndex + 1];

    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  };

  // PREVIOUS QUESTION
  const scrollToPrevious = () => {
    const element = cardRefs.current[activeIndex - 1];

    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  };

  // LOADING
  if (loading || !authReady) {
    return (
      <div style={styles.center}>
        <div style={{ fontSize: 55 }}>🎬</div>
        <h2>STAR RAHMAT CLASSES</h2>
        <p>Learning Reels load ho rahe hain...</p>
      </div>
    );
  }

  // LOGIN ERROR
  if (!uid) {
    return (
      <div style={styles.center}>
        <h2>⚠️ Student Login</h2>
        <p>{error || "Student login nahi mila. Dobara login karein."}</p>
        <button style={styles.goldButton} onClick={onDashboard}>
          Student Dashboard
        </button>
      </div>
    );
  }

  // REELS ERROR
  if (error && !reels.length) {
    return (
      <div style={styles.center}>
        <h2>⚠️ Learning Reels</h2>
        <p>{error}</p>
        <button style={styles.goldButton} onClick={onHome}>
          ← Home
        </button>
      </div>
    );
  }

  // NO QUESTIONS
  if (!feedQuestions.length) {
    return (
      <div style={styles.center}>
        <div style={{ fontSize: 65 }}>🎬</div>
        <h1>Learning Reels</h1>
        <h3>Abhi koi question available nahi hai.</h3>
        <p>Admin ke naye questions publish karte hi yahan aa jayenge.</p>
        <button style={styles.goldButton} onClick={onDashboard}>
          Student Dashboard
        </button>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <audio ref={audioRef} loop />

      <header style={styles.header}>
        <button type="button" style={styles.headerButton} onClick={onHome}>
          ← Home
        </button>

        <div style={styles.brand}>
          <strong>★ STAR RAHMAT CLASSES</strong>
          <small>LEARN • PRACTICE • GROW</small>
        </div>

        <button
          type="button"
          style={styles.headerButton}
          onClick={onDashboard}
        >
          Dashboard
        </button>
      </header>

      <div style={styles.topActions}>
        <button
          type="button"
          style={musicOn ? styles.musicActive : styles.musicButton}
          onClick={toggleMusic}
        >
          {musicOn ? "🔊 Music On" : "🔇 Music Off"}
        </button>

        <span style={styles.feedHint}>
          Scroll karke next question dekhein ↓
        </span>
      </div>

      {error && (
        <div style={styles.notice}>
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            style={styles.noticeClose}
          >
            ✕
          </button>
        </div>
      )}

      <main ref={feedRef} style={styles.feed}>
        {feedQuestions.map((question, index) => {
          const result = progress[question.id];
          const attempted = !!result?.attempted;
          const correctAnswer = Number(question.answer);
          const stats = reelStats[question.reelId] || {};

          return (
            <section
              key={`${question.reelId}_${question.id}`}
              ref={(element) => {
                cardRefs.current[index] = element;
              }}
              data-index={index}
              style={styles.card}
            >
              <div style={styles.cardContent}>
                <div style={styles.topicBadge}>
                  🧠 {question.topic || question.reelTitle}
                </div>

                <h1 style={styles.question}>{question.question}</h1>

                <p style={styles.instruction}>
                  Apna sahi jawab select kijiye
                </p>

                <div style={styles.options}>
                  {(question.options || []).map((option, optionIndex) => {
                    const isSelected =
                      attempted && result.selected === optionIndex;

                    const isCorrectOption =
                      attempted && correctAnswer === optionIndex;

                    let optionStyle = styles.option;

                    if (attempted && isCorrectOption) {
                      optionStyle = styles.correctOption;
                    } else if (isSelected && !result.correct) {
                      optionStyle = styles.wrongOption;
                    }

                    return (
                      <button
                        type="button"
                        key={optionIndex}
                        disabled={attempted || saving}
                        onClick={() => chooseOption(question, optionIndex)}
                        style={optionStyle}
                      >
                        <span style={styles.optionLetter}>
                          {String.fromCharCode(65 + optionIndex)}
                        </span>

                        <span style={{ flex: 1 }}>{option}</span>

                        {isCorrectOption && <strong>✓</strong>}
                        {isSelected && !result.correct && <strong>✕</strong>}
                      </button>
                    );
                  })}
                </div>

                {attempted && (
                  <div
                    style={
                      result.correct
                        ? styles.correctFeedback
                        : styles.wrongFeedback
                    }
                  >
                    <h3>
                      {result.correct
                        ? "🎉 Bahut achha! Sahi jawab!"
                        : "❌ Koi baat nahi! Seekhte hain."}
                    </h3>

                    <p>
                      <strong>Aapka jawab:</strong>{" "}
                      {question.options?.[result.selected]}
                    </p>

                    <p>
                      <strong>Correct Answer:</strong>{" "}
                      {question.options?.[correctAnswer]}
                    </p>

                    <div style={styles.explanation}>
                      <strong>📖 Explanation</strong>
                      <p>
                        {question.explanation ||
                          "Explanation available nahi hai."}
                      </p>
                    </div>
                  </div>
                )}

                {/* LIVE REEL COUNTERS */}
                <div style={styles.statsBar}>
                  <span>❤️ {stats.likes || 0} Likes</span>
                  <span>🔖 {stats.bookmarks || 0} Students Saved</span>
                  <span>💬 {stats.comments || 0} Comments</span>
                  <span>🎓 {stats.completions || 0} Completed</span>
                </div>

                <div style={styles.socialActions}>
                  <button
                    type="button"
                    style={styles.socialButton}
                    onClick={() => toggleLike(question)}
                  >
                    {liked[question.id] ? "❤️ Liked" : "🤍 Like"}
                  </button>

                  <button
                    type="button"
                    style={styles.socialButton}
                    onClick={() => toggleBookmark(question)}
                  >
                    {bookmarks[question.id] ? "🔖 Saved" : "☆ Bookmark"}
                  </button>

                  <button
                    type="button"
                    style={styles.socialButton}
                    onClick={() => {
                      setShowComments((previous) => !previous);
                      setCommentText("");
                    }}
                  >
                    💬 Comments
                  </button>
                </div>

                {showComments && index === activeIndex && (
                  <div style={styles.commentsBox}>
                    <h3>💬 Students ke Comments</h3>

                    {comments.length === 0 && (
                      <p>Abhi koi comment nahi hai. Pehle comment karein!</p>
                    )}

                    {comments.map((comment) => (
                      <div key={comment.id} style={styles.comment}>
                        <strong>{comment.studentName || "Student"}</strong>
                        <p>{comment.text}</p>
                      </div>
                    ))}

                    <textarea
                      style={styles.commentInput}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Apna comment likhein..."
                      maxLength={500}
                    />

                    <button
                      type="button"
                      style={styles.goldButton}
                      onClick={sendComment}
                    >
                      Send Comment
                    </button>
                  </div>
                )}

                <div style={styles.bottomActions}>
                  <button
                    type="button"
                    style={styles.secondaryButton}
                    onClick={scrollToPrevious}
                    disabled={index === 0}
                  >
                    ↑ Previous
                  </button>

                  <button
                    type="button"
                    style={styles.goldButton}
                    onClick={scrollToNext}
                    disabled={index === feedQuestions.length - 1}
                  >
                    Next ↓
                  </button>
                </div>
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

const styles = {
  page: {
    height: "100vh",
    background: "#07111f",
    color: "#fff",
    fontFamily: "Arial, sans-serif",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden"
  },

  header: {
    minHeight: 65,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    padding: "8px 14px",
    background: "#091a2d",
    borderBottom: "1px solid #28445e",
    zIndex: 2
  },

  brand: {
    textAlign: "center",
    color: "#f6d477",
    display: "flex",
    flexDirection: "column",
    gap: 4,
    fontSize: 13
  },

  headerButton: {
    padding: "9px 12px",
    background: "#142c43",
    color: "#fff",
    border: "1px solid #3b617d",
    borderRadius: 9,
    cursor: "pointer"
  },

  topActions: {
    padding: "9px 14px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    background: "#0d2034"
  },

  musicButton: {
    padding: "9px 15px",
    background: "#1b3853",
    color: "#fff",
    border: "1px solid #3d6684",
    borderRadius: 22,
    cursor: "pointer"
  },

  musicActive: {
    padding: "9px 15px",
    background: "#155e4b",
    color: "#fff",
    border: "1px solid #40c99b",
    borderRadius: 22,
    cursor: "pointer"
  },

  feedHint: {
    fontSize: 11,
    color: "#b5c8db"
  },

  notice: {
    padding: 10,
    background: "#633b20",
    color: "#fff1d5",
    fontSize: 13,
    display: "flex",
    justifyContent: "space-between",
    gap: 10
  },

  noticeClose: {
    background: "transparent",
    color: "#fff",
    border: "none",
    cursor: "pointer"
  },

  feed: {
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    scrollSnapType: "y mandatory",
    overscrollBehaviorY: "contain",
    WebkitOverflowScrolling: "touch"
  },

  card: {
    minHeight: "100%",
    scrollSnapAlign: "start",
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    padding: "22px 15px 35px",
    boxSizing: "border-box",
    background:
      "radial-gradient(circle at top right,#173d59 0%,#10253c 45%,#07111f 100%)",
    borderBottom: "1px solid #27435b"
  },

  cardContent: {
    width: "100%",
    maxWidth: 760,
    margin: "auto"
  },

  topicBadge: {
    display: "inline-block",
    padding: "9px 14px",
    background: "#173d59",
    color: "#f7d985",
    border: "1px solid #497493",
    borderRadius: 25,
    fontSize: 12,
    fontWeight: "bold"
  },

  question: {
    fontSize: "clamp(22px,4vw,34px)",
    lineHeight: 1.5,
    margin: "25px 0 12px",
    color: "#fff",
    overflowWrap: "anywhere"
  },

  instruction: {
    color: "#b8cee1",
    fontSize: 13
  },

  options: {
    display: "grid",
    gap: 12,
    marginTop: 20
  },

  option: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "15px",
    borderRadius: 13,
    border: "1px solid #41617d",
    background: "#19344e",
    color: "#fff",
    fontSize: 15,
    textAlign: "left",
    cursor: "pointer",
    pointerEvents: "auto",
    touchAction: "manipulation",
    position: "relative",
    zIndex: 1
  },

  optionLetter: {
    width: 32,
    height: 32,
    flexShrink: 0,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    background: "#f2cb65",
    color: "#14253b",
    fontWeight: "bold"
  },

  correctOption: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "15px",
    borderRadius: 13,
    border: "2px solid #42d69c",
    background: "#14523e",
    color: "#fff",
    fontSize: 15,
    textAlign: "left"
  },

  wrongOption: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "15px",
    borderRadius: 13,
    border: "2px solid #ff7777",
    background: "#662d37",
    color: "#fff",
    fontSize: 15,
    textAlign: "left"
  },

  correctFeedback: {
    marginTop: 20,
    padding: 17,
    borderRadius: 14,
    background: "#124a39",
    border: "1px solid #43d49d",
    color: "#e0fff1",
    lineHeight: 1.6
  },

  wrongFeedback: {
    marginTop: 20,
    padding: 17,
    borderRadius: 14,
    background: "#562b37",
    border: "1px solid #ff7777",
    color: "#ffe5e5",
    lineHeight: 1.6
  },

  explanation: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    background: "#102b3d"
  },

  statsBar: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 18,
    padding: "12px 14px",
    background: "#0b1d30",
    border: "1px solid #355b79",
    borderRadius: 12,
    color: "#dcecff",
    fontSize: 12,
    justifyContent: "space-around"
  },

  socialActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 14
  },

  socialButton: {
    padding: "10px 15px",
    borderRadius: 25,
    background: "#18354e",
    color: "#f6d477",
    border: "1px solid #426987",
    cursor: "pointer"
  },

  commentsBox: {
    marginTop: 16,
    padding: 15,
    background: "#10263b",
    border: "1px solid #355b79",
    borderRadius: 13,
    lineHeight: 1.5
  },

  comment: {
    padding: 10,
    marginTop: 8,
    background: "#1b3a54",
    borderRadius: 9,
    overflowWrap: "anywhere"
  },

  commentInput: {
    width: "100%",
    minHeight: 65,
    boxSizing: "border-box",
    padding: 12,
    margin: "10px 0",
    background: "#071a2b",
    border: "1px solid #41617d",
    borderRadius: 9,
    color: "#fff"
  },

  bottomActions: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 24
  },

  secondaryButton: {
    padding: "12px 18px",
    borderRadius: 25,
    background: "#18354e",
    color: "#fff",
    border: "1px solid #426987",
    cursor: "pointer"
  },

  goldButton: {
    padding: "12px 20px",
    borderRadius: 25,
    background: "linear-gradient(90deg,#e5b64f,#ffe29a)",
    color: "#132238",
    border: "none",
    fontWeight: "bold",
    cursor: "pointer"
  },

  center: {
    minHeight: "100vh",
    background: "#07111f",
    color: "#fff",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
    padding: 25
  }
};

export default StudentLearningReels;
