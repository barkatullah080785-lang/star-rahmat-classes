
import { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  addDoc,
  serverTimestamp,
  onSnapshot
} from "firebase/firestore";
import { db, auth } from "../firebase";

// -----------------------------------------
// STUDENT - RAHMAT SIR DOUBT CHAT
// -----------------------------------------

function DoubtChat({ selectedResult }) {
  const [doubts, setDoubts] = useState([]);
  const [doubtText, setDoubtText] = useState("");
  const [doubtsLoading, setDoubtsLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [doubtError, setDoubtError] = useState("");

  const studentUid = auth.currentUser?.uid;
  const testId = selectedResult?.testId;

  useEffect(() => {
    if (!studentUid || !testId) {
      setDoubts([]);
      setDoubtsLoading(false);
      return;
    }

    setDoubtsLoading(true);
    setDoubtError("");

    const q = query(
      collection(db, "doubts"),
      where("studentUid", "==", studentUid)
    );

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const data = snapshot.docs
          .map(item => ({
            id: item.id,
            ...item.data()
          }))
          .filter(item => item.testId === testId);

        data.sort((a, b) =>
          (a.createdAt?.seconds || 0) -
          (b.createdAt?.seconds || 0)
        );

        setDoubts(data);
        setDoubtsLoading(false);
      },
      error => {
        console.error("Doubt listener error:", error);
        setDoubtError("Messages load nahi hue: " + error.message);
        setDoubtsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [studentUid, testId]);

  const sendDoubt = async e => {
    e.preventDefault();

    const text = doubtText.trim();

    if (!text) {
      setDoubtError("Pehle apna doubt likhiye.");
      return;
    }

    if (!studentUid) {
      setDoubtError("Pehle student login karein.");
      return;
    }

    setSending(true);
    setDoubtError("");

    try {
      await addDoc(collection(db, "doubts"), {
        studentUid,
        senderRole: "student",
        text,
        testId: selectedResult.testId,
        testTitle: selectedResult.testTitle || "Online Test",
        createdAt: serverTimestamp()
      });

      setDoubtText("");
    } catch (error) {
      console.error(error);
      setDoubtError("Message send nahi hua: " + error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{
      background: "#1c2b4b",
      padding: "20px",
      borderRadius: "12px",
      marginTop: "25px",
      border: "1px solid #526078"
    }}>
      <h2 style={{ color: "#f5c451" }}>
        Doubt Section
      </h2>

      <p>
        Is test ke kisi bhi question ya answer mein doubt hai?
        Yahan Rahmat Sir se seedha pooch sakte hain.
      </p>

      <div style={{
        background: "#101b35",
        padding: "14px",
        borderRadius: "10px",
        minHeight: "100px",
        maxHeight: "400px",
        overflowY: "auto"
      }}>
        {doubtsLoading && (
          <p>Messages load ho rahe hain...</p>
        )}

        {!doubtsLoading && doubts.length === 0 && (
          <p style={{ color: "#cbd5e1" }}>
            Abhi koi message nahi hai. Apna doubt bhejiye.
          </p>
        )}

        {doubts.map(item => (
          <div
            key={item.id}
            style={{
              display: "flex",
              justifyContent: item.senderRole === "teacher"
                ? "flex-end"
                : "flex-start",
              marginBottom: "14px"
            }}
          >
            <div style={{
              background: item.senderRole === "teacher"
                ? "#31547c"
                : "#245b46",
              padding: "12px",
              borderRadius: "10px",
              maxWidth: "85%",
              overflowWrap: "anywhere"
            }}>
              <strong>
                {item.senderRole === "teacher"
                  ? "Rahmat Sir"
                  : "You"}
              </strong>

              <p style={{
                margin: "7px 0",
                whiteSpace: "pre-wrap"
              }}>
                {item.text}
              </p>

              <small style={{ color: "#cbd5e1" }}>
                {item.createdAt?.toDate
                  ? item.createdAt.toDate().toLocaleString()
                  : "Sending..."}
              </small>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={sendDoubt} style={{
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        marginTop: "15px"
      }}>
        <textarea
          value={doubtText}
          onChange={e => setDoubtText(e.target.value)}
          placeholder="Apna question ya doubt yahan likhein..."
          rows={3}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "13px",
            borderRadius: "8px",
            border: "1px solid #65738c",
            background: "#101b35",
            color: "white",
            fontSize: "15px",
            resize: "vertical"
          }}
        />

        <button
          type="submit"
          disabled={sending || !doubtText.trim()}
          style={{
            padding: "12px",
            background: "#f5c451",
            color: "#101b35",
            border: "none",
            borderRadius: "8px",
            fontWeight: "bold",
            cursor: "pointer"
          }}
        >
          {sending ? "Sending..." : "Send Doubt"}
        </button>
      </form>

      {doubtError && (
        <p style={{ color: "#ff8585", marginTop: "10px" }}>
          {doubtError}
        </p>
      )}
    </div>
  );
}

// -----------------------------------------
// STUDENT TESTS
// -----------------------------------------

function StudentTests({ onBack }) {
  const [tests, setTests] = useState([]);
  const [results, setResults] = useState([]);

  const [loading, setLoading] = useState(true);
  const [resultsLoading, setResultsLoading] = useState(true);

  const [activeTest, setActiveTest] = useState(null);
  const [selectedResult, setSelectedResult] = useState(null);

  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [section, setSection] = useState("tests");

  const studentUid = auth.currentUser?.uid;

  // -----------------------------------------
  // LIVE AVAILABLE TESTS
  // -----------------------------------------

  useEffect(() => {
    if (!studentUid) {
      setTests([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const q = query(
      collection(db, "tests"),
      where("status", "==", "published"),
      where("type", "==", "cbt"),
      where("answerKeySeparated", "==", true)
    );

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const data = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }));

        setTests(data);
        setLoading(false);
      },
      error => {
        console.error("Tests listener error:", error);
        setLoading(false);
        alert("Tests load nahi ho paaye: " + error.message);
      }
    );

    return () => unsubscribe();
  }, [studentUid]);

  // -----------------------------------------
  // LIVE STUDENT RESULTS
  // -----------------------------------------

  useEffect(() => {
    if (!studentUid) {
      setResults([]);
      setResultsLoading(false);
      return;
    }

    setResultsLoading(true);

    const q = query(
      collection(db, "testAttempts"),
      where("studentUid", "==", studentUid)
    );

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const data = snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }));

        data.sort((a, b) =>
          (b.submittedAt?.seconds || 0) -
          (a.submittedAt?.seconds || 0)
        );

        setResults(data);
        setResultsLoading(false);
      },
      error => {
        console.error("Results listener error:", error);
        setResultsLoading(false);
        alert("Results load nahi hue: " + error.message);
      }
    );

    return () => unsubscribe();
  }, [studentUid]);

  // Selected result ko bhi live update karein.
  // Admin result publish karega to open result screen par bhi change dikhega.

  useEffect(() => {
    if (!selectedResult) return;

    const updatedResult = results.find(
      item => item.id === selectedResult.id
    );

    if (updatedResult) {
      setSelectedResult(updatedResult);
    } else {
      setSelectedResult(null);
    }
  }, [results]);

  // -----------------------------------------
  // QUESTION LIMIT
  // -----------------------------------------

  const getQuestionLimit = subject => {
    const name = (subject || "").toLowerCase();

    if (
      name.includes("science") ||
      name.includes("सामाजिक विज्ञान") ||
      name.includes("विज्ञान")
    ) {
      return 40;
    }

    return 50;
  };

  // -----------------------------------------
  // START TEST
  // -----------------------------------------

  const startTest = test => {
    if (!test.questions || test.questions.length === 0) {
      alert("Is test mein questions nahi mile.");
      return;
    }

    const subject = (test.subject || "").toLowerCase();

    const isMaths =
      subject.includes("math") ||
      subject.includes("गणित");

    const minutesPerQuestion = isMaths ? 1.5 : 1.25;

    const duration = Math.round(
      test.questions.length * minutesPerQuestion * 60
    );

    // Active test ka snapshot yahan set hota hai.
    // Live test list update hone par running test nahi badlega.

    setActiveTest({
      ...test,
      questions: [...test.questions],
      durationSeconds: duration,
      maxAnswers: getQuestionLimit(test.subject)
    });

    setAnswers({});
    setCurrentQuestion(0);
    setRemainingSeconds(duration);
  };

  const answeredCount = Object.keys(answers).length;

  // -----------------------------------------
  // SUBMIT TEST
  // -----------------------------------------

  const submitTest = async (automatic = false) => {
    if (!activeTest || submitting) return;

    if (!automatic) {
      const confirmed = window.confirm(
        "Kya aap test submit karna chahte hain?"
      );

      if (!confirmed) return;
    }

    const student = auth.currentUser;

    if (!student) {
      alert("Pehle student login karein.");
      return;
    }

    setSubmitting(true);

    try {
      await addDoc(collection(db, "testAttempts"), {
        testId: activeTest.id,
        testTitle: activeTest.title || "",
        subject: activeTest.subject || "",
        studentUid: student.uid,
        answers,
        answeredCount,
        totalQuestions: activeTest.questions.length,
        unansweredCount:
          activeTest.questions.length - answeredCount,
        timeTakenSeconds:
          activeTest.durationSeconds - remainingSeconds,
        automaticallySubmitted: automatic,
        submittedAt: serverTimestamp()
      });

      alert(
        automatic
          ? "Time khatam! Test automatically submit ho gaya."
          : "Test successfully submit ho gaya."
      );

      setActiveTest(null);
      setAnswers({});
      setRemainingSeconds(0);
      setSection("results");

      // Results listener automatically new submission receive karega.
      // Manual getDocs ki zaroorat nahi hai.

    } catch (error) {
      console.error(error);
      alert("Test submit nahi hua: " + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  // -----------------------------------------
  // TEST TIMER
  // -----------------------------------------

  useEffect(() => {
    if (!activeTest || remainingSeconds <= 0) return;

    const timer = setTimeout(() => {
      setRemainingSeconds(previous => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [activeTest, remainingSeconds]);

  useEffect(() => {
    if (activeTest && remainingSeconds === 0 && !submitting) {
      submitTest(true);
    }
  }, [remainingSeconds, activeTest, submitting]);

  // -----------------------------------------
  // TIME FORMAT
  // -----------------------------------------

  const formatTime = seconds => {
    const safeSeconds = Math.max(0, seconds || 0);

    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;

    return [
      String(hours).padStart(2, "0"),
      String(minutes).padStart(2, "0"),
      String(secs).padStart(2, "0")
    ].join(":");
  };

  // -----------------------------------------
  // SELECT ANSWER
  // -----------------------------------------

  const selectAnswer = option => {
    const questionIndex = currentQuestion;

    const alreadyAnswered =
      answers[questionIndex] !== undefined;

    if (
      !alreadyAnswered &&
      answeredCount >= activeTest.maxAnswers
    ) {
      alert(
        "Aap maximum " +
        activeTest.maxAnswers +
        " questions hi attempt kar sakte hain."
      );
      return;
    }

    setAnswers(previous => ({
      ...previous,
      [questionIndex]: option
    }));
  };

  // -----------------------------------------
  // ERASE ANSWER
  // -----------------------------------------

  const eraseAnswer = () => {
    setAnswers(previous => {
      const updated = { ...previous };
      delete updated[currentQuestion];
      return updated;
    });
  };

  // -----------------------------------------
  // OPTIONS FORMAT
  // -----------------------------------------

  const getOptions = options => {
    if (Array.isArray(options)) {
      return options.map((option, index) => ({
        key: ["A", "B", "C", "D"][index],
        value: option
      }));
    }

    return Object.entries(options || {}).map(([key, value]) => ({
      key,
      value
    }));
  };

  const buttonStyle = {
    padding: "11px 16px",
    margin: "4px",
    cursor: "pointer",
    borderRadius: "6px",
    border: "1px solid #ccc"
  };

  // -----------------------------------------
  // ACTIVE TEST SCREEN
  // -----------------------------------------

  if (activeTest) {
    const question = activeTest.questions[currentQuestion];

    const options = getOptions(question.options);

    return (
      <div style={{
        minHeight: "100vh",
        background: "#101b35",
        color: "white",
        padding: "20px"
      }}>
        <h2 style={{ color: "#f5c451" }}>
          STAR RAHMAT CLASSES
        </h2>

        <div style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          background: "#1c2b4b",
          padding: "15px",
          borderRadius: "10px"
        }}>
          <div>
            <b>{activeTest.title}</b>
            <p>{activeTest.subject}</p>
          </div>

          <div>
            <b>Time Left</b>
            <h2 style={{ color: "#f5c451" }}>
              {formatTime(remainingSeconds)}
            </h2>
          </div>
        </div>

        <p>
          Attempted: {answeredCount} / {activeTest.maxAnswers}
        </p>

        <div style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          margin: "20px 0"
        }}>
          {activeTest.questions.map((item, index) => (
            <button
              key={index}
              onClick={() => setCurrentQuestion(index)}
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "8px",
                border: currentQuestion === index
                  ? "3px solid #f5c451"
                  : "1px solid white",
                background: answers[index] !== undefined
                  ? "#16834a"
                  : "#526078",
                color: "white"
              }}
            >
              {index + 1}
            </button>
          ))}
        </div>

        <div style={{
          background: "#1c2b4b",
          padding: "20px",
          borderRadius: "12px"
        }}>
          <h3>
            Question {currentQuestion + 1} of{" "}
            {activeTest.questions.length}
          </h3>

          <h3>{question.question}</h3>

          {options.map(option => (
            <button
              key={option.key}
              onClick={() => selectAnswer(option.key)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "14px",
                margin: "10px 0",
                borderRadius: "8px",
                border: answers[currentQuestion] === option.key
                  ? "2px solid #f5c451"
                  : "1px solid #65738c",
                background: answers[currentQuestion] === option.key
                  ? "#31496c"
                  : "#263957",
                color: "white"
              }}
            >
              {option.key}. {option.value}
            </button>
          ))}

          <button
            onClick={eraseAnswer}
            style={{
              padding: "10px 15px",
              marginTop: "10px",
              background: "#a83d3d",
              color: "white",
              border: "none",
              borderRadius: "7px"
            }}
          >
            Erase Answer
          </button>
        </div>

        <div style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
          marginTop: "20px"
        }}>
          <button
            disabled={currentQuestion === 0}
            onClick={() => setCurrentQuestion(p => p - 1)}
          >
            Previous
          </button>

          <button
            disabled={
              currentQuestion === activeTest.questions.length - 1
            }
            onClick={() => setCurrentQuestion(p => p + 1)}
          >
            Next
          </button>

          <button
            onClick={() => submitTest(false)}
            disabled={submitting}
            style={{
              background: "#16834a",
              color: "white",
              padding: "12px 20px",
              border: "none",
              borderRadius: "8px"
            }}
          >
            {submitting ? "Submitting..." : "Submit Test"}
          </button>
        </div>
      </div>
    );
  }

  // -----------------------------------------
  // SELECTED RESULT DETAIL SCREEN
  // -----------------------------------------

  if (selectedResult) {
    return (
      <div style={{
        minHeight: "100vh",
        background: "#101b35",
        color: "white",
        padding: "25px"
      }}>
        <button onClick={() => setSelectedResult(null)}>
          ← Back to My Results
        </button>

        <h1 style={{ color: "#f5c451" }}>Test Result</h1>
        <h2>{selectedResult.testTitle}</h2>

        {!selectedResult.resultPublished ? (
          <div style={{
            background: "#1c2b4b",
            padding: "20px",
            borderRadius: "10px"
          }}>
            <h3>Rahmat Sir is checking your result...</h3>
            <p>
              Aapka result check hone ke baad yahan publish kar diya jayega.
            </p>
          </div>
        ) : (
          <>
            <div style={{
              background: "#1c2b4b",
              padding: "20px",
              borderRadius: "12px",
              marginTop: "20px"
            }}>
              <h2 style={{ color: "#f5c451" }}>
                Marks: {selectedResult.score}/{selectedResult.totalMarks}
              </h2>

              <h2>{selectedResult.percentage}%</h2>

              <p>Correct: {selectedResult.correctCount}</p>
              <p>Wrong: {selectedResult.wrongCount}</p>
              <p>Unanswered: {selectedResult.unansweredCount}</p>

              <p>
                Time Taken:{" "}
                {formatTime(selectedResult.timeTakenSeconds || 0)}
              </p>
            </div>

            <h2 style={{ marginTop: "25px" }}>
              Question-wise Review
            </h2>

            {(selectedResult.review || []).map((item, index) => (
              <div
                key={index}
                style={{
                  background: "#1c2b4b",
                  padding: "18px",
                  marginTop: "14px",
                  borderRadius: "10px",
                  borderLeft: item.isCorrect
                    ? "5px solid #20b36b"
                    : "5px solid #dc5555"
                }}
              >
                <h3>Q{index + 1}. {item.question}</h3>

                <p>
                  Your Answer: {item.studentAnswer || "Not Attempted"}
                </p>

                <p>
                  Correct Answer: {item.correctAnswer}
                </p>

                <p style={{
                  color: item.isCorrect ? "#55df9c" : "#ff8585",
                  fontWeight: "bold"
                }}>
                  {item.isCorrect
                    ? "Correct Answer"
                    : "Wrong / Unanswered"}
                </p>

                <p>
                  Explanation:{" "}
                  {item.explanation || "Explanation available nahi hai."}
                </p>
              </div>
            ))}
          </>
        )}

        <DoubtChat selectedResult={selectedResult} />
      </div>
    );
  }

  // -----------------------------------------
  // MAIN TESTS AND RESULTS SCREEN
  // -----------------------------------------

  return (
    <div style={{
      minHeight: "100vh",
      background: "#101b35",
      color: "white",
      padding: "25px"
    }}>
      <button onClick={onBack}>← Back</button>

      <h1 style={{ color: "#f5c451" }}>
        STAR RAHMAT CLASSES
      </h1>

      <div style={{
        display: "flex",
        gap: "10px",
        flexWrap: "wrap",
        margin: "20px 0"
      }}>
        <button
          onClick={() => setSection("tests")}
          style={{
            ...buttonStyle,
            background: section === "tests" ? "#f5c451" : "white",
            color: "#101b35"
          }}
        >
          Available Tests
        </button>

        <button
          onClick={() => setSection("results")}
          style={{
            ...buttonStyle,
            background: section === "results" ? "#f5c451" : "white",
            color: "#101b35"
          }}
        >
          My Results
        </button>
      </div>

      {/* AVAILABLE TESTS */}

      {section === "tests" && (
        <>
          <h2>Available Online Tests</h2>

          {loading && (
            <p>Tests load ho rahe hain...</p>
          )}

          {!loading && tests.length === 0 && (
            <p>Abhi koi published test available nahi hai.</p>
          )}

          {tests.map(test => (
            <div
              key={test.id}
              style={{
                background: "#1c2b4b",
                padding: "20px",
                marginTop: "15px",
                borderRadius: "12px"
              }}
            >
              <h3>{test.title}</h3>
              <p>Subject: {test.subject}</p>
              <p>
                Total Questions:{" "}
                {test.totalQuestions || test.questions?.length || 0}
              </p>
              <p>Status: Published</p>

              <button
                onClick={() => startTest(test)}
                style={{
                  background: "#f5c451",
                  color: "#101b35",
                  padding: "12px 20px",
                  border: "none",
                  borderRadius: "8px",
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
              >
                Start Test
              </button>
            </div>
          ))}
        </>
      )}

      {/* MY RESULTS */}

      {section === "results" && (
        <>
          <h2>My Results</h2>

          {resultsLoading && (
            <p>Results load ho rahe hain...</p>
          )}

          {!resultsLoading && results.length === 0 && (
            <p>Aapne abhi koi test submit nahi kiya hai.</p>
          )}

          {results.map(result => (
            <div
              key={result.id}
              style={{
                background: "#1c2b4b",
                padding: "18px",
                marginTop: "14px",
                borderRadius: "10px"
              }}
            >
              <h3>{result.testTitle || "Online Test"}</h3>
              <p>Subject: {result.subject}</p>

              {result.resultPublished ? (
                <>
                  <p style={{ color: "#55df9c" }}>
                    Result Published
                  </p>

                  <h3 style={{ color: "#f5c451" }}>
                    Marks: {result.score}/{result.totalMarks}
                  </h3>

                  <p>Percentage: {result.percentage}%</p>
                </>
              ) : (
                <p style={{ color: "#f5c451" }}>
                  Rahmat Sir is checking your result...
                </p>
              )}

              <button
                style={buttonStyle}
                onClick={() => setSelectedResult(result)}
              >
                {result.resultPublished
                  ? "View Full Result & Doubt Chat"
                  : "View Status & Ask Doubt"}
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export default StudentTests;
