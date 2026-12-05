
import { useState, useEffect, useMemo } from "react";
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  deleteDoc,
  updateDoc,
  doc,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";
import { db } from "../firebase";

function OnlineTests() {
  const [tab, setTab] = useState("pdf");
  const [tests, setTests] = useState([]);
  const [classes, setClasses] = useState([]);
  const [academicSubjects, setAcademicSubjects] = useState([]);
  const [academicChapters, setAcademicChapters] = useState([]);

  const [title, setTitle] = useState("");
  const [className, setClassName] = useState("Class 10");
  const [subject, setSubject] = useState("Science");
  const [chapterName, setChapterName] = useState("");
  const [pdfLink, setPdfLink] = useState("");
  const [duration, setDuration] = useState("120");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const navy = "#101b35";
  const gold = "#f5c451";

  const inputStyle = {
    width: "100%",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid #c9a747",
    background: "#ffffff",
    color: "#172033",
    fontSize: "15px",
    boxSizing: "border-box"
  };

  const buttonStyle = {
    padding: "11px 17px",
    border: "none",
    borderRadius: "8px",
    background: gold,
    color: "#172033",
    fontWeight: "bold",
    cursor: "pointer"
  };

  const normalize = (value = "") =>
    String(value)
      .trim()
      .toLowerCase()
      .replace(/^class\s*/i, "");

  const normalizeClass = (value = "") => {
    const number = normalize(value);
    return number ? `class ${number}` : "";
  };

  const classOptions = useMemo(() => {
    const standard = Array.from({ length: 7 }, (_, index) => ({
      value: `Class ${index + 6}`,
      label: `Class ${index + 6}`
    }));

    const saved = classes
      .map(item => {
        const value =
          item.name ||
          item.className ||
          item.title ||
          "";

        if (!value) return null;

        const number = normalize(value);

        return {
          value: `Class ${number}`,
          label: `Class ${number}`
        };
      })
      .filter(Boolean);

    const combined = [...standard, ...saved];
    return Array.from(
      new Map(combined.map(item => [item.value, item])).values()
    ).sort((a, b) => Number(normalize(a.value)) - Number(normalize(b.value)));
  }, [classes]);

  const subjectOptions = useMemo(() => {
    const savedSubjects = academicSubjects
      .filter(item =>
        normalizeClass(item.className) === normalizeClass(className)
      )
      .map(item =>
        item.name ||
        item.subjectName ||
        item.title ||
        ""
      )
      .filter(Boolean);

    const defaults = [
      "Science",
      "Social Science",
      "Hindi",
      "Urdu",
      "Maths",
      "English",
      "Maithili",
      "Arts",
      "Commerce",
      "Physics",
      "Chemistry",
      "Biology",
      "History",
      "Geography",
      "Politics",
      "Economics",
      "Other"
    ];

    const values = savedSubjects.length ? savedSubjects : defaults;

    return [...new Set(values)];
  }, [academicSubjects, className]);

  const chapterOptions = useMemo(() => {
    return academicChapters
      .filter(item =>
        normalizeClass(item.className) === normalizeClass(className) &&
        normalize(item.subjectName) === normalize(subject)
      )
      .map(item => item.name || item.chapterName || item.title || "")
      .filter(Boolean);
  }, [academicChapters, className, subject]);

  const loadAll = async () => {
    try {
      const [
        testSnapshot,
        classSnapshot,
        subjectSnapshot,
        chapterSnapshot
      ] = await Promise.all([
        getDocs(collection(db, "tests")),
        getDocs(collection(db, "academicClasses")),
        getDocs(collection(db, "academicSubjects")),
        getDocs(collection(db, "academicChapters"))
      ]);

      setTests(
        testSnapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );

      setClasses(
        classSnapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );

      setAcademicSubjects(
        subjectSnapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );

      setAcademicChapters(
        chapterSnapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        }))
      );
    } catch (error) {
      console.error(error);
      setMessage("Data load error: " + error.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!subjectOptions.includes(subject)) {
      setSubject(subjectOptions[0] || "Science");
    }
  }, [subjectOptions]);

  useEffect(() => {
    if (!chapterOptions.includes(chapterName)) {
      setChapterName("");
    }
  }, [chapterOptions]);

  const resetForm = () => {
    setTitle("");
    setPdfLink("");
    setChapterName("");
  };

  const getTestDetails = () => ({
    className,
    subject,
    subjectName: subject,
    chapterName: chapterName || "General"
  });

  // PDF test create
  const addPdfTest = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage("");

      if (!title.trim()) {
        throw new Error("Test ka naam likhiye.");
      }

      const url = new URL(pdfLink.trim());

      if (!["https:", "http:"].includes(url.protocol)) {
        throw new Error("Valid PDF link daliye.");
      }

      await addDoc(collection(db, "tests"), {
        title: title.trim(),
        ...getTestDetails(),
        type: "pdf",
        pdfLink: url.href,
        status: "draft",
        createdAt: serverTimestamp()
      });

      resetForm();
      setMessage("PDF test Draft mein save ho gaya. Publish karne ke baad students ko dikhega.");

      await loadAll();
    } catch (error) {
      setMessage("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Live CBT test create
  const addLiveTest = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage("");

      if (!title.trim()) {
        throw new Error("Test ka naam likhiye.");
      }

      const isScienceOrSocial =
        subject === "Science" ||
        subject === "Social Science";

      await addDoc(collection(db, "tests"), {
        title: title.trim(),
        ...getTestDetails(),
        type: "cbt",
        duration: Number(duration),
        totalQuestions: isScienceOrSocial ? 80 : 100,
        attemptLimit: isScienceOrSocial ? 40 : 50,
        negativeMarking: false,
        status: "draft",
        questions: [],
        answerKeySeparated: false,
        createdAt: serverTimestamp()
      });

      resetForm();
      setMessage("Live CBT test ka Draft ban gaya. Ab ismein questions add karne honge.");

      await loadAll();
    } catch (error) {
      setMessage("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // PDF publish
  const publishPdf = async (testId) => {
    if (!window.confirm("Kya PDF test students ke liye publish karna hai?")) {
      return;
    }

    try {
      setLoading(true);

      const testRef = doc(db, "tests", testId);
      const snapshot = await getDoc(testRef);

      if (!snapshot.exists()) {
        throw new Error("Test nahi mila.");
      }

      const data = snapshot.data();

      if (data.type !== "pdf" || !data.pdfLink) {
        throw new Error("PDF test ya PDF link nahi mila.");
      }

      if (data.status === "published") {
        throw new Error("Ye test pehle se published hai.");
      }

      await updateDoc(testRef, {
        status: "published",
        publishedAt: serverTimestamp()
      });

      setMessage("PDF test successfully publish ho gaya!");
      await loadAll();
    } catch (error) {
      setMessage("Publish error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Secure CBT publishing: answers alag collection mein
  const publishTest = async (testId) => {
    if (!window.confirm("Kya is CBT test ko publish karna hai?")) {
      return;
    }

    try {
      setLoading(true);

      const testRef = doc(db, "tests", testId);
      const snapshot = await getDoc(testRef);

      if (!snapshot.exists()) {
        throw new Error("Test nahi mila.");
      }

      const testData = snapshot.data();

      if (testData.type !== "cbt") {
        throw new Error("Ye CBT test nahi hai.");
      }

      if (testData.status === "published") {
        throw new Error("Ye test pehle se published hai.");
      }

      const questions = testData.questions || [];

      if (questions.length === 0) {
        throw new Error("Is test mein abhi questions nahi hain.");
      }

      const publicQuestions = questions.map(q => ({
        question: q.question,
        options: q.options
      }));

      const answerKey = questions.map(q => ({
        answer: q.answer,
        explanation: q.explanation || ""
      }));

      const batch = writeBatch(db);
      const answerKeyRef = doc(db, "testAnswerKeys", testId);

      batch.set(answerKeyRef, {
        testId,
        answers: answerKey,
        createdAt: serverTimestamp()
      });

      batch.update(testRef, {
        ...getTestDetailsFromTest(testData),
        questions: publicQuestions,
        totalQuestions: publicQuestions.length,
        status: "published",
        answerKeySeparated: true,
        publishedAt: serverTimestamp()
      });

      await batch.commit();

      setMessage("CBT test publish ho gaya! Answer key alag save hai.");
      await loadAll();
    } catch (error) {
      console.error(error);
      setMessage("Publish error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getTestDetailsFromTest = (data) => ({
    className: data.className || "Class 10",
    subject: data.subject || data.subjectName || "Science",
    subjectName: data.subjectName || data.subject || "Science",
    chapterName: data.chapterName || "General"
  });

  // Delete test + separate answer key
  const removeTest = async (id) => {
    if (!window.confirm("Kya ye test aur iski answer key delete karni hai?")) {
      return;
    }

    try {
      setLoading(true);

      await Promise.all([
        deleteDoc(doc(db, "tests", id)),
        deleteDoc(doc(db, "testAnswerKeys", id))
      ]);

      setMessage("Test aur uski answer key delete ho gayi.");
      await loadAll();
    } catch (error) {
      setMessage("Delete error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderClassSubjectChapter = () => (
    <>
      <label style={{ color: "#ffffff" }}>Select Class</label>
      <select
        style={inputStyle}
        value={className}
        onChange={e => setClassName(e.target.value)}
        required
      >
        {classOptions.map(item => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>

      <label style={{ color: "#ffffff" }}>Select Subject</label>
      <select
        style={inputStyle}
        value={subject}
        onChange={e => setSubject(e.target.value)}
        required
      >
        {subjectOptions.map(item => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>

      <label style={{ color: "#ffffff" }}>
        Select Chapter (Optional)
      </label>
      <select
        style={inputStyle}
        value={chapterName}
        onChange={e => setChapterName(e.target.value)}
      >
        <option value="">General / No Chapter</option>
        {chapterOptions.map(item => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>

      {chapterOptions.length === 0 && (
        <small style={{ color: "#ffda83" }}>
          Is class aur subject ke chapters Admin ke Chapter Management mein add karne ke baad yahan dikhenge.
        </small>
      )}
    </>
  );

  return (
    <div
      style={{
        background: navy,
        color: "#ffffff",
        padding: "22px",
        borderRadius: "14px",
        minHeight: "500px"
      }}
    >
      <h2 style={{ color: gold, marginTop: 0 }}>
        Online Test Management
      </h2>

      <p style={{ color: "#dce5f5", lineHeight: 1.6 }}>
        Class, subject aur chapter select karke PDF ya Live CBT test banayein.
        Draft test students ko nahi dikhega.
      </p>

      <div
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "22px"
        }}
      >
        <button
          style={{
            ...buttonStyle,
            background: tab === "pdf" ? gold : "#263b5e",
            color: tab === "pdf" ? navy : "#ffffff"
          }}
          onClick={() => setTab("pdf")}
        >
          Test PDF Upload
        </button>

        <button
          style={{
            ...buttonStyle,
            background: tab === "cbt" ? gold : "#263b5e",
            color: tab === "cbt" ? navy : "#ffffff"
          }}
          onClick={() => setTab("cbt")}
        >
          Create Live CBT Test
        </button>

        <button
          style={{
            ...buttonStyle,
            background: tab === "list" ? gold : "#263b5e",
            color: tab === "list" ? navy : "#ffffff"
          }}
          onClick={() => {
            setTab("list");
            loadAll();
          }}
        >
          All Tests
        </button>
      </div>

      {tab === "pdf" && (
        <form
          onSubmit={addPdfTest}
          style={{
            display: "grid",
            gap: "13px",
            maxWidth: "500px"
          }}
        >
          <h3 style={{ color: gold }}>Upload Test PDF</h3>

          {renderClassSubjectChapter()}

          <label style={{ color: "#ffffff" }}>Test Name</label>
          <input
            style={inputStyle}
            placeholder="Test ka naam"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
          />

          <label style={{ color: "#ffffff" }}>Google Drive PDF Link</label>
          <input
            style={inputStyle}
            placeholder="Google Drive PDF link"
            value={pdfLink}
            onChange={e => setPdfLink(e.target.value)}
            required
          />

          <button style={buttonStyle} disabled={loading}>
            {loading ? "Saving..." : "Save PDF Test as Draft"}
          </button>
        </form>
      )}

      {tab === "cbt" && (
        <form
          onSubmit={addLiveTest}
          style={{
            display: "grid",
            gap: "13px",
            maxWidth: "500px"
          }}
        >
          <h3 style={{ color: gold }}>Create Live CBT Test</h3>

          {renderClassSubjectChapter()}

          <label style={{ color: "#ffffff" }}>Test Name</label>
          <input
            style={inputStyle}
            placeholder="Test ka naam"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
          />

          <label style={{ color: "#ffffff" }}>Test Duration</label>
          <select
            style={inputStyle}
            value={duration}
            onChange={e => setDuration(e.target.value)}
          >
            <option value="60">1 Hour</option>
            <option value="90">1.5 Hours</option>
            <option value="120">2 Hours</option>
            <option value="150">2.5 Hours</option>
            <option value="180">3 Hours</option>
          </select>

          <div
            style={{
              background: "#1d2d50",
              border: "1px solid #d6ad45",
              padding: "14px",
              borderRadius: "9px",
              lineHeight: 1.9
            }}
          >
            <strong style={{ color: gold }}>Test Settings</strong>
            <br />
            Total questions: {
              subject === "Science" || subject === "Social Science"
                ? 80
                : 100
            }
            <br />
            Maximum attempts: {
              subject === "Science" || subject === "Social Science"
                ? 40
                : 50
            }
            <br />
            Maths timing: 1.5 minutes per question
            <br />
            Other subjects: 1.25 minutes per question
            <br />
            Negative marking: No
          </div>

          <button style={buttonStyle} disabled={loading}>
            {loading ? "Saving..." : "Create CBT Test Draft"}
          </button>
        </form>
      )}

      {tab === "list" && (
        <div style={{ marginTop: "20px" }}>
          <h3 style={{ color: gold }}>
            All Tests ({tests.length})
          </h3>

          {tests.length === 0 && (
            <p style={{ color: "#ffffff" }}>
              Abhi koi test nahi mila.
            </p>
          )}

          {tests.map(test => (
            <div
              key={test.id}
              style={{
                background: "#1d2d50",
                border: "1px solid #d6ad45",
                padding: "16px",
                marginBottom: "13px",
                borderRadius: "10px",
                color: "#ffffff"
              }}
            >
              <strong
                style={{
                  color: gold,
                  fontSize: "18px"
                }}
              >
                {test.title || "Untitled Test"}
              </strong>

              <p style={{ lineHeight: 1.8 }}>
                <strong>Class:</strong> {test.className || "Not specified"}
                <br />
                <strong>Subject:</strong> {test.subject || test.subjectName || "Not specified"}
                <br />
                <strong>Chapter:</strong> {test.chapterName || "General"}
                <br />
                <strong>Type:</strong> {test.type === "pdf" ? "PDF Test" : "Live CBT Test"}
                <br />
                <strong>Status:</strong>{" "}
                <span style={{
                  color: test.status === "published" ? "#70e5a0" : "#ffcf65"
                }}>
                  {test.status || "Draft"}
                </span>
              </p>

              {test.type === "pdf" && test.pdfLink && (
                <div style={{ marginBottom: "12px" }}>
                  <a
                    href={test.pdfLink}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#8ecbff" }}
                  >
                    Open PDF
                  </a>

                  <br />

                  <button
                    onClick={() => publishPdf(test.id)}
                    disabled={loading || test.status === "published"}
                    style={{
                      ...buttonStyle,
                      background: "#16834a",
                      color: "#ffffff",
                      marginTop: "10px",
                      opacity: test.status === "published" ? 0.6 : 1
                    }}
                  >
                    {test.status === "published" ? "Published" : "Publish PDF"}
                  </button>
                </div>
              )}

              {test.type === "cbt" && (
                <div style={{ marginBottom: "12px" }}>
                  <p>
                    {test.totalQuestions || 0} Questions
                    {" | "}
                    Attempt limit: {test.attemptLimit || 0}
                    <br />
                    Duration: {test.duration || 120} minutes
                  </p>

                  <button
                    onClick={() => publishTest(test.id)}
                    disabled={loading || test.status === "published"}
                    style={{
                      ...buttonStyle,
                      background: "#16834a",
                      color: "#ffffff",
                      opacity: test.status === "published" ? 0.6 : 1
                    }}
                  >
                    {test.status === "published" ? "Published" : "Publish CBT Test"}
                  </button>

                  {test.status !== "published" && (
                    <p style={{ color: "#ffda83", fontSize: "13px" }}>
                      Publish karne se pehle is test mein questions add karna zaroori hai.
                    </p>
                  )}
                </div>
              )}

              <button
                onClick={() => removeTest(test.id)}
                disabled={loading}
                style={{
                  ...buttonStyle,
                  background: "#d93636",
                  color: "#ffffff",
                  marginTop: "8px"
                }}
              >
                Delete Test
              </button>
            </div>
          ))}
        </div>
      )}

      {message && (
        <p
          style={{
            marginTop: "18px",
            padding: "12px",
            borderRadius: "8px",
            background: "#263b5e",
            color: "#ffffff",
            lineHeight: 1.6
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export default OnlineTests;
