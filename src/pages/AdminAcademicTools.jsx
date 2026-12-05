
import React, { useEffect, useMemo, useState } from "react";
import {
  collection,
  getDocs,
  addDoc,
  doc,
  setDoc,
  deleteDoc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "../firebase";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const emptyHomework = {
  title: "",
  className: "",
  subject: "",
  description: "",
  dueDate: "",
  attachmentUrl: "",
  published: true
};

const styles = {
  page: { color: "#eaf0ff", fontFamily: "Arial, sans-serif" },
  tabs: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  tab: {
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid #334466",
    background: "#14213b",
    color: "#fff",
    cursor: "pointer"
  },
  active: { background: "#d6a943", color: "#101827", borderColor: "#d6a943" },
  panel: {
    background: "#101d34",
    border: "1px solid #293c5d",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 11,
    marginTop: 6,
    marginBottom: 10,
    borderRadius: 8,
    border: "1px solid #405477",
    background: "#0b1629",
    color: "#fff"
  },
  button: {
    padding: "10px 15px",
    border: 0,
    borderRadius: 8,
    background: "#d6a943",
    color: "#111827",
    fontWeight: 700,
    cursor: "pointer",
    marginTop: 12
  },
  muted: { color: "#aab9d2", fontSize: 13 },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
    gap: 12
  },
  item: {
    padding: 12,
    background: "#172844",
    borderRadius: 10,
    border: "1px solid #304666",
    marginTop: 9
  }
};

