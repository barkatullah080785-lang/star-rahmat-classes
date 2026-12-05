
import { useState, useEffect, useMemo } from "react";
import StudentTests from "./StudentTests";
import StudentMaterials from "./StudentMaterials";
import StudentLearningReels from "./StudentLearningReels";
import StudentBookmarks from "../StudentBookmarks";
import RahmatSirAI from "./RahmatSirAI";
import { signOut } from "firebase/auth";
import {
  auth,
  db,
  model
} from "../firebase";
import {
  collection,
  getDocs
} from "firebase/firestore";

/* =====================================================
   COMMON HELPERS
===================================================== */

const normalizeClass = value =>
  String(value || "")
    .toLowerCase()
    .replace(/class/g, "")
    .replace(/\s+/g, "")
    .trim();

const formatDate = value => {
  if (!value) return "Not specified";

  if (typeof value === "object" && value.toDate) {
    return value.toDate().toLocaleDateString("en-IN");
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-IN");
};

const getPercentage = attempt => {
  const direct = Number(attempt.percentage);

  if (Number.isFinite(direct) && attempt.percentage !== undefined) {
    return Math.max(0, Math.min(100, direct));
  }

  const obtained = Number(
    attempt.obtainedMarks ??
    attempt.marksObtained ??
    attempt.score ??
    attempt.totalScore ??
    0
  );

  const total = Number(
    attempt.totalMarks ??
    attempt.maxMarks ??
    attempt.marks ??
    0
  );

  if (total > 0) {
    return Math.max(0, Math.min(100, (obtained / total) * 100));
  }

  return 0;
};

const isPublishedResult = item =>
  item.resultPublished === true ||
  item.published === true ||
  item.resultStatus === "published";

/* =====================================================
   STUDENT ACADEMIC SECTIONS
===================================================== */

function StudentAcademicSections({ type, student }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attendance, setAttendance] = useState([]);
  const [homework, setHomework] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [students, setStudents] = useState([]);
  const [lastUpdated, setLastUpdated] = useState("");

  const studentUid =
    auth.currentUser?.uid ||
    student?.uid ||
    student?.userId ||
    "";

  const studentPhone = String(student?.phone || "").replace(/\D/g, "");
  const studentClass = student?.className || student?.class || "";

  const loadAcademicData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        attendanceSnap,
        homeworkSnap,
        attemptsSnap,
        studentsSnap
      ] = await Promise.all([
        getDocs(collection(db, "attendance")),
        getDocs(collection(db, "homework")),
        getDocs(collection(db, "testAttempts")),
        getDocs(collection(db, "students"))
      ]);

      const attendanceData = attendanceSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      const homeworkData = homeworkSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      const attemptsData = attemptsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      const studentsData = studentsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setAttendance(attendanceData);
      setHomework(homeworkData);
      setAttempts(attemptsData);
      setStudents(studentsData);
      setLastUpdated(new Date().toLocaleTimeString("en-IN"));
    } catch (err) {
      console.error("Student academic data error:", err);
      setError(
        "Data load nahi ho paya. Firebase Firestore rules aur internet connection check karein."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAcademicData();
  }, [studentUid]);

  const studentDocument = useMemo(() => {
    return students.find(item =>
      item.uid === studentUid ||
      item.userId === studentUid ||
      item.id === studentUid ||
      (
        studentPhone &&
        String(item.phone || "").replace(/\D/g, "") === studentPhone
      )
    );
  }, [students, studentUid, studentPhone]);

  const studentDocId = studentDocument?.id || student?.id || "";

  const belongsToStudent = item => {
    const ids = [
      item.studentUid,
      item.uid,
      item.userId,
      item.studentId,
      item.studentDocId
    ].filter(Boolean).map(String);

    if (
      studentUid &&
      ids.includes(String(studentUid))
    ) return true;

    if (
      studentDocId &&
      ids.includes(String(studentDocId))
    ) return true;

    const recordPhone = String(item.phone || item.studentPhone || "")
      .replace(/\D/g, "");

    if (studentPhone && recordPhone && studentPhone === recordPhone) {
      return true;
    }

    return false;
  };

  const myAttendance = useMemo(() => {
    return attendance
      .filter(belongsToStudent)
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }, [attendance, studentUid, studentDocId, studentPhone]);

  const attendanceCounts = useMemo(() => {
    const present = myAttendance.filter(
      item => String(item.status || "").toLowerCase() === "present"
    ).length;

    const absent = myAttendance.filter(
      item => String(item.status || "").toLowerCase() === "absent"
    ).length;

    const leave = myAttendance.filter(
      item => String(item.status || "").toLowerCase() === "leave"
    ).length;

    const total = present + absent + leave;

    return {
      present,
      absent,
      leave,
      total,
      percentage: total ? Math.round((present / total) * 100) : 0
    };
  }, [myAttendance]);

  const myHomework = useMemo(() => {
    const myClass = normalizeClass(studentClass);

    return homework
      .filter(item => {
        const status = String(item.status || "").toLowerCase();

        if (status !== "published") return false;

        const assignedClass = normalizeClass(item.className);

        return (
          !assignedClass ||
          assignedClass === "all" ||
          assignedClass === "allclasses" ||
          assignedClass === myClass
        );
      })
      .sort((a, b) =>
        String(a.dueDate || "").localeCompare(String(b.dueDate || ""))
      );
  }, [homework, studentClass]);

  const myAttempts = useMemo(() => {
    return attempts
      .filter(item => belongsToStudent(item))
      .filter(isPublishedResult)
      .sort((a, b) => {
        const dateA = a.createdAt?.seconds || 0;
        const dateB = b.createdAt?.seconds || 0;
        return dateB - dateA;
      });
  }, [attempts, studentUid, studentDocId, studentPhone]);

  const performanceSummary = useMemo(() => {
    if (!myAttempts.length) {
      return {
        total: 0,
        average: 0,
        best: 0
      };
    }

    const scores = myAttempts.map(getPercentage);

    return {
      total: scores.length,
      average: Math.round(
        scores.reduce((sum, value) => sum + value, 0) / scores.length
      ),
      best: Math.round(Math.max(...scores))
    };
  }, [myAttempts]);

  const leaderboard = useMemo(() => {
    const classValue = normalizeClass(studentClass);

    const published = attempts.filter(isPublishedResult);

    const classAttempts = published.filter(item => {
      const attemptClass = normalizeClass(
        item.className || item.studentClass
      );

      if (!classValue) return true;

      return !attemptClass || attemptClass === classValue;
    });

    const grouped = {};

    classAttempts.forEach(item => {
      const key = String(
        item.studentUid ||
        item.uid ||
        item.userId ||
        item.studentDocId ||
        item.studentId ||
        item.studentName ||
        item.name ||
        "unknown"
      );

      if (key === "unknown") return;

      if (!grouped[key]) {
        grouped[key] = {
          key,
          name:
            item.studentName ||
            item.name ||
            "Student",
          total: 0,
          count: 0,
          best: 0
        };
      }

      const score = getPercentage(item);

      grouped[key].total += score;
      grouped[key].count += 1;
      grouped[key].best = Math.max(grouped[key].best, score);
    });

    return Object.values(grouped)
      .map(item => ({
        ...item,
        average: Math.round(item.total / item.count)
      }))
      .sort((a, b) => b.average - a.average);
  }, [attempts, studentClass]);

  const myRank = useMemo(() => {
    const found = leaderboard.findIndex(item =>
      (
        studentUid &&
        item.key === String(studentUid)
      ) ||
      (
        studentDocId &&
        item.key === String(studentDocId)
      ) ||
      (
        student?.name &&
        item.name === student.name
      )
    );

    return found >= 0 ? found + 1 : null;
  }, [leaderboard, studentUid, studentDocId, student?.name]);

  const pageInfo = {
    attendance: {
      icon: "📅",
      title: "My Attendance",
      subtitle: "Apni daily attendance aur class presence dekhiye."
    },
    performance: {
      icon: "📊",
      title: "My Performance",
      subtitle: "Apne published test results aur progress dekhiye."
    },
    leaderboard: {
      icon: "🏆",
      title: "Live Leaderboard",
      subtitle: "Apni class ke students ke saath apni ranking dekhiye."
    },
    homework: {
      icon: "📚",
      title: "Homework & Assignment",
      subtitle: "Teacher ke publish kiye homework aur assignments dekhiye."
    }
  };

  const info = pageInfo[type];

  const cardStyle = {
    background: "white",
    border: "1px solid #e3d6ad",
    borderRadius: 14,
    padding: 18,
    boxShadow: "0 5px 18px #071b3a0c"
  };

  if (!info) return null;

  return (
    <div className="student-feature-page">
      <div className="student-feature-heading">
        <div className="student-feature-icon">{info.icon}</div>
        <div>
          <span>STAR RAHMAT CLASSES</span>
          <h2>{info.title}</h2>
          <p>{info.subtitle}</p>
        </div>
      </div>

      <div className="academic-toolbar">
        <span>
          {student?.name || "Student"} • Class {studentClass || "—"}
        </span>

        <button
          type="button"
          onClick={loadAcademicData}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh Data"}
        </button>
      </div>

      {lastUpdated && (
        <p className="academic-updated">
          Last updated: {lastUpdated}
        </p>
      )}

      {loading && (
        <div className="academic-message">
          <div style={{ fontSize: 35 }}>⏳</div>
          <h3>Data load ho raha hai...</h3>
          <p>Kripya thoda intezar karein.</p>
        </div>
      )}

      {!loading && error && (
        <div className="academic-message academic-error">
          <div style={{ fontSize: 35 }}>⚠️</div>
          <h3>Data load nahi hua</h3>
          <p>{error}</p>
          <button onClick={loadAcademicData} type="button">
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && type === "attendance" && (
        <>
          <div className="academic-stats-grid">
            <div className="academic-stat">
              <span>Present</span>
              <strong>{attendanceCounts.present}</strong>
              <small>✅ Days</small>
            </div>
            <div className="academic-stat">
              <span>Absent</span>
              <strong>{attendanceCounts.absent}</strong>
              <small>❌ Days</small>
            </div>
            <div className="academic-stat">
              <span>Leave</span>
              <strong>{attendanceCounts.leave}</strong>
              <small>🟡 Days</small>
            </div>
            <div className="academic-stat">
              <span>Attendance</span>
              <strong>{attendanceCounts.percentage}%</strong>
              <small>Overall</small>
            </div>
          </div>

          <div className="academic-white-box">
            <h3>📅 Attendance History</h3>

            {myAttendance.length === 0 ? (
              <div className="academic-empty">
                <div>📭</div>
                <h3>Abhi attendance record nahi mila</h3>
                <p>Teacher ke attendance mark karne ke baad yahan record dikhega.</p>
              </div>
            ) : (
              <div className="academic-table-wrap">
                <table className="academic-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Class</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myAttendance.map(item => (
                      <tr key={item.id}>
                        <td>{formatDate(item.date)}</td>
                        <td>{item.className || studentClass || "—"}</td>
                        <td>
                          <span className={`academic-status ${String(item.status || "").toLowerCase()}`}>
                            {item.status || "Not marked"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {!loading && !error && type === "performance" && (
        <>
          <div className="academic-stats-grid">
            <div className="academic-stat">
              <span>Published Tests</span>
              <strong>{performanceSummary.total}</strong>
              <small>📝 Tests</small>
            </div>
            <div className="academic-stat">
              <span>Average Score</span>
              <strong>{performanceSummary.average}%</strong>
              <small>📊 Average</small>
            </div>
            <div className="academic-stat">
              <span>Best Score</span>
              <strong>{performanceSummary.best}%</strong>
              <small>🏆 Highest</small>
            </div>
          </div>

          <div className="academic-white-box">
            <h3>📊 My Test Results</h3>

            {myAttempts.length === 0 ? (
              <div className="academic-empty">
                <div>📘</div>
                <h3>Abhi published result nahi mila</h3>
                <p>Test ka result Admin/Teacher publish karenge, tab yahan dikhega.</p>
              </div>
            ) : (
              <div className="academic-table-wrap">
                <table className="academic-table">
                  <thead>
                    <tr>
                      <th>Test</th>
                      <th>Subject</th>
                      <th>Marks</th>
                      <th>Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myAttempts.map(item => {
                      const obtained = item.obtainedMarks ??
                        item.marksObtained ??
                        item.score ??
                        item.totalScore ??
                        "—";

                      const total = item.totalMarks ??
                        item.maxMarks ??
                        item.marks ??
                        "—";

                      return (
                        <tr key={item.id}>
                          <td>{item.testTitle || item.testName || item.title || "Online Test"}</td>
                          <td>{item.subjectName || item.subject || "—"}</td>
                          <td>{obtained} / {total}</td>
                          <td>
                            <strong>{Math.round(getPercentage(item))}%</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {!loading && !error && type === "leaderboard" && (
        <>
          <div className="academic-rank-banner">
            <div style={{ fontSize: 42 }}>🏆</div>
            <div>
              <span>YOUR CLASS RANK</span>
              <h2>{myRank ? `#${myRank}` : "Not Ranked Yet"}</h2>
              <p>
                {myRank
                  ? "Bahut achha! Apni mehnat jaari rakhein."
                  : "Aapka published test result aane par rank dikhegi."}
              </p>
            </div>
          </div>

          <div className="academic-white-box">
            <h3>🏅 Class Leaderboard</h3>

            {leaderboard.length === 0 ? (
              <div className="academic-empty">
                <div>🏆</div>
                <h3>Leaderboard abhi available nahi hai</h3>
                <p>Students ke test results publish hone ke baad ranking banegi.</p>
              </div>
            ) : (
              <div className="academic-table-wrap">
                <table className="academic-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Student</th>
                      <th>Tests</th>
                      <th>Average</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((item, index) => (
                      <tr
                        key={item.key}
                        className={
                          (
                            studentUid && item.key === String(studentUid)
                          ) ||
                          (
                            studentDocId && item.key === String(studentDocId)
                          ) ||
                          (
                            student?.name && item.name === student.name
                          )
                            ? "academic-my-rank"
                            : ""
                        }
                      >
                        <td>
                          {index === 0 ? "🥇" :
                            index === 1 ? "🥈" :
                              index === 2 ? "🥉" : `#${index + 1}`}
                        </td>
                        <td>{item.name}</td>
                        <td>{item.count}</td>
                        <td><strong>{item.average}%</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {!loading && !error && type === "homework" && (
        <div className="academic-white-box">
          <h3>📚 Published Homework & Assignments</h3>

          {myHomework.length === 0 ? (
            <div className="academic-empty">
              <div>📭</div>
              <h3>Abhi koi homework publish nahi hua</h3>
              <p>Teacher homework publish karenge to yahan dikhai dega.</p>
            </div>
          ) : (
            <div className="homework-list">
              {myHomework.map(item => (
                <div className="homework-card" key={item.id}>
                  <div className="homework-card-top">
                    <span>📘 {item.subjectName || "General"}</span>
                    <span className="homework-published">Published</span>
                  </div>

                  <h3>{item.title || "Homework Assignment"}</h3>

                  <p>{item.instructions || "Teacher ne homework diya hai."}</p>

                  <div className="homework-meta">
                    <span>📅 Due: {formatDate(item.dueDate)}</span>
                    <span>🏫 Class: {item.className || studentClass || "All Classes"}</span>
                  </div>

                  {item.link && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      className="homework-open-link"
                    >
                      Open Assignment / Material →
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="academic-bottom-note">
        ✨ STAR RAHMAT CLASSES — Learn with dedication, achieve with confidence.
      </div>

      <style>{`
        .academic-toolbar {
          display:flex;
          justify-content:space-between;
          align-items:center;
          flex-wrap:wrap;
          gap:12px;
          background:white;
          padding:14px 17px;
          border:1px solid #e3d6ad;
          border-radius:12px;
          margin-bottom:8px;
          font-size:13px;
          font-weight:bold;
        }
        .academic-toolbar button,
        .academic-message button {
          background:#071b3a;
          color:#f5d77a;
          border:1px solid #c49a2e;
          border-radius:8px;
          padding:10px 15px;
          cursor:pointer;
          font-weight:bold;
        }
        .academic-toolbar button:disabled {
          opacity:.6;
          cursor:wait;
        }
        .academic-updated {
          text-align:right;
          color:#647187;
          font-size:11px;
          margin:8px 3px 15px;
        }
        .academic-stats-grid {
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:13px;
          margin:18px 0;
        }
        .academic-stat {
          background:white;
          border:1px solid #e3d6ad;
          border-radius:14px;
          padding:18px 12px;
          text-align:center;
          box-shadow:0 5px 18px #071b3a0c;
        }
        .academic-stat span {
          display:block;
          color:#647187;
          font-size:12px;
          font-weight:bold;
        }
        .academic-stat strong {
          display:block;
          color:#071b3a;
          font-size:29px;
          margin:10px 0 5px;
        }
        .academic-stat small {
          color:#a17b1e;
          font-size:11px;
        }
        .academic-white-box {
          background:white;
          border:1px solid #e3d6ad;
          border-radius:15px;
          padding:20px;
          margin-top:18px;
          box-shadow:0 5px 18px #071b3a0c;
        }
        .academic-white-box h3 {
          margin:0 0 18px;
          color:#071b3a;
          font-size:18px;
        }
        .academic-table-wrap {
          overflow-x:auto;
          width:100%;
        }
        .academic-table {
          width:100%;
          border-collapse:collapse;
          min-width:480px;
          font-size:13px;
        }
        .academic-table th {
          background:#071b3a;
          color:#f5d77a;
          text-align:left;
          padding:13px 11px;
        }
        .academic-table td {
          padding:13px 11px;
          border-bottom:1px solid #edf0f5;
          color:#35445b;
        }
        .academic-status {
          display:inline-block;
          padding:5px 9px;
          border-radius:20px;
          font-size:11px;
          font-weight:bold;
          text-transform:capitalize;
        }
        .academic-status.present {
          background:#e5f6ee;
          color:#167044;
        }
        .academic-status.absent {
          background:#ffeded;
          color:#b42318;
        }
        .academic-status.leave {
          background:#fff4d9;
          color:#896615;
        }
        .academic-empty,
        .academic-message {
          text-align:center;
          padding:30px 15px;
          color:#647187;
          background:#f8f9fc;
          border-radius:12px;
          line-height:1.7;
        }
        .academic-empty > div {
          font-size:40px;
        }
        .academic-empty h3,
        .academic-message h3 {
          color:#071b3a;
          margin:10px 0 5px;
        }
        .academic-error {
          background:#fff2f0;
          border:1px solid #f2c7c1;
        }
        .academic-rank-banner {
          display:flex;
          align-items:center;
          gap:20px;
          padding:22px;
          border-radius:16px;
          color:white;
          background:linear-gradient(120deg,#071b3a,#1b4777);
          border:1px solid #c49a2e;
          margin:18px 0;
        }
        .academic-rank-banner span {
          color:#f5d77a;
          font-size:11px;
          letter-spacing:2px;
          font-weight:bold;
        }
        .academic-rank-banner h2 {
          font-size:30px;
          margin:6px 0;
        }
        .academic-rank-banner p {
          margin:0;
          color:#d5dfef;
          font-size:13px;
        }
        .academic-my-rank {
          background:#fff8e7;
        }
        .homework-list {
          display:grid;
          gap:15px;
        }
        .homework-card {
          padding:18px;
          border:1px solid #e3d6ad;
          border-radius:13px;
          background:#fff;
        }
        .homework-card-top {
          display:flex;
          justify-content:space-between;
          flex-wrap:wrap;
          gap:10px;
          color:#8b681b;
          font-size:12px;
          font-weight:bold;
        }
        .homework-published {
          color:#167044;
          background:#e5f6ee;
          padding:5px 9px;
          border-radius:20px;
        }
        .homework-card h3 {
          color:#071b3a;
          margin:13px 0 8px;
        }
        .homework-card p {
          color:#647187;
          line-height:1.7;
          font-size:13px;
          white-space:pre-wrap;
        }
        .homework-meta {
          display:flex;
          flex-wrap:wrap;
          gap:15px;
          color:#647187;
          font-size:12px;
          margin:14px 0;
        }
        .homework-open-link {
          display:inline-block;
          color:#8b681b;
          font-size:13px;
          font-weight:bold;
          text-decoration:none;
          margin-top:8px;
        }
        .homework-open-link:hover {
          text-decoration:underline;
        }
        .academic-bottom-note {
          text-align:center;
          color:#8b681b;
          font-size:11px;
          margin:25px 0 10px;
        }
        @media(max-width:700px) {
          .academic-stats-grid {
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:10px;
          }
          .academic-stat {
            padding:15px 8px;
          }
          .academic-stat strong {
            font-size:25px;
          }
          .academic-white-box {
            padding:14px;
          }
          .academic-rank-banner {
            padding:17px;
          }
        }
      `}</style>
    </div>
  );
}

/* =====================================================
   MAIN STUDENT DASHBOARD
===================================================== */

function StudentDashboard({
  student,
  onLogout,
  onHome,
  initialSection = "home"
}) {
  const [section, setSection] = useState(initialSection);
  const [showProfile, setShowProfile] = useState(false);
  const [currentShayari, setCurrentShayari] = useState(0);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiShayaris, setAiShayaris] = useState([]);

  const [plannerHours, setPlannerHours] = useState("3");
  const [plannerSubjects, setPlannerSubjects] = useState("");
  const [plannerGoal, setPlannerGoal] = useState("");
  const [studyPlan, setStudyPlan] = useState([]);
  const [plannerMessage, setPlannerMessage] = useState("");

  const defaultShayaris = [
    "मंज़िल उन्हीं को मिलती है, जिनके सपनों में जान होती है। हौसलों से ही हर मुश्किल आसान होती है।",
    "किताबों से दोस्ती कर लो, कामयाबी करीब आएगी। मेहनत की हर एक बूंद, कल रंग जरूर लाएगी।",
    "आज की मेहनत कल की पहचान बनेगी, आपकी लगन ही आपकी उड़ान बनेगी।",
    "रुकना नहीं है मुश्किलों के डर से, जीत मिलती है हमेशा मेहनत करने से।",
    "सपने वो नहीं जो सोते वक्त आते हैं, सपने वो हैं जो सोने नहीं देते हैं।",
    "हर सुबह एक नया अवसर लाती है, मेहनत करने वालों की किस्मत जगाती है।",
    "छोटे कदम ही बड़ी मंज़िल तक ले जाते हैं, जो मेहनत करते हैं वही इतिहास बनाते हैं।"
  ];

  const shayaris = aiShayaris.length > 0
    ? aiShayaris
    : defaultShayaris;

  useEffect(() => {
    setSection(initialSection || "home");
  }, [initialSection]);

  useEffect(() => {
    let active = true;

    async function generateShayaris() {
      try {
        const result = await model.generateContent(
          "STAR RAHMAT CLASSES ke students ke liye Hindi mein 7 original, inspiring, meaningful motivational shayari likho. Har shayari 2 lines ki ho. Padhai, mehnat, discipline, success aur dreams par ho. Har shayari ko ||| se separate karo. Sirf shayari do, numbering ya heading nahi."
        );

        const generatedText = result.response.text();

        const newShayaris = generatedText
          .split("|||")
          .map(item => item.trim().replace(/^[-\d.)\s]+/, ""))
          .filter(item => item.length > 10);

        if (active && newShayaris.length > 0) {
          setAiShayaris(newShayaris);
        }
      } catch (error) {
        console.error("AI Shayari generation error:", error);
      } finally {
        if (active) setAiLoading(false);
      }
    }

    generateShayaris();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (shayaris.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentShayari(previous =>
        (previous + 1) % shayaris.length
      );
    }, 9000);

    return () => clearInterval(timer);
  }, [shayaris.length]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      onLogout?.();
    } catch (error) {
      console.error("Logout error:", error);
      alert("Logout nahi ho paya. Dobara koshish karein.");
    }
  };

  const goHome = () => {
    setSection("home");
    setShowProfile(false);
  };

  const makeStudyPlan = () => {
    const hours = Number(plannerHours);

    if (!hours || hours < 1 || hours > 15) {
      setPlannerMessage("Kripya 1 se 15 ghante ke beech sahi time chunein.");
      return;
    }

    const subjects = plannerSubjects
      .split(",")
      .map(item => item.trim())
      .filter(Boolean);

    if (subjects.length === 0) {
      setPlannerMessage("Kam se kam ek subject ka naam likhiye.");
      return;
    }

    const totalMinutes = hours * 60;
    const breakMinutes = Math.max(10, Math.round(totalMinutes * 0.1));
    const studyMinutes = totalMinutes - breakMinutes;
    const eachSubject = Math.floor(studyMinutes / subjects.length);

    const plan = subjects.map((subject, index) => ({
      subject,
      minutes: eachSubject + (
        index === subjects.length - 1
          ? studyMinutes - eachSubject * subjects.length
          : 0
      )
    }));

    setStudyPlan(plan);
    setPlannerMessage("Aapka study plan taiyar hai. Roz ise follow karein!");
  };

  const featureInfo = {
    attendance: {
      icon: "📅",
      title: "My Attendance"
    },
    performance: {
      icon: "📊",
      title: "My Performance"
    },
    leaderboard: {
      icon: "🏆",
      title: "Live Leaderboard"
    },
    homework: {
      icon: "📚",
      title: "Homework & Assignment"
    }
  };

  const FeatureCard = ({
    icon,
    title,
    description,
    color,
    onClick
  }) => (
    <button
      className="student-card"
      type="button"
      onClick={onClick}
    >
      <div
        className="student-card-icon"
        style={{ background: color }}
      >
        {icon}
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <span className="student-card-link">Open Section →</span>
    </button>
  );

  if (section === "tests") {
    return (
      <div className="student-page">
        <div className="student-subnav">
          <button onClick={goHome}>← Dashboard</button>
          <button onClick={onHome}>🏠 Website Home</button>
        </div>
        <StudentTests onBack={goHome} />
      </div>
    );
  }

  if (section === "materials") {
    return (
      <div className="student-page">
        <div className="student-subnav">
          <button onClick={goHome}>← Dashboard</button>
          <button onClick={onHome}>🏠 Website Home</button>
        </div>
        <StudentMaterials onBack={goHome} />
      </div>
    );
  }

  if (section === "reels") {
    return (
      <StudentLearningReels
        student={student}
        onHome={onHome}
        onDashboard={goHome}
      />
    );
  }

  if (section === "bookmarks") {
    return (
      <div className="student-page">
        <div className="student-subnav">
          <button onClick={goHome}>← Dashboard</button>
          <button onClick={onHome}>🏠 Website Home</button>
        </div>
        <StudentBookmarks onBack={goHome} />
      </div>
    );
  }

  if (section === "rahmat-ai") {
    return (
      <div className="student-ai-page">
        <div className="student-ai-topbar">
          <button onClick={goHome}>← Student Dashboard</button>
          <button onClick={onHome}>🏠 Website Home</button>
        </div>
        <RahmatSirAI student={student} onBack={goHome} />
      </div>
    );
  }

  if (featureInfo[section]) {
    return (
      <div className="student-page">
        <div className="student-subnav">
          <button onClick={goHome}>← Dashboard</button>
          <button onClick={onHome}>🏠 Website Home</button>
        </div>

        <StudentAcademicSections
          type={section}
          student={student}
        />

        <nav className="student-bottom-nav">
          <button onClick={goHome} type="button">
            <span>📊</span>Dashboard
          </button>
          <button onClick={() => setSection("materials")} type="button">
            <span>📚</span>Materials
          </button>
          <button onClick={() => setSection("tests")} type="button">
            <span>📝</span>Tests
          </button>
          <button onClick={() => setSection("reels")} type="button">
            <span>⭐</span>Reels
          </button>
          <button onClick={() => setSection("bookmarks")} type="button">
            <span>🔖</span>Saved
          </button>
        </nav>

        <style>{`
          .student-bottom-nav {
            display:none;
          }
          @media(max-width:600px) {
            .student-bottom-nav {
              display:flex;
              position:fixed;
              z-index:1000;
              bottom:0;
              left:0;
              right:0;
              justify-content:space-around;
              align-items:center;
              background:#071b3a;
              border-top:2px solid #c49a2e;
              padding:9px 4px calc(9px + env(safe-area-inset-bottom));
              box-shadow:0 -5px 20px #071b3a20;
            }
            .student-bottom-nav button {
              border:none;
              background:transparent;
              color:#d5dfef;
              font-size:10px;
              font-weight:bold;
              display:flex;
              flex-direction:column;
              align-items:center;
              gap:4px;
              cursor:pointer;
            }
            .student-bottom-nav button span {
              font-size:19px;
            }
          }
        `}</style>
      </div>
    );
  }

  if (section === "study-planner") {
    return (
      <div className="student-page">
        <div className="student-subnav">
          <button onClick={goHome}>← Dashboard</button>
          <button onClick={onHome}>🏠 Website Home</button>
        </div>

        <main className="student-main">
          <div className="student-feature-heading">
            <div className="student-feature-icon">🧠</div>
            <div>
              <span>SMART LEARNING TOOL</span>
              <h2>AI Study Planner</h2>
              <p>Apni daily padhai ka timetable khud banaiye.</p>
            </div>
          </div>

          <div className="student-planner-box">
            <h3>📖 Apna Study Plan Banayein</h3>

            <label>Roz kitne ghante padhna chahte hain?</label>
            <select
              value={plannerHours}
              onChange={e => setPlannerHours(e.target.value)}
            >
              {[1,2,3,4,5,6,7,8,9,10,12,15].map(hour => (
                <option key={hour} value={hour}>
                  {hour} Hours
                </option>
              ))}
            </select>

            <label>Subjects likhiye (comma se alag karein)</label>
            <input
              type="text"
              value={plannerSubjects}
              onChange={e => setPlannerSubjects(e.target.value)}
              placeholder="Example: Maths, Science, English, Hindi"
            />

            <label>Aapka study goal (optional)</label>
            <input
              type="text"
              value={plannerGoal}
              onChange={e => setPlannerGoal(e.target.value)}
              placeholder="Example: Board exam mein 90% lana"
            />

            <button
              className="student-plan-button"
              type="button"
              onClick={makeStudyPlan}
            >
              ✨ Create My Study Plan
            </button>

            {plannerMessage && (
              <p className="student-planner-message">
                {plannerMessage}
              </p>
            )}
          </div>

          {studyPlan.length > 0 && (
            <div className="student-plan-result">
              <h3>🎯 Your Daily Study Timetable</h3>

              {plannerGoal && (
                <p><b>Your Goal:</b> {plannerGoal}</p>
              )}

              {studyPlan.map((item, index) => (
                <div className="student-plan-row" key={index}>
                  <span className="student-plan-number">{index + 1}</span>
                  <div>
                    <strong>{item.subject}</strong>
                    <p>
                      {Math.floor(item.minutes / 60)} hr {item.minutes % 60} min
                    </p>
                  </div>
                  <span>📘</span>
                </div>
              ))}

              <div className="student-plan-tip">
                💡 Har study session ke baad 5–10 minute ka break lein.
                Roz revision aur practice zaroor karein.
              </div>
            </div>
          )}

          <button
            className="student-back-button"
            onClick={goHome}
            type="button"
          >
            ← Back to Student Dashboard
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="student-page">
      <style>{`
        .student-page {
          min-height:100vh;
          background:#f3f5fa;
          color:#102342;
          font-family:Arial,sans-serif;
          padding-bottom:75px;
        }
        .student-header {
          background:linear-gradient(115deg,#06152f,#173c69);
          color:white;
          padding:17px 5%;
          display:flex;
          align-items:center;
          justify-content:space-between;
          flex-wrap:wrap;
          gap:15px;
          border-bottom:2px solid #c49a2e;
          box-shadow:0 5px 20px #071b3a25;
        }
        .student-brand {
          color:#f5d77a;
          font-size:21px;
          font-weight:900;
          letter-spacing:1.5px;
          margin:0;
        }
        .student-subtitle {
          color:#d5dfef;
          font-size:10px;
          letter-spacing:3px;
          margin:5px 0 0;
        }
        .student-header-actions {
          display:flex;
          align-items:center;
          flex-wrap:wrap;
          gap:8px;
        }
        .student-header button,
        .student-subnav button,
        .student-ai-topbar button {
          cursor:pointer;
          border-radius:8px;
          padding:10px 14px;
          font-weight:bold;
        }
        .student-home-btn {
          color:#f5d77a;
          border:1px solid #f5d77a;
          background:transparent;
        }
        .student-profile-btn {
          background:#25466c;
          border:1px solid #f5d77a;
          color:white;
          font-size:20px;
          width:42px;
          height:42px;
        }
        .student-logout-btn {
          background:#d4af37;
          color:#071b3a;
          border:none;
        }
        .student-main {
          max-width:1180px;
          padding:25px 20px;
          margin:auto;
        }
        .student-welcome {
          background:linear-gradient(135deg,#071b3a,#1b4777);
          border:1px solid #c49a2e;
          border-radius:20px;
          padding:27px;
          color:white;
          box-shadow:0 10px 28px #071b3a25;
        }
        .student-welcome-top {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:15px;
          flex-wrap:wrap;
        }
        .student-eyebrow {
          color:#f5d77a;
          font-size:11px;
          letter-spacing:2px;
          font-weight:bold;
        }
        .student-welcome h1 {
          font-size:clamp(24px,4vw,34px);
          margin:12px 0 8px;
          overflow-wrap:anywhere;
        }
        .student-welcome p {
          color:#d5dfef;
          line-height:1.6;
        }
        .student-class-badge {
          display:inline-block;
          margin-top:8px;
          padding:8px 14px;
          border:1px solid #d4af37;
          border-radius:25px;
          color:#f5d77a;
          background:#ffffff12;
          font-size:12px;
          font-weight:bold;
        }
        .student-cap {
          font-size:55px;
          background:#ffffff12;
          border-radius:18px;
          padding:12px 18px;
        }
        .student-board {
          margin-top:25px;
          background:linear-gradient(135deg,#10213b,#081326);
          border:1px solid #b99a43;
          border-radius:15px;
          padding:18px;
          box-shadow:inset 0 0 20px #00000045;
        }
        .student-board-head,
        .student-board-foot {
          display:flex;
          justify-content:space-between;
          align-items:center;
          flex-wrap:wrap;
          gap:10px;
        }
        .student-board-head {
          color:#f5d77a;
          font-size:11px;
          letter-spacing:1.5px;
          font-weight:bold;
        }
        .student-ai-tag {
          border:1px solid #b99a43;
          padding:5px 10px;
          border-radius:20px;
        }
        .student-shayari {
          min-height:85px;
          display:flex;
          align-items:center;
          justify-content:center;
          text-align:center;
          color:#ffe99d;
          font-size:clamp(17px,2.5vw,24px);
          font-weight:bold;
          line-height:1.8;
          padding:15px 5px;
          text-shadow:0 0 12px #e4bd54;
        }
        .student-board-foot {
          color:#b9c7dc;
          font-size:10px;
          letter-spacing:1px;
        }
        .student-dots {
          display:flex;
          justify-content:center;
          gap:7px;
          margin-top:14px;
        }
        .student-dot {
          width:8px;
          height:8px;
          padding:0;
          border:none;
          border-radius:50%;
          cursor:pointer;
        }
        .student-motto {
          display:flex;
          justify-content:space-around;
          flex-wrap:wrap;
          gap:12px;
          margin-top:18px;
          color:#f5d77a;
          font-size:12px;
          font-weight:bold;
        }
        .student-section-title {
          margin:32px 0 17px;
        }
        .student-section-title span {
          color:#a17b1e;
          font-size:10px;
          letter-spacing:2px;
          font-weight:bold;
        }
        .student-section-title h2 {
          color:#071b3a;
          font-size:26px;
          margin:7px 0;
        }
        .student-section-title p {
          color:#647187;
          font-size:13px;
          margin:0;
        }
        .student-quick-grid {
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          gap:15px;
        }
        .student-card {
          text-align:left;
          width:100%;
          min-height:205px;
          background:white;
          color:#071b3a;
          border:1px solid #e3d6ad;
          border-radius:16px;
          padding:20px;
          cursor:pointer;
          box-shadow:0 5px 18px #071b3a0c;
          transition:transform .2s,box-shadow .2s;
        }
        .student-card:hover {
          transform:translateY(-5px);
          box-shadow:0 12px 25px #071b3a18;
        }
        .student-card-icon {
          width:55px;
          height:55px;
          border-radius:14px;
          display:flex;
          justify-content:center;
          align-items:center;
          font-size:28px;
        }
        .student-card h3 {
          font-size:17px;
          margin:14px 0 8px;
        }
        .student-card p {
          font-size:12px;
          color:#647187;
          line-height:1.6;
          min-height:40px;
        }
        .student-card-link {
          color:#a17b1e;
          font-size:12px;
          font-weight:bold;
        }
        .student-profile-panel {
          margin-top:20px;
          padding:20px;
          background:white;
          border:1px solid #d4af37;
          border-radius:14px;
          box-shadow:0 5px 18px #071b3a10;
        }
        .student-profile-heading {
          display:flex;
          justify-content:space-between;
          align-items:center;
          border-bottom:1px solid #edf0f5;
          padding-bottom:12px;
        }
        .student-profile-details {
          color:#35445b;
          line-height:1.7;
          font-size:14px;
          overflow-wrap:anywhere;
        }
        .student-close {
          border:none;
          background:#edf1f7;
          border-radius:50%;
          width:30px;
          height:30px;
          cursor:pointer;
        }
        .student-footer {
          text-align:center;
          padding:35px 10px 15px;
          color:#6a7689;
          font-size:12px;
        }
        .student-footer strong {
          color:#071b3a;
          letter-spacing:2px;
          font-size:15px;
        }
        .student-bottom-nav {
          display:none;
        }
        .student-subnav,
        .student-ai-topbar {
          background:#071b3a;
          padding:12px 5%;
          display:flex;
          gap:10px;
          flex-wrap:wrap;
        }
        .student-subnav button,
        .student-ai-topbar button {
          background:#d4af37;
          border:none;
          color:#071b3a;
        }
        .student-feature-page {
          max-width:1000px;
          margin:auto;
          padding:30px 20px;
        }
        .student-feature-heading {
          display:flex;
          align-items:center;
          gap:17px;
          background:linear-gradient(120deg,#071b3a,#1b4777);
          color:white;
          border:1px solid #c49a2e;
          border-radius:17px;
          padding:22px;
          margin-bottom:22px;
        }
        .student-feature-icon {
          min-width:65px;
          height:65px;
          display:grid;
          place-items:center;
          border-radius:16px;
          background:#ffffff18;
          font-size:34px;
        }
        .student-feature-heading span {
          color:#f5d77a;
          font-size:10px;
          letter-spacing:2px;
          font-weight:bold;
        }
        .student-feature-heading h2 {
          margin:6px 0;
          font-size:25px;
        }
        .student-feature-heading p {
          margin:0;
          color:#d5dfef;
          font-size:13px;
          line-height:1.5;
        }
        .student-planner-box,
        .student-plan-result {
          background:white;
          border:1px solid #e3d6ad;
          border-radius:16px;
          padding:25px;
          box-shadow:0 5px 18px #071b3a0c;
        }
        .student-back-button {
          margin-top:20px;
          background:#071b3a;
          color:#f5d77a;
          border:1px solid #c49a2e;
          border-radius:9px;
          padding:12px 18px;
          font-weight:bold;
          cursor:pointer;
        }
        .student-planner-box {
          text-align:left;
          margin-top:20px;
        }
        .student-planner-box h3 {
          color:#071b3a;
          margin-top:0;
        }
        .student-planner-box label {
          display:block;
          color:#35445b;
          font-size:13px;
          font-weight:bold;
          margin:17px 0 7px;
        }
        .student-planner-box input,
        .student-planner-box select {
          width:100%;
          box-sizing:border-box;
          padding:13px;
          border:1px solid #d5dce8;
          border-radius:9px;
          font-size:14px;
          background:white;
          color:#102342;
        }
        .student-plan-button {
          width:100%;
          margin-top:20px;
          padding:14px;
          border:none;
          border-radius:9px;
          background:linear-gradient(110deg,#071b3a,#1b4777);
          color:#f5d77a;
          font-weight:bold;
          cursor:pointer;
        }
        .student-planner-message {
          color:#735914;
          font-size:13px;
          margin-bottom:0;
        }
        .student-plan-result {
          text-align:left;
          margin-top:20px;
        }
        .student-plan-result h3 {
          color:#071b3a;
        }
        .student-plan-row {
          display:flex;
          align-items:center;
          gap:13px;
          padding:13px 0;
          border-bottom:1px solid #edf0f5;
        }
        .student-plan-number {
          width:32px;
          height:32px;
          display:grid;
          place-items:center;
          border-radius:50%;
          background:#fff3d8;
          color:#8b681b;
          font-weight:bold;
        }
        .student-plan-row strong {
          color:#102342;
        }
        .student-plan-row p {
          margin:4px 0 0;
          color:#647187;
          font-size:12px;
        }
        .student-plan-tip {
          background:#fff8e7;
          border:1px solid #ead9a8;
          border-radius:10px;
          padding:13px;
          color:#6e571e;
          font-size:12px;
          line-height:1.6;
          margin-top:18px;
        }
        @media(max-width:850px) {
          .student-quick-grid {
            grid-template-columns:repeat(2,minmax(0,1fr));
          }
        }
        @media(max-width:600px) {
          .student-page {
            padding-bottom:78px;
          }
          .student-header {
            padding:15px;
          }
          .student-brand {
            font-size:17px;
          }
          .student-subtitle {
            font-size:9px;
            letter-spacing:2px;
          }
          .student-header-actions {
            width:100%;
            justify-content:space-between;
          }
          .student-header button {
            padding:9px 11px;
            font-size:12px;
          }
          .student-main {
            padding:16px 13px;
          }
          .student-welcome {
            padding:20px 16px;
            border-radius:16px;
          }
          .student-cap {
            font-size:38px;
          }
          .student-quick-grid {
            gap:11px;
          }
          .student-card {
            min-height:190px;
            padding:15px;
          }
          .student-card h3 {
            font-size:15px;
          }
          .student-card p {
            font-size:11px;
          }
          .student-bottom-nav {
            display:flex;
            position:fixed;
            z-index:1000;
            bottom:0;
            left:0;
            right:0;
            justify-content:space-around;
            align-items:center;
            background:#071b3a;
            border-top:2px solid #c49a2e;
            padding:9px 4px calc(9px + env(safe-area-inset-bottom));
            box-shadow:0 -5px 20px #071b3a20;
          }
          .student-bottom-nav button {
            border:none;
            background:transparent;
            color:#d5dfef;
            font-size:10px;
            font-weight:bold;
            display:flex;
            flex-direction:column;
            align-items:center;
            gap:4px;
            cursor:pointer;
          }
          .student-bottom-nav button span {
            font-size:19px;
          }
          .student-bottom-nav button.active {
            color:#f5d77a;
          }
          .student-feature-page {
            padding:18px 13px;
          }
          .student-feature-heading {
            padding:17px;
            gap:12px;
          }
          .student-feature-icon {
            min-width:50px;
            height:50px;
            font-size:27px;
          }
          .student-feature-heading h2 {
            font-size:20px;
          }
          .student-planner-box,
          .student-plan-result {
            padding:18px;
          }
        }
        @media(prefers-reduced-motion:reduce) {
          .student-card {
            transition:none;
          }
        }
      `}</style>

      <header className="student-header">
        <div>
          <h2 className="student-brand">STAR RAHMAT CLASSES</h2>
          <p className="student-subtitle">STUDENT LEARNING PORTAL</p>
        </div>

        <div className="student-header-actions">
          <button
            className="student-home-btn"
            onClick={onHome}
            type="button"
          >
            🏠 Website Home
          </button>

          <button
            className="student-profile-btn"
            onClick={() => setShowProfile(!showProfile)}
            type="button"
            title="Student Profile"
          >
            👤
          </button>

          <button
            className="student-logout-btn"
            onClick={handleLogout}
            type="button"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="student-main">
        <section className="student-welcome">
          <div className="student-welcome-top">
            <div>
              <span className="student-eyebrow">
                ✦ WELCOME TO YOUR LEARNING ZONE ✦
              </span>

              <h1>Welcome, {student?.name || "Student"}! 🌟</h1>

              <p>
                Aaj seekhiye, kal apni pehchaan banaiye.
                Your success journey starts here.
              </p>

              {student?.className && (
                <span className="student-class-badge">
                  📚 Class {student.className}
                </span>
              )}
            </div>

            <div className="student-cap">🎓</div>
          </div>

          <div className="student-board">
            <div className="student-board-head">
              <span>✦ AAJ KA PRERNA SANDESH ✦</span>
              <span className="student-ai-tag">
                ✨ {aiLoading
                  ? "PREPARING..."
                  : aiShayaris.length
                    ? "AI SHAYARI"
                    : "INSPIRATION"}
              </span>
            </div>

            <div
              className="student-shayari"
              key={currentShayari + "-" + shayaris.length}
            >
              {shayaris[currentShayari]}
            </div>

            <div className="student-board-foot">
              <span>MEHNAT • LAGAN • KAMYABI</span>
              <span>✦ STAR RAHMAT CLASSES ✦</span>
            </div>

            <div className="student-dots">
              {shayaris.map((item, index) => (
                <button
                  key={index}
                  className="student-dot"
                  type="button"
                  aria-label={`Shayari ${index + 1}`}
                  onClick={() => setCurrentShayari(index)}
                  style={{
                    background: currentShayari === index
                      ? "#f5d77a"
                      : "#71839c"
                  }}
                />
              ))}
            </div>
          </div>

          <div className="student-motto">
            <span>🌟 Believe in yourself</span>
            <span>📖 Keep Learning</span>
            <span>🏆 Keep Growing</span>
          </div>
        </section>

        {showProfile && (
          <section className="student-profile-panel">
            <div className="student-profile-heading">
              <h3>👤 Student Information</h3>
              <button
                className="student-close"
                onClick={() => setShowProfile(false)}
                type="button"
              >
                ✕
              </button>
            </div>

            <div className="student-profile-details">
              <p><b>Name:</b> {student?.name || "Not available"}</p>
              <p><b>Class:</b> {student?.className || "Not selected"}</p>
              <p><b>Mobile:</b> {student?.phone || "Not available"}</p>
              {student?.email && <p><b>Email:</b> {student.email}</p>}
              {student?.address && <p><b>Address:</b> {student.address}</p>}
            </div>
          </section>
        )}

        <section className="student-section-title">
          <span>YOUR EDUCATION • YOUR FUTURE</span>
          <h2>My Learning Dashboard</h2>
          <p>
            Apni padhai, practice aur learning resources ek hi jagah par.
          </p>
        </section>

        <div className="student-quick-grid">
          <FeatureCard
            icon="📝"
            title="Online Tests"
            description="Online tests dijiye aur apni preparation check kijiye."
            color="#e8efff"
            onClick={() => setSection("tests")}
          />

          <FeatureCard
            icon="📚"
            title="Study Materials"
            description="Apni class ke notes, PDFs aur study resources padhiye."
            color="#fff3d8"
            onClick={() => setSection("materials")}
          />

          <FeatureCard
            icon="👨‍🏫"
            title="AI Rahmat Sir"
            description="Apne sawal poochhiye, Hindi mein samjhiye aur digital board par padhiye."
            color="#e5f6ee"
            onClick={() => setSection("rahmat-ai")}
          />

          <FeatureCard
            icon="⭐"
            title="Learning Reels"
            description="Short questions, instant answers aur smart learning."
            color="#f4eaff"
            onClick={() => setSection("reels")}
          />

          <FeatureCard
            icon="🔖"
            title="My Bookmarks"
            description="Apne save kiye hue questions kabhi bhi dobara padhiye."
            color="#fff0e8"
            onClick={() => setSection("bookmarks")}
          />

          <FeatureCard
            icon="📅"
            title="My Attendance"
            description="Apni daily attendance aur attendance record dekhiye."
            color="#e7f5ff"
            onClick={() => setSection("attendance")}
          />

          <FeatureCard
            icon="📊"
            title="My Performance"
            description="Apne test marks aur academic progress dekhiye."
            color="#e8f7ed"
            onClick={() => setSection("performance")}
          />

          <FeatureCard
            icon="🏆"
            title="Live Leaderboard"
            description="Students ki ranking aur apni position dekhiye."
            color="#fff4d9"
            onClick={() => setSection("leaderboard")}
          />

          <FeatureCard
            icon="📒"
            title="Homework & Assignment"
            description="Teacher ke diye homework aur assignments dekhiye."
            color="#f1eaff"
            onClick={() => setSection("homework")}
          />

          <FeatureCard
            icon="🧠"
            title="AI Study Planner"
            description="Apne subjects aur daily time ke hisaab se timetable banaiye."
            color="#e5f6ee"
            onClick={() => setSection("study-planner")}
          />
        </div>

        <footer className="student-footer">
          <strong>STAR RAHMAT CLASSES</strong>
          <p>Learn with dedication. Achieve with confidence.</p>
          <span>✦ Your success is our mission ✦</span>
        </footer>
      </main>

      <nav className="student-bottom-nav">
        <button
          className={section === "home" ? "active" : ""}
          onClick={goHome}
          type="button"
        >
          <span>📊</span>Dashboard
        </button>

        <button
          onClick={() => setSection("materials")}
          type="button"
          className={section === "materials" ? "active" : ""}
        >
          <span>📚</span>Materials
        </button>

        <button
          onClick={() => setSection("tests")}
          type="button"
          className={section === "tests" ? "active" : ""}
        >
          <span>📝</span>Tests
        </button>

        <button
          onClick={() => setSection("reels")}
          type="button"
          className={section === "reels" ? "active" : ""}
        >
          <span>⭐</span>Reels
        </button>

        <button
          onClick={() => setSection("bookmarks")}
          type="button"
          className={section === "bookmarks" ? "active" : ""}
        >
          <span>🔖</span>Saved
        </button>
      </nav>
    </div>
  );
}

export default StudentDashboard;
