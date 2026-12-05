
import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  query,
  where
} from "firebase/firestore";
import { auth, db } from "../firebase";

const styles = {
  page: { padding: 18, color: "#102342", maxWidth: 1000, margin: "auto" },
  header: {
    background: "linear-gradient(120deg,#071b3a,#1b4777)",
    color: "white", borderRadius: 16, padding: 22, marginBottom: 18
  },
  card: {
    background: "white", border: "1px solid #e3d6ad",
    borderRadius: 13, padding: 17, marginBottom: 13,
    boxShadow: "0 5px 15px #071b3a0c"
  },
  button: {
    background: "#071b3a", color: "#f5d77a",
    border: "1px solid #c49a2e", padding: "11px 17px",
    borderRadius: 9, cursor: "pointer", fontWeight: "bold"
  },
  muted: { color: "#647187", fontSize: 13, lineHeight: 1.6 },
  badge: {
    display: "inline-block", padding: "5px 10px",
    borderRadius: 20, background: "#fff3d8",
    color: "#785b18", fontSize: 12, fontWeight: "bold"
  }
};

function StudentAcademicSections({ type, student, onBack }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const studentUid =
    student?.uid ||
    student?.userId ||
    auth.currentUser?.uid ||
    "";

  const studentId = student?.id || "";
  const studentPhone = student?.phone || "";
  const studentName = student?.name || "";
  const className = String(student?.className || "");

  useEffect(() => {
    let active = true;

    const loadRecords = async () => {
      setLoading(true);
      setError("");

      try {
        let collectionName = "";

        if (type === "attendance") collectionName = "attendance";
        if (type === "homework") collectionName = "homework";
        if (type === "performance" || type === "leaderboard") {
          collectionName = "testAttempts";
        }

        const snapshot = await getDocs(collection(db, collectionName));
        const allRecords = snapshot.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));

        let filtered = [];

        if (type === "attendance") {
          filtered = allRecords.filter(item => {
            const idMatch =
              (studentUid && (
                item.studentUid === studentUid ||
                item.uid === studentUid
              )) ||
              (studentId && item.studentId === studentId);

            const phoneMatch =
              studentPhone && item.phone === studentPhone;

            const nameMatch =
              !item.studentId &&
              !item.studentUid &&
              studentName &&
              item.studentName === studentName &&
              String(item.className || "") === className;

            return Boolean(idMatch || phoneMatch || nameMatch);
          });

          filtered.sort((a, b) =>
            String(b.date || "").localeCompare(String(a.date || ""))
          );
        }

        if (type === "homework") {
          filtered = allRecords.filter(item => {
            const isPublished = item.published !== false;
            const sameClass =
              String(item.className || "").toLowerCase() ===
              className.toLowerCase();

            const allClasses =
              String(item.className || "").toLowerCase() === "all classes" ||
              String(item.className || "").toLowerCase() === "all";

            return isPublished && (sameClass || allClasses);
          });

          filtered.sort((a, b) =>
            String(a.dueDate || "").localeCompare(String(b.dueDate || ""))
          );
        }

        if (type === "performance" || type === "leaderboard") {
          const publishedAttempts = allRecords.filter(item => {
            const status = String(
              item.status || item.resultStatus || ""
            ).toLowerCase();

            return (
              item.resultPublished === true ||
              item.published === true ||
              status === "published"
            );
          });

          const getStudentKey = item =>
            item.studentId || item.studentUid || item.uid || "";

          const getPercentage = item => {
            const score = Number(
              item.percentage ?? item.score ?? item.marks ?? 0
            );

            if (item.percentage !== undefined && item.percentage !== null) {
              return score;
            }

            const total = Number(item.totalMarks ?? item.maxMarks ?? 0);

            if (total > 0 && score <= total) {
              return (score / total) * 100;
            }

            return score;
          };

          const matchesCurrentStudent = item => {
            const id = getStudentKey(item);

            if (studentUid && id === studentUid) return true;
            if (studentId && id === studentId) return true;

            if (
              item.studentName &&
              studentName &&
              item.studentName === studentName &&
              String(item.className || "") === className
            ) {
              return true;
            }

            return false;
          };

          if (type === "performance") {
            filtered = publishedAttempts
              .filter(matchesCurrentStudent)
              .map(item => ({
                ...item,
                calculatedPercentage: getPercentage(item)
              }))
              .sort((a, b) =>
                String(b.createdAt || b.date || "").localeCompare(
                  String(a.createdAt || a.date || "")
                )
              );
          } else {
            const classAttempts = publishedAttempts.filter(item =>
              String(item.className || "").toLowerCase() ===
              className.toLowerCase()
            );

            const grouped = {};

            classAttempts.forEach(item => {
              const key = getStudentKey(item) ||
                item.studentName ||
                item.id;

              if (!grouped[key]) {
                grouped[key] = {
                  id: key,
                  name: item.studentName || item.name || "Student",
                  total: 0,
                  count: 0
                };
              }

              grouped[key].total += getPercentage(item);
              grouped[key].count += 1;
            });

            filtered = Object.values(grouped)
              .map(item => ({
                ...item,
                average: item.count ? item.total / item.count : 0,
                isCurrentStudent:
                  (studentUid && item.id === studentUid) ||
                  (studentId && item.id === studentId) ||
                  item.name === studentName
              }))
              .sort((a, b) => b.average - a.average);
          }
        }

        if (active) setRecords(filtered);
      } catch (err) {
        console.error("Student academic data error:", err);
        if (active) {
          setError(
            "Data load nahi ho paya. Firebase permissions check karein. " +
            err.message
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadRecords();

    return () => {
      active = false;
    };
  }, [type, studentUid, studentId, studentPhone, studentName, className]);

  const attendanceSummary = useMemo(() => {
    const present = records.filter(
      r => String(r.status || "").toLowerCase() === "present"
    ).length;

    const absent = records.filter(
      r => String(r.status || "").toLowerCase() === "absent"
    ).length;

    const leave = records.filter(
      r => String(r.status || "").toLowerCase() === "leave"
    ).length;

    const total = present + absent + leave;

    return {
      present,
      absent,
      leave,
      total,
      percentage: total ? (present / total) * 100 : 0
    };
  }, [records]);

  const averageScore = useMemo(() => {
    if (!records.length) return 0;

    const total = records.reduce(
      (sum, item) => sum + Number(item.calculatedPercentage || 0),
      0
    );

    return total / records.length;
  }, [records]);

  const titles = {
    attendance: ["📅", "My Attendance", "Apni daily attendance report dekhiye."],
    homework: ["📚", "Homework & Assignment", "Teacher ke diye assignments yahan dekhiye."],
    performance: ["📊", "My Performance", "Apne published test results dekhiye."],
    leaderboard: ["🏆", "Live Leaderboard", "Apni class mein apni ranking dekhiye."]
  };

  const title = titles[type] || titles.attendance;

  const formatDate = value => {
    if (!value) return "Date not available";

    if (typeof value === "string") return value;

    if (value?.toDate) {
      return value.toDate().toLocaleDateString("en-IN");
    }

    return String(value);
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div style={{ fontSize: 35 }}>{title[0]}</div>
        <h2 style={{ margin: "8px 0" }}>{title[1]}</h2>
        <p style={{ color: "#d5dfef", margin: 0 }}>{title[2]}</p>
        <p style={{ color: "#f5d77a", fontSize: 13 }}>
          {studentName} · Class {className || "Not selected"}
        </p>
      </div>

      {loading && (
        <div style={styles.card}>
          <p>⏳ Data load ho raha hai...</p>
        </div>
      )}

      {error && (
        <div style={{ ...styles.card, color: "#b42318" }}>
          {error}
        </div>
      )}

      {!loading && !error && type === "attendance" && (
        <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))",
            gap: 10
          }}>
            <div style={styles.card}>
              <p style={styles.muted}>Present</p>
              <h2>{attendanceSummary.present}</h2>
            </div>
            <div style={styles.card}>
              <p style={styles.muted}>Absent</p>
              <h2>{attendanceSummary.absent}</h2>
            </div>
            <div style={styles.card}>
              <p style={styles.muted}>Leave</p>
              <h2>{attendanceSummary.leave}</h2>
            </div>
            <div style={styles.card}>
              <p style={styles.muted}>Attendance</p>
              <h2>{attendanceSummary.percentage.toFixed(1)}%</h2>
            </div>
          </div>

          <div style={styles.card}>
            <h3>Attendance History</h3>
            {records.map(item => (
              <div key={item.id} style={{
                padding: "12px 0",
                borderBottom: "1px solid #edf0f5",
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8
              }}>
                <span>{formatDate(item.date)}</span>
                <span style={styles.badge}>{item.status || "Not marked"}</span>
              </div>
            ))}
            {!records.length && (
              <p style={styles.muted}>
                Abhi aapki attendance upload nahi hui hai.
              </p>
            )}
          </div>
        </>
      )}

      {!loading && !error && type === "homework" && (
        <div>
          {records.map(item => (
            <div style={styles.card} key={item.id}>
              <span style={styles.badge}>Published Assignment</span>
              <h3>{item.title || "Homework"}</h3>
              <p style={styles.muted}>
                Class: {item.className} · Subject: {item.subject || "General"}
              </p>
              <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
                {item.description || item.instructions || "No instructions added."}
              </p>
              <p style={styles.muted}>
                Due Date: {item.dueDate || "Not specified"}
              </p>
              {item.attachmentUrl && (
                <a
                  href={item.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "#174b88", fontWeight: "bold" }}
                >
                  📎 Open Attachment
                </a>
              )}
            </div>
          ))}

          {!records.length && (
            <div style={styles.card}>
              <p style={styles.muted}>
                Abhi aapki class ke liye homework publish nahi hua hai.
              </p>
            </div>
          )}
        </div>
      )}

      {!loading && !error && type === "performance" && (
        <>
          <div style={styles.card}>
            <p style={styles.muted}>Published Tests</p>
            <h2>{records.length}</h2>
            <p style={styles.muted}>Average Score</p>
            <h2>{averageScore.toFixed(1)}%</h2>
          </div>

          {records.map(item => (
            <div style={styles.card} key={item.id}>
              <h3>{item.testTitle || item.title || item.subject || "Online Test"}</h3>
              <p style={styles.muted}>
                Subject: {item.subject || "Not specified"}
              </p>
              <h2>{Number(item.calculatedPercentage).toFixed(1)}%</h2>
              <p style={styles.muted}>
                Score: {item.score ?? item.marks ?? "-"} /
                {" "}{item.totalMarks ?? item.maxMarks ?? "-"}
              </p>
              <p style={styles.muted}>
                Date: {formatDate(item.date || item.createdAt)}
              </p>
            </div>
          ))}

          {!records.length && (
            <div style={styles.card}>
              <p style={styles.muted}>
                Aapke published test results abhi available nahi hain.
              </p>
            </div>
          )}
        </>
      )}

      {!loading && !error && type === "leaderboard" && (
        <div style={styles.card}>
          <h3>🏆 Class {className} Ranking</h3>

          {records.map((item, index) => (
            <div
              key={item.id}
              style={{
                padding: 13,
                marginTop: 10,
                borderRadius: 10,
                background: item.isCurrentStudent ? "#fff3d8" : "#f3f5fa",
                border: item.isCurrentStudent
                  ? "1px solid #d4af37"
                  : "1px solid #e3e8f0"
              }}
            >
              <strong>
                {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `#${index + 1}`}
                {" "}{item.name}
                {item.isCurrentStudent ? " (You)" : ""}
              </strong>
              <div style={styles.muted}>
                Average Score: {item.average.toFixed(1)}%
              </div>
              <div style={styles.muted}>
                Tests: {item.count}
              </div>
            </div>
          ))}

          {!records.length && (
            <p style={styles.muted}>
              Aapki class ke published results aane par leaderboard dikhega.
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        style={styles.button}
        onClick={onBack}
      >
        ← Back to Student Dashboard
      </button>
    </div>
  );
}

export default StudentAcademicSections;
