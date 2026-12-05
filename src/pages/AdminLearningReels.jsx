
import React, { useEffect, useState } from "react";

import {
  collection,
  addDoc,
  doc,
  writeBatch,
  serverTimestamp,
  onSnapshot,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy
} from "firebase/firestore";

import { db, model } from "../firebase";
import { supabase } from "../supabase";

const BUCKET_NAME = "learning-reel-songs";
const MAX_PDF_SIZE = 12 * 1024 * 1024;

const AUDIO_EXTENSIONS = [
  ".mp3", ".m4a", ".wav", ".ogg",
  ".aac", ".flac", ".opus", ".webm"
];

function AdminLearningReels() {
  const [mode, setMode] = useState("topic");
  const [topic, setTopic] = useState("");
  const [file, setFile] = useState(null);
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [songs, setSongs] = useState([]);
  const [songsLoading, setSongsLoading] = useState(false);
  const [libraryInfo, setLibraryInfo] = useState("");

  const [publishedReels, setPublishedReels] = useState([]);
  const [reelsLoading, setReelsLoading] = useState(true);
  const [editingReelId, setEditingReelId] = useState("");
  const [showPublished, setShowPublished] = useState(true);

  // SONG LIBRARY
  const loadSongs = async () => {
    setSongsLoading(true);
    setLibraryInfo("");

    try {
      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .list("", {
          limit: 1000,
          sortBy: {
            column: "name",
            order: "asc"
          }
        });

      if (error) throw new Error(error.message);

      if (!Array.isArray(data)) {
        throw new Error("Supabase se valid file list nahi mili.");
      }

      const audioFiles = data
        .filter((item) => {
          const name = (item.name || "").toLowerCase();

          return AUDIO_EXTENSIONS.some((ext) =>
            name.endsWith(ext)
          );
        })
        .map((item) => ({
          id: item.id || item.name,
          name: item.name,
          path: item.name
        }));

      setSongs(audioFiles);
      setLibraryInfo(`Supabase se total ${data.length} items mile.`);

      setMessage(
        audioFiles.length
          ? `${audioFiles.length} songs library mein available hain.`
          : "Music library mein koi audio song nahi mila."
      );
    } catch (error) {
      console.error("SONG LIBRARY ERROR:", error);
      setSongs([]);
      setMessage("Supabase Error: " + error.message);
    } finally {
      setSongsLoading(false);
    }
  };

  useEffect(() => {
    loadSongs();
  }, []);

  // PUBLISHED REELS LIST
  useEffect(() => {
    const q = query(
      collection(db, "learningReels"),
      where("status", "==", "published"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setPublishedReels(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))
        );

        setReelsLoading(false);
      },
      (error) => {
        console.error("Published reels load error:", error);
        setMessage("Published reels load nahi hue: " + error.message);
        setReelsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const getSongUrl = (songPath) => {
    if (!songPath) return "";

    const { data } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(songPath);

    return data.publicUrl || "";
  };

  const shuffleSongs = (list) => {
    const shuffled = [...list];

    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
  };

  const assignDifferentSongs = (questionList) => {
    if (!songs.length) {
      return questionList.map((q) => ({
        ...q,
        songPath: "",
        songName: "",
        songUrl: ""
      }));
    }

    const shuffledSongs = shuffleSongs(songs);

    return questionList.map((q, index) => {
      const song = shuffledSongs[index % shuffledSongs.length];

      return {
        ...q,
        songPath: song.path,
        songName: song.name,
        songUrl: getSongUrl(song.path)
      };
    });
  };

  const parseQuestions = (text) => {
    const cleaned = text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");

    if (start === -1 || end === -1) {
      throw new Error("AI ka response valid JSON nahi hai.");
    }

    return JSON.parse(cleaned.slice(start, end + 1));
  };

  // GENERATE QUESTIONS
  const generateQuestions = async () => {
    if (mode === "topic" && !topic.trim()) {
      setMessage("Pehle topic ya chapter ka naam likho.");
      return;
    }

    if (mode === "pdf" && !file) {
      setMessage("Pehle PDF select karo.");
      return;
    }

    if (file && file.size > MAX_PDF_SIZE) {
      setMessage("PDF 12 MB se chhoti honi chahiye.");
      return;
    }

    if (songsLoading) {
      setMessage("Music library load ho rahi hai. Thoda wait karo.");
      return;
    }

    setLoading(true);
    setMessage("");
    setQuestions([]);
    setEditingReelId("");

    try {
      const prompt = `
Create exactly ${count} educational multiple-choice questions
for STAR RAHMAT CLASSES.

Topic: ${topic || file?.name || "Uploaded PDF"}

Requirements:
- Exactly four options per question.
- Options must be an array of four strings.
- Correct answer must be an integer from 0 to 3.
- Explanation must be clear and educational.
- Use the language of the supplied material.
- Questions must be accurate.
- Return ONLY a valid JSON array.

Required format:
[
  {
    "question": "Question text",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": 0,
    "explanation": "Explanation"
  }
]
`;

      let response;

      if (mode === "pdf") {
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();

          reader.onload = () => {
            resolve(reader.result.split(",")[1]);
          };

          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        response = await model.generateContent([
          {
            inlineData: {
              mimeType: "application/pdf",
              data: base64
            }
          },
          prompt
        ]);
      } else {
        response = await model.generateContent(prompt);
      }

      const result = parseQuestions(response.response.text());

      if (!Array.isArray(result)) {
        throw new Error("AI response array format mein nahi hai.");
      }

      const validQuestions = result
        .filter((q) =>
          typeof q.question === "string" &&
          q.question.trim() &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          q.options.every(
            (option) =>
              typeof option === "string" && option.trim()
          ) &&
          Number.isInteger(q.answer) &&
          q.answer >= 0 &&
          q.answer <= 3 &&
          typeof q.explanation === "string" &&
          q.explanation.trim()
        )
        .map((q, index) => ({
          ...q,
          id: `q-${index + 1}`,
          songPath: "",
          songName: "",
          songUrl: ""
        }));

      if (!validQuestions.length) {
        throw new Error("Valid questions nahi mile. Dobara try karo.");
      }

      const questionsWithSongs = assignDifferentSongs(validQuestions);

      setQuestions(questionsWithSongs);
      setTitle(topic.trim() || file?.name || "New Learning Reel");

      setMessage(
        `${validQuestions.length} questions generate hue. Ab preview karke publish kar sakte hain.`
      );
    } catch (error) {
      console.error("Question generation error:", error);
      setMessage(error.message || "Questions generate nahi ho paye.");
    } finally {
      setLoading(false);
    }
  };

  // QUESTION EDITING
  const updateQuestion = (index, field, value) => {
    setQuestions((previous) =>
      previous.map((q, i) =>
        i === index ? { ...q, [field]: value } : q
      )
    );
  };

  const updateOption = (questionIndex, optionIndex, value) => {
    setQuestions((previous) =>
      previous.map((q, i) => {
        if (i !== questionIndex) return q;

        const options = [...q.options];
        options[optionIndex] = value;

        return { ...q, options };
      })
    );
  };

  const selectSong = (index, songPath) => {
    const selectedSong = songs.find(
      (item) => item.path === songPath
    );

    setQuestions((previous) => {
      const updated = [...previous];
      const currentQuestion = updated[index];

      if (!currentQuestion) return previous;

      if (!selectedSong) {
        updated[index] = {
          ...currentQuestion,
          songPath: "",
          songName: "",
          songUrl: ""
        };

        return updated;
      }

      const existingIndex = updated.findIndex(
        (q, i) => i !== index && q.songPath === songPath
      );

      const oldSong = currentQuestion.songPath
        ? songs.find((item) => item.path === currentQuestion.songPath)
        : null;

      updated[index] = {
        ...currentQuestion,
        songPath: selectedSong.path,
        songName: selectedSong.name,
        songUrl: getSongUrl(selectedSong.path)
      };

      if (existingIndex !== -1) {
        updated[existingIndex] = {
          ...updated[existingIndex],
          songPath: oldSong ? oldSong.path : "",
          songName: oldSong ? oldSong.name : "",
          songUrl: oldSong ? getSongUrl(oldSong.path) : ""
        };
      }

      return updated;
    });

    setMessage(`Song updated: ${selectedSong.name}`);
  };

  const deleteQuestion = (index) => {
    setQuestions((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  // SAVE DRAFT
  const saveDraft = async () => {
    if (!questions.length) {
      setMessage("Pehle questions generate karo.");
      return;
    }

    if (!title.trim()) {
      setMessage("Reel ka title likho.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const draftQuestions = questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        answer: q.answer,
        explanation: q.explanation,
        songName: q.songName || "",
        songPath: q.songPath || "",
        songUrl: q.songPath ? getSongUrl(q.songPath) : q.songUrl || ""
      }));

      await addDoc(collection(db, "learningReelDrafts"), {
        title: title.trim(),
        topic: topic.trim(),
        questions: draftQuestions,
        status: "draft",
        createdAt: serverTimestamp()
      });

      setMessage("Draft successfully save ho gaya!");
    } catch (error) {
      console.error("Draft save error:", error);
      setMessage("Draft save nahi hua: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // LOAD PUBLISHED REEL FOR EDITING
  const editPublishedReel = async (reel) => {
    setLoading(true);
    setMessage("Published questions load ho rahe hain...");

    try {
      const answerRef = doc(db, "reelAnswerKeys", reel.id);
      const answerSnap = await getDoc(answerRef);

      const privateAnswers = answerSnap.exists()
        ? answerSnap.data().answers || []
        : [];

      const questionsWithAnswers = (reel.questions || []).map((q) => {
        const privateAnswer = privateAnswers.find(
          (item) => item.id === q.id
        );

        const answer =
          q.answer !== undefined
            ? Number(q.answer)
            : privateAnswer?.answer;

        const explanation =
          q.explanation ||
          privateAnswer?.explanation ||
          "";

        const matchingSong = songs.find(
          (song) => song.name === q.songName
        );

        return {
          ...q,
          answer:
            Number.isInteger(Number(answer)) ? Number(answer) : -1,
          explanation,
          songPath: matchingSong?.path || "",
          songName: q.songName || "",
          songUrl: q.songUrl || ""
        };
      });

      setQuestions(questionsWithAnswers);
      setTitle(reel.title || "");
      setTopic(reel.topic || "");
      setEditingReelId(reel.id);

      setMessage(
        "Edit mode open ho gaya. Answer aur explanation check karke Update Published Reel dabayein."
      );

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      console.error("Edit reel error:", error);
      setMessage("Reel edit load nahi hui: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // PUBLISH NEW OR UPDATE EXISTING REEL
  const publishReels = async () => {
    if (!questions.length) {
      setMessage("Publish karne ke liye questions nahi hain.");
      return;
    }

    if (!title.trim()) {
      setMessage("Reel ka title likho.");
      return;
    }

    const invalidQuestion = questions.find((q) =>
      !q.question?.trim() ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      q.options.some((option) => !option?.trim()) ||
      !Number.isInteger(Number(q.answer)) ||
      Number(q.answer) < 0 ||
      Number(q.answer) > 3 ||
      !q.explanation?.trim()
    );

    if (invalidQuestion) {
      setMessage(
        "Kisi question ka text, option, correct answer ya explanation incomplete hai. Sab questions check karein."
      );
      return;
    }

    setLoading(true);
    setMessage("Questions save ho rahe hain...");

    try {
      const reelId =
        editingReelId || doc(collection(db, "learningReels")).id;

      const publicQuestions = questions.map((q) => ({
        id: q.id,
        question: q.question.trim(),
        options: q.options.map((option) => option.trim()),
        answer: Number(q.answer),
        explanation: q.explanation.trim(),
        songUrl: q.songPath
          ? getSongUrl(q.songPath)
          : q.songUrl || "",
        songName: q.songName || ""
      }));

      const privateAnswers = questions.map((q) => ({
        id: q.id,
        answer: Number(q.answer),
        explanation: q.explanation.trim()
      }));

      const batch = writeBatch(db);

      const reelRef = doc(db, "learningReels", reelId);
      const answerRef = doc(db, "reelAnswerKeys", reelId);

      const reelData = {
        title: title.trim(),
        topic: topic.trim(),
        questions: publicQuestions,
        status: "published",
        updatedAt: serverTimestamp()
      };

      if (editingReelId) {
        batch.update(reelRef, reelData);
      } else {
        batch.set(reelRef, {
          ...reelData,
          createdAt: serverTimestamp()
        });
      }

      batch.set(
        answerRef,
        {
          reelId,
          answers: privateAnswers,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      await batch.commit();

      setMessage(
        editingReelId
          ? "Published Reel successfully update ho gayi!"
          : "Successfully published! Students ab answer aur explanation dekh sakenge."
      );

      setQuestions([]);
      setTopic("");
      setTitle("");
      setFile(null);
      setEditingReelId("");
    } catch (error) {
      console.error("Publish/update error:", error);
      setMessage("Save nahi hua: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // CANCEL EDIT
  const cancelEdit = () => {
    setQuestions([]);
    setTitle("");
    setTopic("");
    setEditingReelId("");
    setMessage("Edit cancel kar diya gaya.");
  };

  // DELETE REEL AND ITS COMMENTS/LIKES
  const deletePublishedReel = async (reel) => {
    const confirmed = window.confirm(
      `"${reel.title || "Learning Reel"}" ko permanently delete karna hai?\n\nIske questions, likes aur comments bhi delete ho jayenge.`
    );

    if (!confirmed) return;

    setLoading(true);
    setMessage("Reel delete ho rahi hai...");

    try {
      const likesRef = collection(
        db,
        "learningReels",
        reel.id,
        "likes"
      );

      const commentsRef = collection(
        db,
        "learningReels",
        reel.id,
        "comments"
      );

      const [likesSnap, commentsSnap] = await Promise.all([
        getDocs(likesRef),
        getDocs(commentsRef)
      ]);

      const documentsToDelete = [
        ...likesSnap.docs,
        ...commentsSnap.docs
      ];

      for (let i = 0; i < documentsToDelete.length; i += 400) {
        const batch = writeBatch(db);

        documentsToDelete
          .slice(i, i + 400)
          .forEach((item) => batch.delete(item.ref));

        await batch.commit();
      }

      const finalBatch = writeBatch(db);

      finalBatch.delete(doc(db, "learningReels", reel.id));
      finalBatch.delete(doc(db, "reelAnswerKeys", reel.id));

      await finalBatch.commit();

      if (editingReelId === reel.id) {
        cancelEdit();
      }

      setMessage("Published Reel aur uske comments/likes delete ho gaye.");
    } catch (error) {
      console.error("Delete reel error:", error);
      setMessage("Reel delete nahi hui: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // REPAIR OLD PUBLISHED REELS
  const repairOldReel = async (reel) => {
    setLoading(true);
    setMessage("Purane answer keys check ho rahe hain...");

    try {
      const answerSnap = await getDoc(
        doc(db, "reelAnswerKeys", reel.id)
      );

      if (!answerSnap.exists()) {
        throw new Error("Is Reel ki private answer key bhi nahi mili.");
      }

      const privateAnswers = answerSnap.data().answers || [];

      if (!privateAnswers.length) {
        throw new Error("Answer key empty hai.");
      }

      const repairedQuestions = (reel.questions || []).map((q) => {
        const savedAnswer = privateAnswers.find(
          (item) => item.id === q.id
        );

        if (!savedAnswer) return q;

        return {
          ...q,
          answer: Number(savedAnswer.answer),
          explanation:
            savedAnswer.explanation || q.explanation || ""
        };
      });

      const repairedCount = repairedQuestions.filter(
        (q) =>
          Number.isInteger(Number(q.answer)) &&
          Number(q.answer) >= 0 &&
          Number(q.answer) <= 3 &&
          q.explanation
      ).length;

      if (repairedCount === 0) {
        throw new Error("Koi valid answer aur explanation nahi mili.");
      }

      await updateDoc(
        doc(db, "learningReels", reel.id),
        {
          questions: repairedQuestions,
          updatedAt: serverTimestamp()
        }
      );

      setMessage(
        `${repairedCount} questions ke answer aur explanation repair ho gaye.`
      );
    } catch (error) {
      console.error("Repair reel error:", error);
      setMessage("Repair nahi hua: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1>🎬 AI Learning Reels Manager</h1>
        <p>STAR RAHMAT CLASSES | Create • Edit • Publish • Manage</p>
      </div>

      {/* MUSIC LIBRARY */}
      <div style={styles.panel}>
        <h2>🎵 Supabase Music Library</h2>

        <p style={styles.helpText}>
          Questions generate hote hi available songs automatically assign honge.
        </p>

        <button
          style={styles.refreshButton}
          onClick={loadSongs}
          disabled={songsLoading || loading}
        >
          {songsLoading ? "Loading Songs..." : "🔄 Refresh Songs"}
        </button>

        <p style={styles.songCount}>
          Available audio songs: {songs.length}
        </p>

        {libraryInfo && (
          <p style={styles.helpText}>{libraryInfo}</p>
        )}

        {songs.length > 0 && (
          <div style={styles.songList}>
            {songs.slice(0, 10).map((song) => (
              <p key={song.id}>🎵 {song.name}</p>
            ))}

            {songs.length > 10 && (
              <p>+ {songs.length - 10} aur songs</p>
            )}
          </div>
        )}
      </div>

      {/* GENERATOR */}
      <div style={styles.panel}>
        <h2>✨ AI Question Generator</h2>

        {editingReelId && (
          <div style={styles.editNotice}>
            <strong>✏️ EDIT MODE:</strong> Tum existing published Reel ko edit kar rahe ho.
            Save karne par wahi Reel update hogi.

            <button
              style={styles.cancelEditButton}
              onClick={cancelEdit}
              disabled={loading}
            >
              Cancel Edit
            </button>
          </div>
        )}

        {!editingReelId && (
          <>
            <div style={styles.tabs}>
              <button
                style={mode === "topic" ? styles.activeTab : styles.tab}
                onClick={() => setMode("topic")}
                disabled={loading}
              >
                📚 Topic / Chapter
              </button>

              <button
                style={mode === "pdf" ? styles.activeTab : styles.tab}
                onClick={() => setMode("pdf")}
                disabled={loading}
              >
                📄 Upload PDF
              </button>
            </div>

            {mode === "topic" ? (
              <input
                style={styles.input}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Topic ya chapter ka naam likho..."
              />
            ) : (
              <input
                style={styles.input}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            )}

            <label style={styles.label}>Questions ki sankhya</label>

            <select
              style={styles.input}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              {[5, 10, 15, 20, 25].map((n) => (
                <option key={n} value={n}>
                  {n} Questions
                </option>
              ))}
            </select>

            <button
              style={styles.generateButton}
              onClick={generateQuestions}
              disabled={loading || songsLoading}
            >
              {loading
                ? "AI Questions Bana Raha Hai..."
                : "✨ Generate Questions + Auto Songs"}
            </button>
          </>
        )}

        {message && (
          <div style={styles.message}>{message}</div>
        )}
      </div>

      {/* QUESTION PREVIEW AND EDITOR */}
      {questions.length > 0 && (
        <div style={styles.panel}>
          <h2>📝 Questions Preview & Editing</h2>

          <label style={styles.label}>Reel Title</label>

          <input
            style={styles.input}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Reel ka title"
          />

          {questions.map((q, index) => (
            <div key={q.id} style={styles.questionCard}>
              <h3>Question {index + 1}</h3>

              <textarea
                style={styles.textarea}
                value={q.question}
                onChange={(e) =>
                  updateQuestion(index, "question", e.target.value)
                }
              />

              {q.options.map((option, optionIndex) => (
                <div key={optionIndex} style={styles.optionRow}>
                  <span>{String.fromCharCode(65 + optionIndex)}.</span>

                  <input
                    style={styles.optionInput}
                    value={option}
                    onChange={(e) =>
                      updateOption(index, optionIndex, e.target.value)
                    }
                  />
                </div>
              ))}

              <label style={styles.label}>Correct Answer</label>

              <select
                style={styles.input}
                value={q.answer}
                onChange={(e) =>
                  updateQuestion(index, "answer", Number(e.target.value))
                }
              >
                <option value={-1}>-- Answer Select Karein --</option>

                {q.options.map((_, i) => (
                  <option key={i} value={i}>
                    Option {String.fromCharCode(65 + i)}
                  </option>
                ))}
              </select>

              <label style={styles.label}>Explanation</label>

              <textarea
                style={styles.textarea}
                value={q.explanation}
                onChange={(e) =>
                  updateQuestion(index, "explanation", e.target.value)
                }
                placeholder="Explanation likhein..."
              />

              <div style={styles.musicBox}>
                <h4>🎵 Background Song</h4>

                <select
                  style={styles.input}
                  value={q.songPath || ""}
                  onChange={(e) =>
                    selectSong(index, e.target.value)
                  }
                >
                  <option value="">-- Song Select Karein --</option>

                  {songs.map((song) => (
                    <option key={song.id} value={song.path}>
                      {song.name}
                    </option>
                  ))}
                </select>

                {q.songName && (
                  <p style={styles.songName}>
                    <strong>Selected:</strong> {q.songName}
                  </p>
                )}

                {q.songUrl && (
                  <audio
                    controls
                    preload="none"
                    src={q.songUrl}
                    style={styles.audio}
                  />
                )}

                {!q.songPath && !q.songUrl && (
                  <p style={styles.helpText}>
                    Is question ke liye abhi song select nahi hai.
                  </p>
                )}
              </div>

              <button
                style={styles.deleteButton}
                onClick={() => deleteQuestion(index)}
                disabled={loading}
              >
                🗑 Delete This Question
              </button>
            </div>
          ))}

          <div style={styles.actions}>
            {!editingReelId && (
              <button
                style={styles.draftButton}
                onClick={saveDraft}
                disabled={loading}
              >
                💾 Save Draft
              </button>
            )}

            <button
              style={styles.publishButton}
              onClick={publishReels}
              disabled={loading}
            >
              {loading
                ? "Saving..."
                : editingReelId
                  ? "💾 Update Published Reel"
                  : "🚀 Publish Reels"}
            </button>
          </div>
        </div>
      )}

      {/* PUBLISHED REELS MANAGEMENT */}
      <div style={styles.panel}>
        <div style={styles.sectionHeading}>
          <div>
            <h2>📚 Published Reels Management</h2>

            <p style={styles.helpText}>
              Yahan se purani published Reels edit, repair ya delete kar sakte hain.
            </p>
          </div>

          <button
            style={styles.refreshButton}
            onClick={() => setShowPublished((v) => !v)}
          >
            {showPublished ? "Hide" : "Show"}
          </button>
        </div>

        {showPublished && (
          <>
            <p style={styles.songCount}>
              Total Published Reels: {publishedReels.length}
            </p>

            {reelsLoading && (
              <p>Published Reels load ho rahi hain...</p>
            )}

            {!reelsLoading && publishedReels.length === 0 && (
              <p>Abhi koi published Reel nahi hai.</p>
            )}

            {publishedReels.map((reel) => (
              <div key={reel.id} style={styles.publishedCard}>
                <h3>{reel.title || "Untitled Reel"}</h3>

                <p style={styles.helpText}>
                  Topic: {reel.topic || "Not specified"}
                </p>

                <p style={styles.helpText}>
                  Questions: {(reel.questions || []).length}
                </p>

                <div style={styles.publishedActions}>
                  <button
                    style={styles.editButton}
                    onClick={() => editPublishedReel(reel)}
                    disabled={loading}
                  >
                    ✏️ Edit Reel
                  </button>

                  <button
                    style={styles.repairButton}
                    onClick={() => repairOldReel(reel)}
                    disabled={loading}
                  >
                    🔧 Repair Old Answers
                  </button>

                  <button
                    style={styles.deleteButton}
                    onClick={() => deletePublishedReel(reel)}
                    disabled={loading}
                  >
                    🗑 Delete Reel
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div style={styles.notice}>
        <strong>Important:</strong> Ye learning/practice system hai.
        Published questions mein answer aur explanation students ko feedback
        dene ke liye available rahenge. Ye secure exam system nahi hai.
        Delete karne par Reel ke comments aur likes bhi delete honge.
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: 20,
    background: "#071326",
    color: "#fff",
    fontFamily: "Arial, sans-serif"
  },

  header: {
    textAlign: "center",
    color: "#f5c76b",
    marginBottom: 25
  },

  panel: {
    maxWidth: 850,
    margin: "20px auto",
    padding: 22,
    border: "1px solid #bd9346",
    borderRadius: 16,
    background: "#10213a",
    boxShadow: "0 8px 25px #0005"
  },

  sectionHeading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap"
  },

  tabs: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
    marginBottom: 18
  },

  tab: {
    padding: "12px 16px",
    background: "#253957",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    cursor: "pointer"
  },

  activeTab: {
    padding: "12px 16px",
    background: "#d5a64d",
    color: "#071326",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer"
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 13,
    margin: "8px 0 16px",
    borderRadius: 8,
    border: "1px solid #bd9346",
    background: "#071326",
    color: "#fff"
  },

  label: {
    display: "block",
    color: "#f5c76b",
    marginTop: 12
  },

  generateButton: {
    width: "100%",
    padding: 15,
    background: "linear-gradient(90deg,#bd9346,#f5d58c)",
    border: "none",
    borderRadius: 9,
    fontWeight: "bold",
    cursor: "pointer"
  },

  refreshButton: {
    padding: 12,
    background: "#d5a64d",
    color: "#071326",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer"
  },

  songCount: {
    color: "#f5d58c",
    marginTop: 12,
    fontWeight: "bold"
  },

  songList: {
    maxHeight: 180,
    overflowY: "auto",
    padding: 10,
    marginTop: 10,
    background: "#071326",
    borderRadius: 8,
    overflowWrap: "anywhere"
  },

  message: {
    margin: "15px 0",
    padding: 13,
    borderRadius: 8,
    background: "#203957",
    color: "#f5d58c",
    overflowWrap: "anywhere",
    lineHeight: 1.5
  },

  questionCard: {
    padding: 17,
    marginTop: 18,
    border: "1px solid #536783",
    borderRadius: 12,
    background: "#09182c"
  },

  textarea: {
    width: "100%",
    minHeight: 75,
    boxSizing: "border-box",
    padding: 12,
    margin: "8px 0",
    borderRadius: 8,
    background: "#152b46",
    color: "#fff",
    border: "1px solid #536783"
  },

  optionRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    margin: "8px 0"
  },

  optionInput: {
    flex: 1,
    minWidth: 0,
    padding: 10,
    borderRadius: 7,
    background: "#152b46",
    color: "#fff",
    border: "1px solid #536783"
  },

  musicBox: {
    marginTop: 18,
    padding: 15,
    borderRadius: 10,
    background: "#142b46",
    border: "1px solid #bd9346"
  },

  songName: {
    color: "#f5d58c",
    fontSize: 13,
    overflowWrap: "anywhere"
  },

  audio: {
    width: "100%",
    marginTop: 8
  },

  helpText: {
    color: "#bdc9d9",
    fontSize: 12,
    lineHeight: 1.5
  },

  deleteButton: {
    marginTop: 15,
    padding: "10px 15px",
    background: "#8b3030",
    color: "#fff",
    border: "none",
    borderRadius: 7,
    cursor: "pointer"
  },

  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 20
  },

  draftButton: {
    flex: 1,
    minWidth: 140,
    padding: 14,
    background: "#344d6b",
    color: "#fff",
    border: "1px solid #bd9346",
    borderRadius: 8,
    cursor: "pointer"
  },

  publishButton: {
    flex: 1,
    minWidth: 140,
    padding: 14,
    background: "#d5a64d",
    color: "#071326",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer"
  },

  publishedCard: {
    marginTop: 15,
    padding: 17,
    background: "#09182c",
    border: "1px solid #536783",
    borderRadius: 12
  },

  publishedActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14
  },

  editButton: {
    padding: "10px 14px",
    background: "#245d82",
    color: "#fff",
    border: "none",
    borderRadius: 7,
    cursor: "pointer"
  },

  repairButton: {
    padding: "10px 14px",
    background: "#806020",
    color: "#fff",
    border: "none",
    borderRadius: 7,
    cursor: "pointer"
  },

  editNotice: {
    padding: 14,
    background: "#254d42",
    color: "#bfffe0",
    borderRadius: 9,
    marginBottom: 15,
    lineHeight: 1.6
  },

  cancelEditButton: {
    display: "block",
    marginTop: 10,
    padding: "9px 14px",
    background: "#8b3030",
    color: "#fff",
    border: "none",
    borderRadius: 7,
    cursor: "pointer"
  },

  notice: {
    maxWidth: 850,
    margin: "20px auto",
    padding: 15,
    background: "#172b42",
    border: "1px solid #bd9346",
    borderRadius: 10,
    color: "#f5d58c",
    lineHeight: 1.6
  }
};

export default AdminLearningReels;
