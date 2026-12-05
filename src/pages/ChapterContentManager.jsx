
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "../firebase";

const DEFAULT_SUBJECTS = {
  "6": ["Science", "Hindi", "English", "Social Science", "Urdu", "Maths"],
  "7": ["Science", "Hindi", "English", "Social Science", "Urdu", "Maths"],
  "8": ["Science", "Hindi", "English", "Social Science", "Urdu", "Maths"],
  "9": ["Science", "Social Science", "Maths", "Hindi", "Urdu", "English", "Maithili"],
  "10": ["Science", "Social Science", "Maths", "Hindi", "Urdu", "English", "Maithili"],
  "11": ["Arts", "Science", "Commerce"],
  "12": ["Arts", "Science", "Commerce"]
};

const normalize = value =>
  String(value || "")
    .replace(/^class\s*/i, "")
    .trim()
    .toLowerCase();

const getSubjectName = item =>
  item?.name || item?.subjectName || item?.title || item?.subject || "";

const getChapterName = item =>
  item?.name || item?.chapterName || item?.title || "";

const sameClass = (a, b) => normalize(a) === normalize(b);

export default function ChapterContentManager() {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [resources, setResources] = useState([]);

  const [className, setClassName] = useState("6");
  const [subjectName, setSubjectName] = useState("");
  const [chapterName, setChapterName] = useState("");
  const [type, setType] = useState("Notes");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("draft");
  const [editId, setEditId] = useState(null);

  const [filterClass, setFilterClass] = useState("6");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterChapter, setFilterChapter] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const input = {
    width: "100%",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid #c9a747",
    background: "#fff",
    color: "#172033",
    boxSizing: "border-box",
    fontSize: "14px"
  };

  const button = {
    padding: "10px 15px",
    border: "none",
    borderRadius: "8px",
    background: "linear-gradient(135deg,#f2d58a,#c18b35)",
    color: "#14233d",
    fontWeight: "bold",
    cursor: "pointer",
    margin: "4px"
  };

  const loadData = async () => {
    try {
      const names = [
        "academicClasses",
        "academicSubjects",
        "academicChapters",
        "learningResources"
      ];

      const snapshots = await Promise.all(
        names.map(name => getDocs(collection(db, name)))
      );

      setClasses(snapshots[0].docs.map(d => ({ id: d.id, ...d.data() })));
      setSubjects(snapshots[1].docs.map(d => ({ id: d.id, ...d.data() })));
      setChapters(snapshots[2].docs.map(d => ({ id: d.id, ...d.data() })));
      setResources(snapshots[3].docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      setMessage("Load error: " + error.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const classOptions = useMemo(() => {
    const standard = ["6", "7", "8", "9", "10", "11", "12"];

    const saved = classes
      .map(c => c.name || c.className)
      .filter(Boolean)
      .map(c => String(c).replace(/^class\s*/i, "").trim());

    return [...new Set([...standard, ...saved])];
  }, [classes]);

  // Default subjects + Firebase subjects, dono dikhaye jayenge.
  const getSubjectsForClass = selectedClass => {
    const defaults = DEFAULT_SUBJECTS[normalize(selectedClass)] || [];

    const saved = subjects
      .filter(s =>
        sameClass(s.className || s.class || s.classNumber, selectedClass)
      )
      .map(getSubjectName)
      .filter(Boolean);

    return [...new Set([...defaults, ...saved])];
  };

  const formSubjects = useMemo(
    () => getSubjectsForClass(className),
    [subjects, className]
  );

  const filterSubjects = useMemo(
    () => getSubjectsForClass(filterClass),
    [subjects, filterClass]
  );

  const formChapters = useMemo(() => {
    return chapters.filter(c =>
      sameClass(c.className || c.class || c.classNumber, className) &&
      (c.subjectName || c.subject) === subjectName
    );
  }, [chapters, className, subjectName]);

  const filterChapters = useMemo(() => {
    return chapters.filter(c =>
      sameClass(c.className || c.class || c.classNumber, filterClass) &&
      (c.subjectName || c.subject) === filterSubject
    );
  }, [chapters, filterClass, filterSubject]);

  const filteredResources = resources.filter(item =>
    sameClass(item.className, filterClass) &&
    (!filterSubject || item.subjectName === filterSubject) &&
    (!filterChapter || item.chapterName === filterChapter)
  );

  const reset = () => {
    setTitle("");
    setContent("");
    setLink("");
    setEditId(null);
    setStatus("draft");
    setType("Notes");
    setSubjectName("");
    setChapterName("");
  };

  const saveContent = async e => {
    e.preventDefault();

    if (!subjectName || !chapterName || !title.trim()) {
      setMessage("Class, Subject, Chapter aur Title zaroori hain.");
      return;
    }

    if (type !== "Notes" && !link.trim()) {
      setMessage("Is content ke liye link zaroori hai.");
      return;
    }

    if (type === "Notes" && !content.trim()) {
      setMessage("Notes ka content likhiye.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      let safeLink = "";

      if (link.trim()) {
        const parsed = new URL(link.trim());

        if (!["https:", "http:"].includes(parsed.protocol)) {
          throw new Error("Valid HTTPS ya HTTP link daliye.");
        }

        safeLink = parsed.href;
      }

      const data = {
        className,
        subjectName,
        chapterName,
        type,
        title: title.trim(),
        content: content.trim(),
        link: safeLink,
        status: editId ? status : "draft",
        updatedAt: serverTimestamp()
      };

      if (editId) {
        await updateDoc(doc(db, "learningResources", editId), data);
      } else {
        await addDoc(collection(db, "learningResources"), {
          ...data,
          createdAt: serverTimestamp()
        });
      }

      const wasEditing = Boolean(editId);
      reset();

      setMessage(
        wasEditing
          ? "Content update ho gaya!"
          : "Content Draft mein save ho gaya!"
      );

      await loadData();
    } catch (error) {
      setMessage("Save error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const editContent = item => {
    setClassName(item.className || "6");
    setSubjectName(item.subjectName || "");
    setChapterName(item.chapterName || "");
    setType(item.type || "PDF");
    setTitle(item.title || "");
    setContent(item.content || "");
    setLink(item.link || "");
    setStatus(item.status || "draft");
    setEditId(item.id);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const publish = async item => {
    const next = item.status === "published" ? "draft" : "published";

    if (
      next === "published" &&
      !window.confirm("Is content ko students ke liye publish karein?")
    ) {
      return;
    }

    try {
      setLoading(true);

      await updateDoc(doc(db, "learningResources", item.id), {
        status: next,
        ...(next === "published"
          ? { publishedAt: serverTimestamp() }
          : { unpublishedAt: serverTimestamp() })
      });

      setMessage(
        next === "published"
          ? "Content publish ho gaya!"
          : "Content unpublish ho gaya."
      );

      await loadData();
    } catch (error) {
      setMessage("Publish error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const remove = async item => {
    if (!window.confirm("Kya ye chapter content delete karna hai?")) return;

    try {
      await deleteDoc(doc(db, "learningResources", item.id));
      setMessage("Content delete ho gaya.");
      await loadData();
    } catch (error) {
      setMessage("Delete error: " + error.message);
    }
  };

  const field = (label, control) => (
    <label style={{ display: "grid", gap: "7px", color: "#24334a" }}>
      <strong>{label}</strong>
      {control}
    </label>
  );

  return (
    <div style={{
      background: "#fff",
      color: "#172033",
      borderRadius: "14px",
      padding: "20px"
    }}>
      <h2 style={{ color: "#14233d" }}>Chapter Content Manager</h2>

      <p>
        Har class aur subject ke chapter ke liye Notes, PDF,
        Worksheet, Lecture aur Test PDF manage karein.
      </p>

      <form onSubmit={saveContent} style={{ display: "grid", gap: "14px" }}>
        <h3 style={{ color: "#a8792c" }}>
          {editId ? "Edit Chapter Content" : "Add New Chapter Content"}
        </h3>

        {field("Class",
          <select style={input} value={className} onChange={e => {
            setClassName(e.target.value);
            setSubjectName("");
            setChapterName("");
          }}>
            {classOptions.map(c => (
              <option key={c} value={c}>Class {normalize(c)}</option>
            ))}
          </select>
        )}

        {field("Subject",
          <select style={input} value={subjectName} onChange={e => {
            setSubjectName(e.target.value);
            setChapterName("");
          }}>
            <option value="">Select Subject</option>
            {formSubjects.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}

        {field("Chapter",
          <select style={input} value={chapterName} onChange={e => setChapterName(e.target.value)}>
            <option value="">Select Chapter</option>
            {formChapters.map(c => {
              const name = getChapterName(c);
              return <option key={c.id} value={name}>{name}</option>;
            })}
          </select>
        )}

        {subjectName && formChapters.length === 0 && (
          <p style={{ color: "#a52e39", margin: 0 }}>
            Is subject ke chapters abhi add nahi hue hain.
            Pehle Admin ke Classes / Chapters section mein chapters add karein.
          </p>
        )}

        {field("Content Type",
          <select style={input} value={type} onChange={e => setType(e.target.value)}>
            <option value="Notes">Written Notes</option>
            <option value="PDF">PDF Notes</option>
            <option value="Worksheet">Worksheet</option>
            <option value="Lecture">Video Lecture</option>
            <option value="Test PDF">Chapter Test PDF</option>
            <option value="Other">Other Material</option>
          </select>
        )}

        {field("Content Title",
          <input
            style={input}
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Example: Life Processes - Complete Notes"
            required
          />
        )}

        {type === "Notes" && field("Write Notes",
          <textarea
            style={{ ...input, minHeight: "180px", lineHeight: 1.6 }}
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Yahan chapter ke notes likhein..."
          />
        )}

        {type !== "Notes" && field(
          type === "Lecture" ? "YouTube / Video Link" : "PDF / Drive Link",
          <input
            style={input}
            value={link}
            onChange={e => setLink(e.target.value)}
            placeholder="https://..."
          />
        )}

        {editId && field("Publish Status",
          <select style={input} value={status} onChange={e => setStatus(e.target.value)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        )}

        <div>
          <button style={button} disabled={loading}>
            {loading ? "Saving..." : editId ? "Update Content" : "Save as Draft"}
          </button>

          {editId && (
            <button
              type="button"
              style={{ ...button, background: "#263b5e", color: "#fff" }}
              onClick={reset}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {message && (
        <p style={{
          padding: "12px",
          background: "#edf4ff",
          borderRadius: "8px",
          color: "#17365c",
          overflowWrap: "anywhere"
        }}>
          {message}
        </p>
      )}

      <hr style={{ margin: "24px 0", borderColor: "#e1e5eb" }} />

      <h3>Find Chapter Content</h3>

      <div style={{ display: "grid", gap: "10px" }}>
        {field("Filter Class",
          <select style={input} value={filterClass} onChange={e => {
            setFilterClass(e.target.value);
            setFilterSubject("");
            setFilterChapter("");
          }}>
            {classOptions.map(c => (
              <option key={c} value={c}>Class {normalize(c)}</option>
            ))}
          </select>
        )}

        {field("Filter Subject",
          <select style={input} value={filterSubject} onChange={e => {
            setFilterSubject(e.target.value);
            setFilterChapter("");
          }}>
            <option value="">All Subjects</option>
            {filterSubjects.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}

        {field("Filter Chapter",
          <select style={input} value={filterChapter} onChange={e => setFilterChapter(e.target.value)}>
            <option value="">All Chapters</option>
            {filterChapters.map(c => {
              const name = getChapterName(c);
              return <option key={c.id} value={name}>{name}</option>;
            })}
          </select>
        )}
      </div>

      <h3 style={{ marginTop: "22px" }}>
        Content List ({filteredResources.length})
      </h3>

      {filteredResources.map(item => (
        <div key={item.id} style={{
          border: "1px solid #dce3ec",
          borderRadius: "10px",
          padding: "14px",
          marginTop: "12px",
          overflowWrap: "anywhere"
        }}>
          <strong style={{ color: "#17365c" }}>{item.title}</strong>

          <p style={{ margin: "7px 0" }}>
            Class {item.className} / {item.subjectName} / {item.chapterName}
          </p>

          <p>Type: {item.type} · Status: {item.status || "draft"}</p>

          {item.type === "Notes" && (
            <details>
              <summary style={{ cursor: "pointer", color: "#17365c" }}>
                Preview Notes
              </summary>
              <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
                {item.content}
              </p>
            </details>
          )}

          {item.link && (
            <p>
              <a href={item.link} target="_blank" rel="noreferrer">
                Open Resource
              </a>
            </p>
          )}

          <button style={button} onClick={() => editContent(item)}>
            Edit
          </button>

          <button
            style={{
              ...button,
              background: item.status === "published" ? "#a52e39" : "#16834a",
              color: "#fff"
            }}
            disabled={loading}
            onClick={() => publish(item)}
          >
            {item.status === "published" ? "Unpublish" : "Publish"}
          </button>

          <button
            style={{ ...button, background: "#a52e39", color: "#fff" }}
            onClick={() => remove(item)}
          >
            Delete
          </button>
        </div>
      ))}

      {!filteredResources.length && (
        <p>Is filter mein abhi koi content nahi hai.</p>
      )}
    </div>
  );
}
