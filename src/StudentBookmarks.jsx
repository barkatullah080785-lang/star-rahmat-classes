
import React, { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  deleteDoc,
  doc
} from "firebase/firestore";
import { auth, db } from "./firebase";

function StudentBookmarks({ onBack }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const user = auth.currentUser;

    if (!user) {
      setLoading(false);
      setMessage("Please login first.");
      return;
    }

    const bookmarksRef = collection(
      db,
      "studentBookmarks",
      user.uid,
      "items"
    );

    const unsubscribe = onSnapshot(
      bookmarksRef,
      (snapshot) => {
        const savedItems = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        savedItems.sort((a, b) => {
          const timeA = a.savedAt?.toMillis?.() || 0;
          const timeB = b.savedAt?.toMillis?.() || 0;
          return timeB - timeA;
        });

        setBookmarks(savedItems);
        setLoading(false);
      },
      (error) => {
        console.error("Bookmarks error:", error);
        setMessage("Bookmarks load nahi ho paaye. Dobara login karke dekhein.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const removeBookmark = async (itemId) => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      await deleteDoc(
        doc(db, "studentBookmarks", user.uid, "items", itemId)
      );
    } catch (error) {
      console.error(error);
      alert("Bookmark remove nahi hua. Dobara try karein.");
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <button style={styles.backButton} onClick={onBack}>
          ← Back
        </button>

        <div>
          <h1 style={styles.heading}>⭐ My Bookmarks</h1>
          <p style={styles.subtitle}>
            Aapke save kiye hue questions
          </p>
        </div>
      </div>

      <div style={styles.count}>
        Total Saved Questions: {bookmarks.length}
      </div>

      {loading && (
        <div style={styles.status}>Bookmarks load ho rahe hain...</div>
      )}

      {!loading && message && (
        <div style={styles.status}>{message}</div>
      )}

      {!loading && !message && bookmarks.length === 0 && (
        <div style={styles.empty}>
          <div style={{ fontSize: 55 }}>🔖</div>
          <h2>Abhi koi bookmark nahi hai</h2>
          <p>
            Learning Reels mein jo questions pasand aayein,
            unhe Bookmark karke yahan dekh sakte hain.
          </p>
        </div>
      )}

      <div style={styles.list}>
        {bookmarks.map((item, index) => (
          <div key={item.id} style={styles.card}>
            <div style={styles.cardTop}>
              <span style={styles.number}>Question {index + 1}</span>
              <button
                style={styles.removeButton}
                onClick={() => removeBookmark(item.id)}
              >
                Remove ✕
              </button>
            </div>

            {item.reelTitle && (
              <p style={styles.topic}>📚 {item.reelTitle}</p>
            )}

            <h3 style={styles.question}>
              {item.question || "Question"}
            </h3>

            {Array.isArray(item.options) && (
              <div style={styles.options}>
                {item.options.map((option, i) => {
                  const isCorrect =
                    String(option) === String(item.correctAnswer) ||
                    String.fromCharCode(65 + i) ===
                      String(item.correctAnswer);

                  return (
                    <div
                      key={i}
                      style={{
                        ...styles.option,
                        ...(isCorrect ? styles.correctOption : {})
                      }}
                    >
                      <b>{String.fromCharCode(65 + i)}.</b> {option}
                      {isCorrect && <span> ✓</span>}
                    </div>
                  );
                })}
              </div>
            )}

            {item.correctAnswer !== undefined && (
              <p style={styles.answer}>
                ✅ Correct Answer: {String(item.correctAnswer)}
              </p>
            )}

            {item.explanation && (
              <div style={styles.explanation}>
                <b>💡 Explanation:</b>
                <p>{item.explanation}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "24px 16px 50px",
    background: "linear-gradient(135deg, #10172f, #172554, #312e81)",
    color: "white",
    fontFamily: "Arial, sans-serif"
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: 18,
    flexWrap: "wrap",
    marginBottom: 25
  },
  backButton: {
    padding: "11px 18px",
    border: "1px solid #64748b",
    borderRadius: 10,
    background: "#26345c",
    color: "white",
    cursor: "pointer"
  },
  heading: {
    margin: 0,
    fontSize: 27
  },
  subtitle: {
    margin: "7px 0 0",
    color: "#cbd5e1"
  },
  count: {
    display: "inline-block",
    padding: "12px 18px",
    background: "#243b70",
    borderRadius: 12,
    marginBottom: 22,
    fontWeight: "bold"
  },
  status: {
    padding: 25,
    textAlign: "center",
    color: "#e2e8f0"
  },
  empty: {
    maxWidth: 500,
    margin: "45px auto",
    padding: 35,
    textAlign: "center",
    background: "#ffffff12",
    border: "1px solid #ffffff25",
    borderRadius: 20
  },
  list: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 18
  },
  card: {
    background: "#ffffff12",
    border: "1px solid #ffffff30",
    borderRadius: 18,
    padding: 20,
    boxShadow: "0 8px 25px #00000025"
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10
  },
  number: {
    color: "#93c5fd",
    fontWeight: "bold"
  },
  removeButton: {
    border: "none",
    borderRadius: 8,
    padding: "8px 11px",
    background: "#991b1b",
    color: "white",
    cursor: "pointer"
  },
  topic: {
    color: "#c4b5fd",
    marginTop: 15
  },
  question: {
    lineHeight: 1.6,
    fontSize: 18
  },
  options: {
    display: "grid",
    gap: 9,
    marginTop: 15
  },
  option: {
    padding: 12,
    borderRadius: 9,
    background: "#ffffff12",
    lineHeight: 1.5
  },
  correctOption: {
    background: "#166534",
    border: "1px solid #4ade80"
  },
  answer: {
    color: "#86efac",
    fontWeight: "bold",
    marginTop: 17
  },
  explanation: {
    marginTop: 15,
    padding: 13,
    borderRadius: 10,
    background: "#1e3a5f",
    lineHeight: 1.6
  }
};

export default StudentBookmarks;
