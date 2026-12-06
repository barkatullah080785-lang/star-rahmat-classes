
import React, { useEffect, useMemo, useRef, useState } from "react";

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
  const [commentsQuestion, setCommentsQuestion] = useState(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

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

  const friendlyError =
    "Kuchh technical problem hai. Aap chinta na karein, aapke teachers jald hi ise solve karenge.";

  // LOGIN AND PROGRESS LOAD
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setUid("");
        setAuthReady(true);
        setError("login");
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
        setError("temporary");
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
        setError("reels");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // LIVE COUNTERS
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
          (snapshot) => updateCounter(field, snapshot.size),
          (err) => console.error(`${field} count error:`, err)
        );

        unsubscribers.push(unsubscribe);
      });
    });

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [reels]);

  // ALL QUESTIONS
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

      if (!result?.attempted) unseen.push(question);
      else if (result.correct === false) wrong.push(question);
      else correct.push(question);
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

    return [...shuffle(unseen), ...shuffle(wrong), ...shuffle(correct)];
  }, [allQuestions, progress, uid]);

  const currentQuestion = feedQuestions[activeIndex];

  // FEED INDEX SAFE
  useEffect(() => {
    if (!feedQuestions.length) {
      setActiveIndex(0);
      return;
    }

    if (activeIndex >= feedQuestions.length) {
      setActiveIndex(feedQuestions.length - 1);
    }
  }, [feedQuestions.length, activeIndex]);

  // CLOSE COMMENTS WHEN QUESTION CHANGES
  useEffect(() => {
    setShowComments(false);
    setCommentsQuestion(null);
    setCommentText("");
  }, [activeIndex]);

  // SAVE PROGRESS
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

  // REEL COMPLETION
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

    if (progress[question.id]?.attempted) return;

    const answer = Number(question.answer);

    if (!Number.isInteger(answer) || answer < 0 || answer > 3) {
      setError("temporary");
      console.error("Invalid answer data:", question);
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

    if (saved) await checkReelCompletion(question, nextProgress);
    else setError("temporary");

    setSaving(false);
  };

  // LIKE / UNLIKE
  const toggleLike = async (question) => {
    if (!uid || !question) return;

    const key = question.id;
    const wasLiked = !!liked[key];
    const nextLiked = { ...liked };

    if (wasLiked) delete nextLiked[key];
    else nextLiked[key] = true;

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
      if (!saved) setError("temporary");
    } catch (err) {
      console.error("Like error:", err);

      setLiked((previous) => {
        const restored = { ...previous };
        if (wasLiked) restored[key] = true;
        else delete restored[key];
        return restored;
      });

      setError("temporary");
    }
  };

  // BOOKMARK
  const toggleBookmark = async (question) => {
    if (!uid || !question) return;

    const key = question.id;
    const wasSaved = !!bookmarks[key];
    const nextBookmarks = { ...bookmarks };

    if (wasSaved) delete nextBookmarks[key];
    else nextBookmarks[key] = true;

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
      if (!saved) setError("temporary");
    } catch (err) {
      console.error("Bookmark error:", err);

      setBookmarks((previous) => {
        const restored = { ...previous };
        if (wasSaved) restored[key] = true;
        else delete restored[key];
        return restored;
      });

      setError("temporary");
    }
  };

  // OPEN COMMENTS FOR SELECTED QUESTION
  const openComments = (question) => {
    if (!question) return;

    setComments([]);
    setCommentsError("");
    setCommentText("");
    setCommentsQuestion(question);
    setShowComments(true);
  };

  // LIVE COMMENTS LOAD
  // Load the reel's comments and filter by questionId in the browser.
  // This avoids the Firestore composite-index requirement for
  // where(questionId) + orderBy(createdAt).
  useEffect(() => {
    if (!showComments || !commentsQuestion?.reelId) {
      setComments([]);
      setCommentsLoading(false);
      return;
    }

    setCommentsLoading(true);
    setCommentsError("");

    const commentsRef = collection(
      db,
      "learningReels",
      commentsQuestion.reelId,
      "comments"
    );

    const unsubscribe = onSnapshot(
      commentsRef,
      (snapshot) => {
        const loadedComments = snapshot.docs
          .map((item) => ({
            id: item.id,
            ...item.data()
          }))
          .filter(
            (item) => item.questionId === commentsQuestion.id
          )
          .sort((a, b) => {
            const first = a.createdAt?.toMillis?.() || 0;
            const second = b.createdAt?.toMillis?.() || 0;
            return first - second;
          });

        setComments(loadedComments);
        setCommentsLoading(false);
        setCommentsError("");
      },
      (err) => {
        console.error("Comments load error:", err);
        setCommentsLoading(false);
        setCommentsError(
          "Comments load nahi ho paaye. Internet connection check karein."
        );
      }
    );

    return () => unsubscribe();
  }, [showComments, commentsQuestion?.reelId, commentsQuestion?.id]);

  // SEND COMMENT
  const sendComment = async (event) => {
    event?.preventDefault?.();

    if (
      !commentText.trim() ||
      !commentsQuestion ||
      !uid ||
      sendingComment
    ) {
      return;
    }

    const text = commentText.trim();

    if (text.length > 500) {
      setCommentsError("Comment 500 characters se chhota rakhein.");
      return;
    }

    setSendingComment(true);
    setCommentsError("");

    try {
      await addDoc(
        collection(
          db,
          "learningReels",
          commentsQuestion.reelId,
          "comments"
        ),
        {
          studentUid: uid,
          studentName,
          questionId: commentsQuestion.id,
          text,
          createdAt: serverTimestamp()
        }
      );

      setCommentText("");
    } catch (err) {
      console.error("Comment send error:", err);
      setCommentsError(
        "Comment send nahi hua. Thodi der baad dobara try karein."
      );
    } finally {
      setSendingComment(false);
    }
  };

  // INSTAGRAM STYLE ACTIVE REEL DETECTION
  useEffect(() => {
    const container = feedRef.current;

    if (!container || !feedQuestions.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const index = Number(entry.target.dataset.index);

            if (Number.isInteger(index)) setActiveIndex(index);
          }
        });
      },
      {
        root: container,
        threshold: [0.6, 0.8, 1]
      }
    );

    Object.values(cardRefs.current).forEach((card) => {
      if (card) observer.observe(card);
    });

    return () => observer.disconnect();
  }, [feedQuestions]);

  // CHANGE MUSIC WITH QUESTION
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

    return () => audio.pause();
  }, [musicOn, currentQuestion?.songUrl, currentQuestion?.id]);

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

  // NEXT / PREVIOUS
  const scrollToIndex = (index) => {
    const element = cardRefs.current[index];
    if (!element) return;

    element.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const scrollToNext = () => {
    if (activeIndex < feedQuestions.length - 1) {
      scrollToIndex(activeIndex + 1);
    }
  };

  const scrollToPrevious = () => {
    if (activeIndex > 0) {
      scrollToIndex(activeIndex - 1);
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
        <p>Student login nahi mila. Dobara login karein.</p>
        <button style={styles.goldButton} onClick={onDashboard}>
          Student Dashboard
        </button>
      </div>
    );
  }

  // REELS LOAD ERROR
  if (error === "reels" && !reels.length) {
    return (
      <div style={styles.center}>
        <h2>⚠️ Learning Reels</h2>
        <p>{friendlyError}</p>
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

        <span style={styles.feedHint}>↑ Swipe up for next question</span>
      </div>

      {error === "temporary" && (
        <div style={styles.notice}>
          <span>{friendlyError}</span>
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
                <div style={styles.topCardLine}>
                  <div style={styles.topicBadge}>
                    🧠 {question.topic || question.reelTitle}
                  </div>

                  <span style={styles.questionCount}>
                    {index + 1} / {feedQuestions.length}
                  </span>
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

                <div style={styles.statsBar}>
                  <span>❤️ {stats.likes || 0} Likes</span>
                  <span>🔖 {stats.bookmarks || 0} Saved</span>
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
                    onClick={() => openComments(question)}
                  >
                    💬 Comments
                  </button>
                </div>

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

      {/* INSTAGRAM STYLE COMMENTS BOTTOM SHEET */}
      {showComments && commentsQuestion && (
        <div
          style={styles.commentsOverlay}
          onClick={() => setShowComments(false)}
        >
          <section
            style={styles.commentsSheet}
            onClick={(event) => event.stopPropagation()}
          >
            <div style={styles.sheetHandleArea}>
              <div style={styles.sheetHandle} />
            </div>

            <div style={styles.sheetHeader}>
              <div>
                <h2 style={styles.sheetTitle}>💬 Comments</h2>
                <p style={styles.sheetSubtitle}>
                  {commentsQuestion.topic ||
                    commentsQuestion.reelTitle ||
                    "Learning Question"}
                </p>
              </div>

              <button
                type="button"
                style={styles.sheetClose}
                onClick={() => setShowComments(false)}
                aria-label="Close comments"
              >
                ✕
              </button>
            </div>

            <div style={styles.commentsList}>
              {commentsLoading && (
                <div style={styles.commentsEmpty}>
                  Comments load ho rahe hain...
                </div>
              )}

              {!commentsLoading && commentsError && (
                <div style={styles.commentsError}>
                  {commentsError}
                </div>
              )}

              {!commentsLoading &&
                !commentsError &&
                comments.length === 0 && (
                  <div style={styles.commentsEmpty}>
                    <div style={{ fontSize: 36 }}>💬</div>
                    <strong>Abhi koi comment nahi hai</strong>
                    <p>Pehla comment aap karein!</p>
                  </div>
                )}

              {comments.map((comment) => (
                <div key={comment.id} style={styles.comment}>
                  <div style={styles.commentAvatar}>
                    {(comment.studentName || "S")
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div style={styles.commentBody}>
                    <strong>
                      {comment.studentName || "Student"}
                    </strong>
                    <p>{comment.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <form style={styles.commentForm} onSubmit={sendComment}>
              <textarea
                style={styles.commentInput}
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Apna comment likhein..."
                maxLength={500}
                rows={2}
              />

              <button
                type="submit"
                style={styles.sendButton}
                disabled={!commentText.trim() || sendingComment}
              >
                {sendingComment ? "Sending..." : "Send ➤"}
              </button>
            </form>

            <div style={styles.sheetFooter}>
              Be respectful. Keep the discussion educational.
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    height: "100vh",
    height: "100dvh",
    background: "#07111f",
    color: "#fff",
    fontFamily: "Arial, sans-serif",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden"
  },

  header: {
    flex: "0 0 auto",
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
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  topActions: {
    flex: "0 0 auto",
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
    flex: "0 0 auto",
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
    flex: "1 1 0",
    minHeight: 0,
    width: "100%",
    overflowY: "auto",
    overflowX: "hidden",
    scrollSnapType: "y mandatory",
    scrollSnapStop: "always",
    overscrollBehaviorY: "contain",
    WebkitOverflowScrolling: "touch",
    scrollBehavior: "smooth",
    touchAction: "pan-y"
  },

  card: {
    width: "100%",
    height: "100%",
    minHeight: "100%",
    flex: "0 0 100%",
    scrollSnapAlign: "start",
    scrollSnapStop: "always",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "15px 15px 22px",
    boxSizing: "border-box",
    background:
      "radial-gradient(circle at top right,#173d59 0%,#10253c 45%,#07111f 100%)",
    borderBottom: "1px solid #27435b"
  },

  cardContent: {
    width: "100%",
    maxWidth: 760,
    margin: "auto",
    paddingBottom: 10,
    boxSizing: "border-box"
  },

  topCardLine: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8
  },

  topicBadge: {
    display: "inline-block",
    padding: "9px 14px",
    background: "#173d59",
    color: "#f7d985",
    border: "1px solid #497493",
    borderRadius: 25,
    fontSize: 12,
    fontWeight: "bold",
    maxWidth: "80%",
    overflowWrap: "anywhere"
  },

  questionCount: {
    color: "#c5d9e9",
    fontSize: 12,
    whiteSpace: "nowrap"
  },

  question: {
    fontSize: "clamp(20px,4vw,32px)",
    lineHeight: 1.4,
    margin: "20px 0 10px",
    color: "#fff",
    overflowWrap: "anywhere"
  },

  instruction: {
    color: "#b8cee1",
    fontSize: 13,
    margin: "8px 0"
  },

  options: {
    display: "grid",
    gap: 10,
    marginTop: 16
  },

  option: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "12px 14px",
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
    width: 30,
    height: 30,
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
    padding: "12px 14px",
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
    padding: "12px 14px",
    borderRadius: 13,
    border: "2px solid #ff7777",
    background: "#662d37",
    color: "#fff",
    fontSize: 15,
    textAlign: "left"
  },

  correctFeedback: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    background: "#124a39",
    border: "1px solid #43d49d",
    color: "#e0fff1",
    lineHeight: 1.5,
    fontSize: 13
  },

  wrongFeedback: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    background: "#562b37",
    border: "1px solid #ff7777",
    color: "#ffe5e5",
    lineHeight: 1.5,
    fontSize: 13
  },

  explanation: {
    marginTop: 10,
    padding: 11,
    borderRadius: 10,
    background: "#102b3d"
  },

  statsBar: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 13,
    padding: "10px 12px",
    background: "#0b1d30",
    border: "1px solid #355b79",
    borderRadius: 12,
    color: "#dcecff",
    fontSize: 11,
    justifyContent: "space-around"
  },

  socialActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 11
  },

  socialButton: {
    padding: "10px 14px",
    minHeight: 40,
    borderRadius: 25,
    background: "#18354e",
    color: "#f6d477",
    border: "1px solid #426987",
    cursor: "pointer",
    fontSize: 12,
    touchAction: "manipulation",
    position: "relative",
    zIndex: 5,
    pointerEvents: "auto"
  },

  bottomActions: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 15
  },

  secondaryButton: {
    padding: "11px 17px",
    borderRadius: 25,
    background: "#18354e",
    color: "#fff",
    border: "1px solid #426987",
    cursor: "pointer"
  },

  goldButton: {
    padding: "11px 19px",
    borderRadius: 25,
    background: "linear-gradient(90deg,#e5b64f,#ffe29a)",
    color: "#132238",
    border: "none",
    fontWeight: "bold",
    cursor: "pointer"
  },

  // COMMENTS BOTTOM SHEET
  commentsOverlay: {
    position: "fixed",
    inset: 0,
    zIndex: 99999,
    background: "rgba(0,0,0,0.68)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    padding: 0,
    pointerEvents: "auto"
  },

  commentsSheet: {
    width: "100%",
    maxWidth: 760,
    height: "min(72dvh, 650px)",
    minHeight: 300,
    background: "#10263b",
    color: "#fff",
    borderRadius: "22px 22px 0 0",
    border: "1px solid #41617d",
    borderBottom: "none",
    boxShadow: "0 -12px 45px rgba(0,0,0,0.45)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    animation: "commentsSlideUp 0.25s ease-out",
    pointerEvents: "auto"
  },

  sheetHandleArea: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    padding: "11px 0 5px",
    flex: "0 0 auto"
  },

  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: 10,
    background: "#7890a5"
  },

  sheetHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 18px 13px",
    borderBottom: "1px solid #35536c",
    flex: "0 0 auto"
  },

  sheetTitle: {
    margin: 0,
    fontSize: 20,
    color: "#f6d477"
  },

  sheetSubtitle: {
    margin: "5px 0 0",
    fontSize: 12,
    color: "#b8cee1"
  },

  sheetClose: {
    width: 38,
    height: 38,
    borderRadius: "50%",
    border: "1px solid #54728b",
    background: "#1b3a54",
    color: "#fff",
    fontSize: 19,
    cursor: "pointer",
    touchAction: "manipulation"
  },

  commentsList: {
    flex: "1 1 auto",
    minHeight: 0,
    overflowY: "auto",
    padding: "14px 17px",
    WebkitOverflowScrolling: "touch"
  },

  commentsEmpty: {
    minHeight: 130,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    textAlign: "center",
    color: "#c6d7e6",
    fontSize: 14
  },

  commentsError: {
    padding: 12,
    background: "#562b37",
    border: "1px solid #ff7777",
    borderRadius: 10,
    color: "#ffe5e5",
    fontSize: 13
  },

  comment: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: "11px 0",
    borderBottom: "1px solid #29465f"
  },

  commentAvatar: {
    width: 36,
    height: 36,
    flex: "0 0 36px",
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    background: "#e8c568",
    color: "#10263b",
    fontWeight: "bold",
    fontSize: 16
  },

  commentBody: {
    flex: 1,
    minWidth: 0,
    overflowWrap: "anywhere"
  },

  commentForm: {
    display: "flex",
    alignItems: "flex-end",
    gap: 9,
    padding: "12px 14px",
    background: "#0b1d30",
    borderTop: "1px solid #35536c",
    flex: "0 0 auto"
  },

  commentInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 45,
    maxHeight: 100,
    resize: "vertical",
    boxSizing: "border-box",
    padding: 12,
    background: "#071a2b",
    border: "1px solid #41617d",
    borderRadius: 13,
    color: "#fff",
    fontFamily: "Arial, sans-serif",
    fontSize: 14
  },

  sendButton: {
    padding: "13px 16px",
    minHeight: 45,
    borderRadius: 13,
    background: "linear-gradient(90deg,#e5b64f,#ffe29a)",
    color: "#132238",
    border: "none",
    fontWeight: "bold",
    cursor: "pointer",
    whiteSpace: "nowrap",
    touchAction: "manipulation"
  },

  sheetFooter: {
    padding: "7px 12px 10px",
    textAlign: "center",
    fontSize: 10,
    color: "#8fa9be",
    background: "#0b1d30",
    flex: "0 0 auto"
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
