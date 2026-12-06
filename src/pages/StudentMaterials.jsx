
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where
} from "firebase/firestore";
import { db } from "../firebase";

function normalizeClass(value) {
  return String(value || "")
    .replace(/^class\s*/i, "")
    .trim();
}

function StudentMaterials({ onBack }) {
  const [classesData, setClassesData] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [resources, setResources] = useState([]);
  const [oldMaterials, setOldMaterials] = useState([]);
  const [practiceQuestions, setPracticeQuestions] = useState([]);
  const [tests, setTests] = useState([]);

  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedChapter, setSelectedChapter] = useState("");

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // --------------------------------
  // REAL-TIME FIRESTORE LISTENERS
  // --------------------------------

  useEffect(() => {
    let active = true;
    const received = new Set();

    const markReady = name => {
      if (!active || received.has(name)) return;

      received.add(name);

      if (received.size === 7) {
        setLoading(false);
      }
    };

    const handleError = (name, err) => {
      console.error(`${name} listener error:`, err);

      if (!active) return;

      setError(
        "Study materials load nahi ho paaye. Please internet aur Firebase permissions check karein."
      );

      markReady(name);
    };

    const toData = snapshot =>
      snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

    const unsubscribers = [];

    // 1. Academic Classes
    unsubscribers.push(
      onSnapshot(
        collection(db, "academicClasses"),
        snapshot => {
          if (!active) return;
          setClassesData(toData(snapshot));
          markReady("classes");
        },
        error => handleError("academicClasses", error)
      )
    );

    // 2. Academic Subjects
    unsubscribers.push(
      onSnapshot(
        collection(db, "academicSubjects"),
        snapshot => {
          if (!active) return;
          setSubjects(toData(snapshot));
          markReady("subjects");
        },
        error => handleError("academicSubjects", error)
      )
    );

    // 3. Academic Chapters
    unsubscribers.push(
      onSnapshot(
        collection(db, "academicChapters"),
        snapshot => {
          if (!active) return;
          setChapters(toData(snapshot));
          markReady("chapters");
        },
        error => handleError("academicChapters", error)
      )
    );

    // 4. Learning Resources
    unsubscribers.push(
      onSnapshot(
        collection(db, "learningResources"),
        snapshot => {
          if (!active) return;
          setResources(toData(snapshot));
          markReady("resources");
        },
        error => handleError("learningResources", error)
      )
    );

    // 5. General Materials
    unsubscribers.push(
      onSnapshot(
        collection(db, "materials"),
        snapshot => {
          if (!active) return;
          setOldMaterials(toData(snapshot));
          markReady("materials");
        },
        error => handleError("materials", error)
      )
    );

    // 6. Practice Questions
    unsubscribers.push(
      onSnapshot(
        collection(db, "practiceQuestions"),
        snapshot => {
          if (!active) return;
          setPracticeQuestions(toData(snapshot));
          markReady("practiceQuestions");
        },
        error => handleError("practiceQuestions", error)
      )
    );

    // 7. Published CBT Tests
    // Query filters match the student read permissions in Firestore Rules.
    const publishedTestsQuery = query(
      collection(db, "tests"),
      where("type", "==", "cbt"),
      where("status", "==", "published"),
      where("answerKeySeparated", "==", true)
    );

    unsubscribers.push(
      onSnapshot(
        publishedTestsQuery,
        snapshot => {
          if (!active) return;
          setTests(toData(snapshot));
          markReady("tests");
        },
        error => handleError("tests", error)
      )
    );

    return () => {
      active = false;
      unsubscribers.forEach(unsubscribe => unsubscribe());
    };
  }, []);

  // --------------------------------
  // AUTOMATIC CLASS LIST
  // --------------------------------

  const classes = useMemo(() => {
    const allClasses = new Set([
      "6", "7", "8", "9", "10", "11", "12"
    ]);

    [
      ...classesData,
      ...subjects,
      ...chapters,
      ...resources,
      ...practiceQuestions,
      ...tests
    ].forEach(item => {
      const value = normalizeClass(item.className || item.name);
      if (value) allClasses.add(value);
    });

    oldMaterials.forEach(item => {
      const value = normalizeClass(item.className);

      if (value && value.toLowerCase() !== "all classes") {
        allClasses.add(value);
      }
    });

    return Array.from(allClasses).sort((a, b) => {
      const numA = Number(a);
      const numB = Number(b);

      if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
        return numA - numB;
      }

      return a.localeCompare(b);
    });
  }, [
    classesData,
    subjects,
    chapters,
    resources,
    practiceQuestions,
    tests,
    oldMaterials
  ]);

  // --------------------------------
  // FILTER SUBJECTS
  // --------------------------------

  const classSubjects = useMemo(() => {
    return subjects.filter(
      item => normalizeClass(item.className) === selectedClass
    );
  }, [subjects, selectedClass]);

  // --------------------------------
  // FILTER CHAPTERS
  // --------------------------------

  const classChapters = useMemo(() => {
    return chapters.filter(
      item =>
        normalizeClass(item.className) === selectedClass &&
        item.subjectName === selectedSubject
    );
  }, [chapters, selectedClass, selectedSubject]);

  // --------------------------------
  // FILTER PUBLISHED RESOURCES
  // --------------------------------

  const chapterResources = useMemo(() => {
    return resources.filter(
      item =>
        normalizeClass(item.className) === selectedClass &&
        item.subjectName === selectedSubject &&
        item.chapterName === selectedChapter &&
        item.status === "published"
    );
  }, [resources, selectedClass, selectedSubject, selectedChapter]);

  // --------------------------------
  // FILTER PRACTICE QUESTIONS
  // --------------------------------

  const chapterPractice = useMemo(() => {
    return practiceQuestions.filter(
      item =>
        normalizeClass(item.className) === selectedClass &&
        item.subjectName === selectedSubject &&
        item.chapterName === selectedChapter &&
        item.status === "published"
    );
  }, [
    practiceQuestions,
    selectedClass,
    selectedSubject,
    selectedChapter
  ]);

  // --------------------------------
  // FILTER PUBLISHED TESTS
  // --------------------------------

  const chapterTests = useMemo(() => {
    return tests.filter(
      item =>
        normalizeClass(item.className) === selectedClass &&
        item.subject === selectedSubject &&
        item.chapterName === selectedChapter &&
        item.status === "published"
    );
  }, [tests, selectedClass, selectedSubject, selectedChapter]);

  // --------------------------------
  // FILTER GENERAL MATERIALS
  // --------------------------------

  const generalMaterials = useMemo(() => {
    return oldMaterials.filter(item => {
      const itemClass = normalizeClass(item.className);

      return (
        item.status === "published" &&
        (
          itemClass === selectedClass ||
          itemClass.toLowerCase() === "all classes"
        )
      );
    });
  }, [oldMaterials, selectedClass]);

  // --------------------------------
  // OPEN RESOURCE
  // --------------------------------

  const openLink = link => {
    if (!link) return;
    window.open(link, "_blank", "noopener,noreferrer");
  };

  // --------------------------------
  // PRACTICE QUESTION ANSWERS
  // --------------------------------

  const selectAnswer = (questionId, option) => {
    if (selectedAnswers[questionId]) return;

    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: option
    }));
  };

  const resetAnswers = () => {
    setSelectedAnswers({});
  };

  const selectedOptionStyle = (question, option) => {
    const selected = selectedAnswers[question.id];
    const correct = String(question.answer || "").toUpperCase();
    const isCorrect = selected === correct;

    if (!selected) return optionButton;

    if (option === correct) {
      return {
        ...optionButton,
        background: "#d5f7df",
        border: "2px solid #168447",
        color: "#075b32"
      };
    }

    if (option === selected && !isCorrect) {
      return {
        ...optionButton,
        background: "#ffe0e0",
        border: "2px solid #c12c39",
        color: "#8d1520"
      };
    }

    return {
      ...optionButton,
      opacity: 0.7
    };
  };

  // --------------------------------
  // PAGE UI
  // --------------------------------

  return (
    <div style={pageStyle}>
      <style>{`
        .study-grid {
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
          gap:14px;
        }
        .study-choice:hover {
          transform:translateY(-3px);
          border-color:#f3d47a !important;
        }
        .study-open:hover {
          filter:brightness(1.12);
          transform:translateY(-2px);
        }
        .study-option:hover:not(:disabled) {
          border-color:#e8bd64;
          background:#294c77;
        }
        @media(max-width:520px) {
          .study-page { padding:12px !important; }
          .study-heading { font-size:25px !important; }
          .study-panel { padding:15px !important; }
        }
      `}</style>

      <div className="study-page" style={containerStyle}>
        <button onClick={onBack} style={backButton}>
          ← Back to Dashboard
        </button>

        <div style={heroStyle}>
          <div style={{ fontSize: "42px" }}>📚</div>
          <h1 className="study-heading" style={headingStyle}>
            Study Materials
          </h1>
          <p style={subtitleStyle}>STAR RAHMAT CLASSES</p>
          <p style={{ color: "#d8c48a", marginTop: "8px" }}>
            Learn Today, Lead Tomorrow!
          </p>
        </div>

        {loading && (
          <div style={messageStyle}>
            <div style={{ fontSize: "30px" }}>⏳</div>
            Study materials load ho rahe hain...
          </div>
        )}

        {error && (
          <div style={{ ...messageStyle, color: "#ff7777" }}>
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="study-panel" style={selectionCard}>
              <h2 style={sectionHeading}>🎓 Choose Your Class</h2>

              <select
                value={selectedClass}
                onChange={e => {
                  setSelectedClass(e.target.value);
                  setSelectedSubject("");
                  setSelectedChapter("");
                  resetAnswers();
                }}
                style={selectStyle}
              >
                <option value="">Select Your Class</option>
                {classes.map(item => (
                  <option key={item} value={item}>
                    Class {item}
                  </option>
                ))}
              </select>

              {selectedClass && (
                <>
                  <h2 style={sectionHeading}>📖 Choose Subject</h2>

                  {classSubjects.length === 0 ? (
                    <p style={emptyText}>
                      Is class ke liye abhi koi subject add nahi hua hai.
                    </p>
                  ) : (
                    <div className="study-grid">
                      {classSubjects.map(item => (
                        <button
                          className="study-choice"
                          key={item.id}
                          onClick={() => {
                            setSelectedSubject(item.name);
                            setSelectedChapter("");
                            resetAnswers();
                          }}
                          style={{
                            ...choiceCard,
                            ...(selectedSubject === item.name
                              ? activeChoice
                              : {})
                          }}
                        >
                          <span style={{ fontSize: "25px" }}>📘</span>
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {selectedSubject && (
                <>
                  <h2 style={sectionHeading}>📂 Choose Chapter</h2>

                  {classChapters.length === 0 ? (
                    <p style={emptyText}>
                      Is subject mein abhi koi chapter add nahi hua hai.
                    </p>
                  ) : (
                    <div className="study-grid">
                      {classChapters.map(item => (
                        <button
                          className="study-choice"
                          key={item.id}
                          onClick={() => {
                            setSelectedChapter(item.name);
                            resetAnswers();
                          }}
                          style={{
                            ...choiceCard,
                            ...(selectedChapter === item.name
                              ? activeChoice
                              : {})
                          }}
                        >
                          <span style={{ fontSize: "25px" }}>📁</span>
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {selectedChapter && (
              <>
                <div className="study-panel" style={resourcesCard}>
                  <h2 style={sectionHeading}>
                    📚 {selectedChapter} - Study Resources
                  </h2>

                  {chapterResources.length === 0 ? (
                    <p style={emptyText}>
                      Is chapter ke liye abhi koi published PDF ya Lecture nahi hai.
                    </p>
                  ) : (
                    <div className="study-grid">
                      {chapterResources.map(item => (
                        <div key={item.id} style={resourceCard}>
                          <div style={{ fontSize: "34px" }}>
                            {String(item.type).toLowerCase() === "lecture"
                              ? "🎥"
                              : "📄"}
                          </div>

                          <h3 style={{ color: "#f3d47a" }}>
                            {item.title || "Study Material"}
                          </h3>

                          <p style={resourceType}>
                            {item.type || "Resource"}
                          </p>

                          <button
                            className="study-open"
                            onClick={() => openLink(item.link)}
                            style={openButton}
                            disabled={!item.link}
                          >
                            Open {item.type || "Resource"} →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="study-panel" style={resourcesCard}>
                  <h2 style={sectionHeading}>
                    ✍️ Chapter Practice Questions
                  </h2>
                  <p style={{ color: "#d5dfec" }}>
                    Sahi option select karein. Aapko turant result aur explanation milega.
                  </p>

                  {chapterPractice.length === 0 ? (
                    <p style={emptyText}>
                      Is chapter ke liye abhi koi published practice question nahi hai.
                    </p>
                  ) : (
                    <>
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "10px",
                        margin: "15px 0"
                      }}>
                        <strong style={{ color: "#f3d47a" }}>
                          Total Questions: {chapterPractice.length}
                        </strong>
                        <button
                          style={secondaryButton}
                          onClick={resetAnswers}
                        >
                          ↻ Try Again
                        </button>
                      </div>

                      {chapterPractice.map((question, index) => {
                        const selected = selectedAnswers[question.id];
                        const correct = String(question.answer || "").toUpperCase();
                        const isCorrect = selected === correct;

                        return (
                          <div key={question.id} style={questionCard}>
                            <h3 style={{ color: "#f3d47a" }}>
                              Q{index + 1}. {question.question}
                            </h3>

                            <div style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
                              gap: "10px"
                            }}>
                              {["A", "B", "C", "D"].map(option => (
                                <button
                                  key={option}
                                  className="study-option"
                                  disabled={!!selected}
                                  onClick={() => selectAnswer(question.id, option)}
                                  style={selectedOptionStyle(question, option)}
                                >
                                  <strong>{option}.</strong>{" "}
                                  {question.options?.[option] || ""}
                                  {selected && option === correct ? " ✓" : ""}
                                  {selected && option === selected && !isCorrect ? " ✗" : ""}
                                </button>
                              ))}
                            </div>

                            {selected && (
                              <div style={{
                                marginTop: "14px",
                                padding: "13px",
                                borderRadius: "9px",
                                background: isCorrect ? "#d5f7df" : "#ffe5e5",
                                color: isCorrect ? "#075b32" : "#8d1520"
                              }}>
                                <strong>
                                  {isCorrect
                                    ? "🎉 Correct Answer!"
                                    : "❌ Incorrect Answer!"}
                                </strong>
                                <p style={{ marginBottom: "5px" }}>
                                  Correct Option: {correct}
                                </p>
                                {question.explanation && (
                                  <p style={{ margin: "7px 0 0" }}>
                                    <strong>Explanation:</strong>{" "}
                                    {question.explanation}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <div style={{
                        marginTop: "15px",
                        padding: "15px",
                        background: "#19385e",
                        borderRadius: "10px",
                        color: "#fff"
                      }}>
                        <strong>
                          Attempted: {
                            Object.keys(selectedAnswers).filter(id =>
                              chapterPractice.some(q => q.id === id)
                            ).length
                          } / {chapterPractice.length}
                        </strong>
                        {" · "}
                        <strong style={{ color: "#8ff0ad" }}>
                          Correct: {
                            chapterPractice.filter(q =>
                              selectedAnswers[q.id] &&
                              selectedAnswers[q.id] ===
                              String(q.answer || "").toUpperCase()
                            ).length
                          }
                        </strong>
                      </div>
                    </>
                  )}
                </div>

                <div className="study-panel" style={resourcesCard}>
                  <h2 style={sectionHeading}>
                    📝 Chapter Online Tests
                  </h2>

                  {chapterTests.length === 0 ? (
                    <p style={emptyText}>
                      Is chapter ke liye abhi koi published online test nahi hai.
                    </p>
                  ) : (
                    chapterTests.map(test => (
                      <div key={test.id} style={resourceCard}>
                        <div style={{ fontSize: "32px" }}>📝</div>
                        <h3 style={{ color: "#f3d47a" }}>{test.title}</h3>
                        <p style={resourceType}>
                          {test.subject} · {test.totalQuestions || 0} Questions
                        </p>
                        <p style={{ color: "#d8c48a" }}>
                          Duration: {test.duration || "As instructed"}
                        </p>
                        <p style={{ color: "#d5dfec" }}>
                          Test published hai. Online Tests section se ise attempt karein.
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {selectedClass && (
              <div className="study-panel" style={resourcesCard}>
                <h2 style={sectionHeading}>📑 Other Study Materials</h2>

                {generalMaterials.length === 0 ? (
                  <p style={emptyText}>
                    Is class ke liye abhi koi additional published material nahi hai.
                  </p>
                ) : (
                  <div className="study-grid">
                    {generalMaterials.map(item => (
                      <div key={item.id} style={resourceCard}>
                        <div style={{ fontSize: "32px" }}>📄</div>
                        <h3 style={{ color: "#f3d47a" }}>
                          {item.title || "Study Material"}
                        </h3>
                        {item.subject && (
                          <p style={resourceType}>{item.subject}</p>
                        )}
                        {item.description && (
                          <p style={{ color: "#ddd", fontSize: "13px" }}>
                            {item.description}
                          </p>
                        )}
                        <button
                          className="study-open"
                          onClick={() => openLink(item.link)}
                          style={openButton}
                          disabled={!item.link}
                        >
                          Open Material →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!selectedClass && (
              <p style={bottomMessage}>
                Apni class select karein aur padhai shuru karein! 🌟
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const pageStyle = {
  minHeight: "100vh",
  background: "linear-gradient(135deg, #061329, #10264a, #07152d)",
  padding: "22px",
  fontFamily: "Arial, sans-serif",
  color: "white"
};

const containerStyle = {
  maxWidth: "1050px",
  margin: "auto"
};

const backButton = {
  padding: "11px 18px",
  background: "linear-gradient(135deg,#f2d58a,#c18b35)",
  color: "#071b3a",
  border: "1px solid #ffe5a6",
  borderRadius: "8px",
  fontWeight: "bold",
  cursor: "pointer"
};

const heroStyle = {
  textAlign: "center",
  padding: "28px 10px"
};

const headingStyle = {
  color: "#f3d47a",
  fontSize: "32px",
  margin: "10px 0"
};

const subtitleStyle = {
  letterSpacing: "3px",
  color: "white",
  fontWeight: "bold"
};

const selectionCard = {
  background: "#102747",
  border: "1px solid #b99a43",
  borderRadius: "16px",
  padding: "22px",
  marginTop: "15px"
};

const resourcesCard = {
  background: "#102747",
  border: "1px solid #b99a43",
  borderRadius: "16px",
  padding: "22px",
  marginTop: "22px"
};

const sectionHeading = {
  color: "#f3d47a",
  fontSize: "21px",
  margin: "22px 0 15px"
};

const selectStyle = {
  width: "100%",
  padding: "14px",
  borderRadius: "9px",
  border: "1px solid #d4af37",
  background: "#071b3a",
  color: "white",
  fontSize: "16px",
  outline: "none"
};

const choiceCard = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "17px",
  background: "#19385e",
  color: "white",
  border: "1px solid #647b9c",
  borderRadius: "12px",
  cursor: "pointer",
  fontSize: "15px",
  fontWeight: "bold",
  textAlign: "left",
  transition: "0.2s"
};

const activeChoice = {
  background: "#d4af37",
  color: "#071b3a",
  border: "2px solid #fff0b5"
};

const resourceCard = {
  background: "#19385e",
  border: "1px solid #b99a43",
  borderRadius: "12px",
  padding: "20px",
  textAlign: "center",
  overflowWrap: "anywhere"
};

const questionCard = {
  background: "#19385e",
  border: "1px solid #b99a43",
  borderRadius: "12px",
  padding: "18px",
  marginTop: "15px"
};

const optionButton = {
  padding: "13px",
  background: "#102747",
  color: "#fff",
  border: "1px solid #647b9c",
  borderRadius: "9px",
  cursor: "pointer",
  textAlign: "left",
  fontSize: "14px",
  transition: "0.2s"
};

const resourceType = {
  color: "#d8c48a",
  fontSize: "13px",
  textTransform: "uppercase",
  letterSpacing: "1px"
};

const openButton = {
  marginTop: "12px",
  padding: "11px 17px",
  background: "linear-gradient(135deg,#f2d58a,#c18b35)",
  color: "#071b3a",
  border: "1px solid #ffe5a6",
  borderRadius: "8px",
  fontWeight: "bold",
  cursor: "pointer"
};

const secondaryButton = {
  padding: "10px 15px",
  background: "#d4af37",
  color: "#071b3a",
  border: "1px solid #ffe5a6",
  borderRadius: "8px",
  fontWeight: "bold",
  cursor: "pointer"
};

const emptyText = {
  color: "#d7dce6",
  padding: "12px",
  background: "#19385e",
  borderRadius: "8px"
};

const messageStyle = {
  textAlign: "center",
  padding: "35px",
  color: "#f3d47a",
  fontSize: "17px"
};

const bottomMessage = {
  textAlign: "center",
  marginTop: "25px",
  color: "#f3d47a",
  fontSize: "17px"
};

export default StudentMaterials;