function AdminAcademicTools() {
  const [section, setSection] = useState("attendance");
  const [students, setStudents] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [homeworks, setHomeworks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [selectedClass, setSelectedClass] = useState("All");
  const [attendanceDate, setAttendanceDate] = useState(today());
  const [attendance, setAttendance] = useState({});
  const [editingHomework, setEditingHomework] = useState(null);
  const [hw, setHw] = useState(emptyHomework);

  const loadData = async () => {
    setLoading(true);
    try {
      const [studentSnap, attemptSnap, homeworkSnap] = await Promise.all([
        getDocs(collection(db, "students")),
        getDocs(collection(db, "testAttempts")),
        getDocs(collection(db, "homework"))
      ]);

      const studentList = studentSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));

      setStudents(studentList);
      setAttempts(attemptSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      })));
      setHomeworks(homeworkSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      })));

      const initial = {};
      studentList.forEach(s => {
        initial[s.id] = "Present";
      });
      setAttendance(initial);
      setMessage("");
    } catch (error) {
      console.error("Academic data error:", error);
      setMessage("Data load nahi hua: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const classes = useMemo(() => {
    return [...new Set(
      students.map(s => String(s.className || "").trim()).filter(Boolean)
    )].sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter(s =>
      selectedClass === "All" || s.className === selectedClass
    );
  }, [students, selectedClass]);

  const filteredAttempts = useMemo(() => {
    return attempts.filter(a => {
      const status = String(a.status || a.resultStatus || "").toLowerCase();
      const published =
        a.resultPublished === true ||
        a.published === true ||
        status === "published";

      const sameClass =
        selectedClass === "All" || a.className === selectedClass;

      return published && sameClass;
    });
  }, [attempts, selectedClass]);

  const leaderboard = useMemo(() => {
    const grouped = {};

    filteredAttempts.forEach(a => {
      const key = a.studentId || a.studentUid || a.uid ||
        a.studentName || a.id;

      const rawScore = Number(a.percentage ?? a.score ?? a.marks ?? 0);
      const totalMarks = Number(a.totalMarks ?? a.maxMarks ?? 0);

      const score = a.percentage != null
        ? rawScore
        : totalMarks > 0 && rawScore <= totalMarks
          ? (rawScore / totalMarks) * 100
          : rawScore;

      if (!grouped[key]) {
        grouped[key] = {
          id: key,
          name: a.studentName || a.name || "Student",
          className: a.className || "-",
          total: 0,
          count: 0
        };
      }

      grouped[key].total += score;
      grouped[key].count += 1;
    });

    return Object.values(grouped)
      .map(s => ({
        ...s,
        average: s.count ? s.total / s.count : 0
      }))
      .sort((a, b) => b.average - a.average);
  }, [filteredAttempts]);

  const saveAttendance = async () => {
    if (!attendanceDate) {
      setMessage("Date select karo.");
      return;
    }

    if (!filteredStudents.length) {
      setMessage("Is class mein students nahi mile.");
      return;
    }

    setLoading(true);

    try {
      await Promise.all(filteredStudents.map(student => {
        const recordId = `${attendanceDate}_${student.id}`;

        return setDoc(doc(db, "attendance", recordId), {
          studentId: student.id,
          studentUid: student.uid || student.userId || "",
          studentName: student.name || "Student",
          className: student.className || "",
          phone: student.phone || "",
          date: attendanceDate,
          status: attendance[student.id] || "Present",
          updatedAt: serverTimestamp()
        }, { merge: true });
      }));

      setMessage("Attendance successfully save ho gayi.");
    } catch (error) {
      console.error(error);
      setMessage("Attendance save nahi hui: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const saveHomework = async e => {
    e.preventDefault();

    if (!hw.title.trim() || !hw.className || !hw.subject.trim()) {
      setMessage("Title, class aur subject bharna zaroori hai.");
      return;
    }

    setLoading(true);

    try {
      const data = {
        ...hw,
        title: hw.title.trim(),
        subject: hw.subject.trim(),
        description: hw.description.trim(),
        updatedAt: serverTimestamp()
      };

      if (editingHomework) {
        await setDoc(
          doc(db, "homework", editingHomework),
          data,
          { merge: true }
        );
        setMessage("Homework update ho gaya.");
      } else {
        await addDoc(collection(db, "homework"), {
          ...data,
          createdAt: serverTimestamp()
        });
        setMessage("Homework save ho gaya.");
      }

      setHw({ ...emptyHomework });
      setEditingHomework(null);
      await loadData();
    } catch (error) {
      console.error(error);
      setMessage("Homework save nahi hua: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const editHomework = item => {
    setEditingHomework(item.id);

    setHw({
      title: item.title || "",
      className: item.className || "",
      subject: item.subject || "",
      description: item.description || "",
      dueDate: item.dueDate || "",
      attachmentUrl: item.attachmentUrl || "",
      published: item.published !== false
    });

    setSection("homework");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingHomework(null);
    setHw({ ...emptyHomework });
  };

  const removeHomework = async id => {
    if (!window.confirm("Kya aap ye homework delete karna chahte hain?")) {
      return;
    }

    setLoading(true);

    try {
      await deleteDoc(doc(db, "homework", id));
      setMessage("Homework delete ho gaya.");
      await loadData();
    } catch (error) {
      setMessage("Delete nahi hua: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const togglePublish = async item => {
    setLoading(true);

    try {
      await setDoc(doc(db, "homework", item.id), {
        published: item.published === false,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setMessage("Homework status update ho gaya.");
      await loadData();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const averagePerformance = leaderboard.length
    ? leaderboard.reduce((sum, s) => sum + s.average, 0) / leaderboard.length
    : 0;

  const tabs = [
    ["attendance", "📅 Attendance"],
    ["homework", "📝 Homework"],
    ["performance", "📊 Performance"],
    ["leaderboard", "🏆 Leaderboard"]
  ];

  return (
    <div style={styles.page}>
      <h2 style={{ color: "#e7bd60" }}>Academic Management</h2>

      <p style={styles.muted}>
        Attendance, assignments, student performance aur leaderboard manage karein.
      </p>

      <div style={styles.tabs}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            style={{
              ...styles.tab,
              ...(section === id ? styles.active : {})
            }}
            onClick={() => {
              setSection(id);
              setMessage("");
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <div style={{ ...styles.panel, color: "#f4d27b" }}>
          {message}
        </div>
      )}

      {section !== "homework" && (
        <div style={styles.panel}>
          <label>Class filter</label>

          <select
            style={styles.input}
            value={selectedClass}
            onChange={e => setSelectedClass(e.target.value)}
          >
            <option value="All">All Classes</option>
            {classes.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <p style={styles.muted}>
            Students: {filteredStudents.length}
          </p>
        </div>
      )}

      {section === "attendance" && (
        <div style={styles.panel}>
          <h3>Daily Attendance</h3>

          <label>Attendance Date</label>
          <input
            type="date"
            style={styles.input}
            value={attendanceDate}
            onChange={e => setAttendanceDate(e.target.value)}
          />

          {filteredStudents.map(student => (
            <div key={student.id} style={styles.item}>
              <strong>{student.name || "Student"}</strong>

              <div style={styles.muted}>
                {student.className || "Class not set"}
              </div>

              <select
                style={styles.input}
                value={attendance[student.id] || "Present"}
                onChange={e => setAttendance(old => ({
                  ...old,
                  [student.id]: e.target.value
                }))}
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
              </select>
            </div>
          ))}

          {!filteredStudents.length && (
            <p style={styles.muted}>Koi student nahi mila.</p>
          )}

          <button
            type="button"
            style={styles.button}
            disabled={loading}
            onClick={saveAttendance}
          >
            {loading ? "Saving..." : "Save Attendance"}
          </button>
        </div>
      )}

      {section === "homework" && (
        <>
          <form style={styles.panel} onSubmit={saveHomework}>
            <h3>
              {editingHomework ? "Edit Homework" : "Create Homework / Assignment"}
            </h3>

            <label>Assignment Title</label>
            <input
              style={styles.input}
              value={hw.title}
              onChange={e => setHw({ ...hw, title: e.target.value })}
              placeholder="Chapter 1 Questions"
            />

            <label>Class</label>
            <select
              style={styles.input}
              value={hw.className}
              onChange={e => setHw({ ...hw, className: e.target.value })}
            >
              <option value="">Select Class</option>
              {classes.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <label>Subject</label>
            <input
              style={styles.input}
              value={hw.subject}
              onChange={e => setHw({ ...hw, subject: e.target.value })}
              placeholder="Science, Maths, English..."
            />

            <label>Instructions / Questions</label>
            <textarea
              style={{ ...styles.input, minHeight: 110 }}
              value={hw.description}
              onChange={e => setHw({ ...hw, description: e.target.value })}
              placeholder="Homework details likhein..."
            />

            <label>Due Date</label>
            <input
              type="date"
              style={styles.input}
              value={hw.dueDate}
              onChange={e => setHw({ ...hw, dueDate: e.target.value })}
            />

            <label>Attachment URL (optional)</label>
            <input
              style={styles.input}
              value={hw.attachmentUrl}
              onChange={e => setHw({ ...hw, attachmentUrl: e.target.value })}
              placeholder="PDF / document link"
            />

            <label style={{ display: "block", marginTop: 12 }}>
              <input
                type="checkbox"
                checked={hw.published}
                onChange={e => setHw({ ...hw, published: e.target.checked })}
              />
              {" "}Publish for students
            </label>

            <button
              type="submit"
              style={styles.button}
              disabled={loading}
            >
              {loading ? "Saving..." : editingHomework ? "Update Homework" : "Save Homework"}
            </button>

            {editingHomework && (
              <button
                type="button"
                style={{ ...styles.button, marginLeft: 8 }}
                onClick={cancelEdit}
              >
                Cancel Edit
              </button>
            )}
          </form>

          <div style={styles.panel}>
            <h3>All Assignments</h3>

            {homeworks.map(item => (
              <div key={item.id} style={styles.item}>
                <strong>{item.title}</strong>

                <div style={styles.muted}>
                  Class: {item.className} · Subject: {item.subject}
                </div>

                <div style={styles.muted}>
                  Due: {item.dueDate || "Not set"}
                </div>

                <div style={styles.muted}>
                  Status: {item.published === false ? "Draft" : "Published"}
                </div>

                <button
                  type="button"
                  style={styles.button}
                  onClick={() => editHomework(item)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  style={{ ...styles.button, marginLeft: 7 }}
                  onClick={() => togglePublish(item)}
                  disabled={loading}
                >
                  {item.published === false ? "Publish" : "Unpublish"}
                </button>

                <button
                  type="button"
                  style={{
                    ...styles.button,
                    marginLeft: 7,
                    background: "#b94c4c",
                    color: "#fff"
                  }}
                  onClick={() => removeHomework(item.id)}
                  disabled={loading}
                >
                  Delete
                </button>
              </div>
            ))}

            {!homeworks.length && (
              <p style={styles.muted}>Abhi koi homework nahi hai.</p>
            )}
          </div>
        </>
      )}

      {section === "performance" && (
        <div style={styles.panel}>
          <h3>Student Performance Report</h3>

          <div style={styles.grid}>
            <div style={styles.item}>
              <div style={styles.muted}>Students with test records</div>
              <h2>{leaderboard.length}</h2>
            </div>

            <div style={styles.item}>
              <div style={styles.muted}>Average performance</div>
              <h2>{averagePerformance.toFixed(1)}%</h2>
            </div>

            <div style={styles.item}>
              <div style={styles.muted}>Published test attempts</div>
              <h2>{filteredAttempts.length}</h2>
            </div>
          </div>

          {leaderboard.map(student => (
            <div key={student.id} style={styles.item}>
              <strong>{student.name}</strong>
              <div style={styles.muted}>Class: {student.className}</div>
              <div>Average Score: {student.average.toFixed(1)}%</div>
              <div style={styles.muted}>Tests attempted: {student.count}</div>
            </div>
          ))}

          {!leaderboard.length && (
            <p style={styles.muted}>
              Abhi published test results nahi mile.
            </p>
          )}
        </div>
      )}

      {section === "leaderboard" && (
        <div style={styles.panel}>
          <h3>🏆 Live Leaderboard</h3>

          <p style={styles.muted}>
            Published test attempts ke average score ke hisaab se ranking.
          </p>

          {leaderboard.map((student, index) => (
            <div
              key={student.id}
              style={{
                ...styles.item,
                borderColor: index === 0 ? "#d6a943" : "#304666"
              }}
            >
              <strong>
                {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `#${index + 1}`}
                {" "}{student.name}
              </strong>

              <div style={styles.muted}>Class: {student.className}</div>
              <div>Average: {student.average.toFixed(1)}%</div>
            </div>
          ))}

          {!leaderboard.length && (
            <p style={styles.muted}>
              Published results aane par leaderboard dikhega.
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        style={{ ...styles.button, marginBottom: 20 }}
        onClick={loadData}
        disabled={loading}
      >
        {loading ? "Refreshing..." : "↻ Refresh Data"}
      </button>
    </div>
  );
}

export default AdminAcademicTools;
