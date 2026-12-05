
import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import {
  collection, addDoc, getDocs, getDoc, updateDoc,
  deleteDoc, doc, serverTimestamp, onSnapshot, setDoc
} from "firebase/firestore";

import { auth, db } from "../firebase";
import OnlineTests from "./OnlineTests";
import AIPDFTestGenerator from "./AIPDFTestGenerator";
import AdminLearningReels from "./AdminLearningReels.jsx";
import ChapterContentManager from "./ChapterContentManager";
import AdminRahmatSirAI from "./AdminRahmatSirAI";
import AdminAcademicTools from "./AdminAcademicTools";

const gold = "#e8bd64";

// Cloudinary settings
const CLOUDINARY_CLOUD_NAME = "tdz2dqgb";
const CLOUDINARY_UPLOAD_PRESET = "rahmat_teacher_upload";

// Cloudinary image upload function
const uploadToCloudinary = async (file) => {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", "star-rahmat-classes");

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error?.message || "Cloudinary upload failed"
    );
  }

  return result.secure_url;
};

const websiteAssetGroups = [
  {
    title: "Main Website Images",
    items: [
      ["logoUrl", "Website Logo"],
      ["rahmatPhotoUrl", "Rahmat Sir Photo"],
      ["barkatPhotoUrl", "Barkat Sir Photo"],
      ["aiLogoUrl", "AI Sir Logo"]
    ]
  },
  {
    title: "Class Folder Icons",
    items: [6, 7, 8, 9, 10, 11, 12].map(n => [
      `class${n}Icon`, `Class ${n} Folder Icon`
    ])
  },
  {
    title: "Study Zone Icons",
    items: [
      ["studyMaterialsIcon", "Study Materials"],
      ["videoLearningIcon", "Video Learning"],
      ["onlineTestsIcon", "Online Tests"],
      ["mathPantiIcon", "Math Panti"],
      ["gkQuestionsIcon", "GK Questions"],
      ["sciencePantiIcon", "Science Panti"],
      ["learningReelsIcon", "Learning Reels"],
      ["teacherAIIcon", "AI Teacher"]
    ]
  },
  {
    title: "Subject Folder Icons",
    items: [
      ["physicsIcon", "Physics"],
      ["chemistryIcon", "Chemistry"],
      ["biologyIcon", "Biology"],
      ["mathIcon", "Math"],
      ["historyIcon", "History"],
      ["geographyIcon", "Geography"],
      ["politicsIcon", "Politics"],
      ["economicsIcon", "Economics"],
      ["hindiIcon", "Hindi"],
      ["urduIcon", "Urdu"],
      ["englishIcon", "English"],
      ["maithiliIcon", "Maithili"]
    ]
  }
];

function AdminDashboard({ onHome = () => {} }) {
  const [section, setSection] = useState("home");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [students, setStudents] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [doubts, setDoubts] = useState([]);
  const [doubtReplies, setDoubtReplies] = useState({});
  const [gradingId, setGradingId] = useState(null);

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [resources, setResources] = useState([]);
  const [practiceQuestions, setPracticeQuestions] = useState([]);

  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState("6");
  const [studentPhone, setStudentPhone] = useState("");
  const [studentEditId, setStudentEditId] = useState(null);

  const [className, setClassName] = useState("");
  const [classEditId, setClassEditId] = useState(null);

  const [subjectClass, setSubjectClass] = useState("6");
  const [subjectName, setSubjectName] = useState("");
  const [subjectEditId, setSubjectEditId] = useState(null);

  const [chapterClass, setChapterClass] = useState("6");
  const [chapterSubject, setChapterSubject] = useState("");
  const [chapterName, setChapterName] = useState("");
  const [chapterEditId, setChapterEditId] = useState(null);

  const [practiceClass, setPracticeClass] = useState("6");
  const [practiceSubject, setPracticeSubject] = useState("");
  const [practiceChapter, setPracticeChapter] = useState("");
  const [practiceQuestion, setPracticeQuestion] = useState("");
  const [practiceOptions, setPracticeOptions] = useState({
    A: "", B: "", C: "", D: ""
  });
  const [practiceAnswer, setPracticeAnswer] = useState("A");
  const [practiceExplanation, setPracticeExplanation] = useState("");
  const [practiceEditId, setPracticeEditId] = useState(null);
  const [practiceStatus, setPracticeStatus] = useState("draft");

  const [materialTitle, setMaterialTitle] = useState("");
  const [materialClass, setMaterialClass] = useState("All Classes");
  const [materialLink, setMaterialLink] = useState("");

  const [replyLoading, setReplyLoading] = useState(false);
  const [resultsLoading, setResultsLoading] = useState(false);

  const [homeNotice, setHomeNotice] = useState("");
  const [noticeEnabled, setNoticeEnabled] = useState(true);
  const [websiteLoading, setWebsiteLoading] = useState(false);

  const [logoUrl, setLogoUrl] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);
  const [dpUploadingId, setDpUploadingId] = useState(null);
  const [dpRemovingId, setDpRemovingId] = useState(null);

  // Website images manager states
  const [homeAssets, setHomeAssets] = useState({});
  const [assetUploading, setAssetUploading] = useState("");

  const normalizeClass = value =>
    String(value || "").replace(/^class\s*/i, "").trim().toLowerCase();

  const sameClass = (a, b) => normalizeClass(a) === normalizeClass(b);

  const readCollection = async name => {
    const snap = await getDocs(collection(db, name));
    return snap.docs.map(item => ({ id: item.id, ...item.data() }));
  };

  const loadAll = async () => {
    try {
      const [
        studentData, materialData, classData, subjectData,
        chapterData, resourceData, practiceData
      ] = await Promise.all([
        readCollection("students"),
        readCollection("materials"),
        readCollection("academicClasses"),
        readCollection("academicSubjects"),
        readCollection("academicChapters"),
        readCollection("learningResources"),
        readCollection("practiceQuestions")
      ]);

      setStudents(studentData);
      setMaterials(materialData);
      setClasses(classData);
      setSubjects(subjectData);
      setChapters(chapterData);
      setResources(resourceData);
      setPracticeQuestions(practiceData);
    } catch (error) {
      setMessage("Data load error: " + error.message);
    }
  };

  const loadWebsiteSettings = async () => {
    try {
      const snap = await getDoc(doc(db, "websiteSettings", "home"));

      if (snap.exists()) {
        const data = snap.data();

        setHomeNotice(data.notice || "");
        setNoticeEnabled(data.noticeEnabled !== false);
        setLogoUrl(data.logoUrl || data.assets?.logoUrl || "");
        setHomeAssets(data.assets || {});
      }
    } catch (error) {
      setMessage("Website settings error: " + error.message);
    }
  };

  useEffect(() => {
    loadAll();
    loadWebsiteSettings();

    const unsubscribe = onSnapshot(
      collection(db, "doubts"),
      snap => {
        const data = snap.docs.map(item => ({
          id: item.id, ...item.data()
        }));

        data.sort((a, b) =>
          (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)
        );

        setDoubts(data);
      },
      error => setMessage("Doubts error: " + error.message)
    );

    return () => unsubscribe();
  }, []);

  const notify = text => {
    setMessage(text);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const logout = async () => {
    try {
      await signOut(auth);
      window.location.reload();
    } catch (error) {
      notify("Logout error: " + error.message);
    }
  };

  const validateImage = file => {
    if (!file) return false;

    if (!file.type.startsWith("image/")) {
      notify("Sirf image file upload karein.");
      return false;
    }

    if (file.size > 5 * 1024 * 1024) {
      notify("Image 5 MB se chhoti honi chahiye.");
      return false;
    }

    return true;
  };

  // Upload website image to Cloudinary and save URL in Firestore
  const uploadWebsiteAsset = async (key, label, file) => {
    if (!validateImage(file)) return;

    setAssetUploading(key);

    try {
      const url = await uploadToCloudinary(file);

      await setDoc(doc(db, "websiteSettings", "home"), {
        assets: {
          [key]: url
        },
        ...(key === "logoUrl" ? { logoUrl: url } : {}),
        updatedAt: serverTimestamp()
      }, { merge: true });

      setHomeAssets(prev => ({
        ...prev,
        [key]: url
      }));

      if (key === "logoUrl") {
        setLogoUrl(url);
      }

      notify(`${label} successfully upload ho gaya!`);
    } catch (error) {
      notify("Image upload error: " + error.message);
    } finally {
      setAssetUploading("");
    }
  };

  // Remove website image URL from Firestore
  const removeWebsiteAsset = async (key, label) => {
    const currentUrl = key === "logoUrl"
      ? (homeAssets.logoUrl || logoUrl)
      : homeAssets[key];

    if (!currentUrl) return;

    if (!window.confirm(`${label} remove karna hai?`)) return;

    setAssetUploading(key);

    try {
      await setDoc(doc(db, "websiteSettings", "home"), {
        assets: {
          [key]: ""
        },
        ...(key === "logoUrl" ? { logoUrl: "" } : {}),
        updatedAt: serverTimestamp()
      }, { merge: true });

      setHomeAssets(prev => ({
        ...prev,
        [key]: ""
      }));

      if (key === "logoUrl") {
        setLogoUrl("");
      }

      notify(`${label} remove ho gaya!`);
    } catch (error) {
      notify("Image remove error: " + error.message);
    } finally {
      setAssetUploading("");
    }
  };

  const uploadWebsiteLogo = async file => {
    setLogoUploading(true);
    try {
      await uploadWebsiteAsset("logoUrl", "Website Logo", file);
    } finally {
      setLogoUploading(false);
    }
  };

  const removeWebsiteLogo = async () => {
    await removeWebsiteAsset("logoUrl", "Website Logo");
  };

  // Student DP upload using Cloudinary
  const uploadStudentDP = async (student, file) => {
    if (!validateImage(file)) return;

    setDpUploadingId(student.id);

    try {
      const url = await uploadToCloudinary(file);

      await updateDoc(doc(db, "students", student.id), {
        profileImageUrl: url,
        photoURL: url,
        profileImageUpdatedAt: serverTimestamp()
      });

      setStudents(prev => prev.map(s =>
        s.id === student.id
          ? { ...s, profileImageUrl: url, photoURL: url }
          : s
      ));

      notify(`${student.name || "Student"} ki DP update ho gayi!`);
    } catch (error) {
      notify("Student DP upload error: " + error.message);
    } finally {
      setDpUploadingId(null);
    }
  };

  // Remove student DP URL from Firestore
  const removeStudentDP = async student => {
    if (!window.confirm(`${student.name || "Student"} ki DP remove karein?`)) {
      return;
    }

    setDpRemovingId(student.id);

    try {
      await updateDoc(doc(db, "students", student.id), {
        profileImageUrl: "",
        photoURL: "",
        profileImageUpdatedAt: serverTimestamp()
      });

      setStudents(prev => prev.map(s =>
        s.id === student.id
          ? { ...s, profileImageUrl: "", photoURL: "" }
          : s
      ));

      notify("DP remove ho gayi!");
    } catch (error) {
      notify("DP remove error: " + error.message);
    } finally {
      setDpRemovingId(null);
    }
  };

  const saveRecord = async (collectionName, id, data) => {
    setLoading(true);
    setMessage("");

    try {
      if (id) {
        await updateDoc(doc(db, collectionName, id), data);
      } else {
        await addDoc(collection(db, collectionName), {
          ...data,
          createdAt: serverTimestamp()
        });
      }

      await loadAll();
      notify(id ? "Successfully update ho gaya!" : "Successfully add ho gaya!");
      return true;
    } catch (error) {
      notify("Error: " + error.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const removeRecord = async (collectionName, id, label) => {
    if (!window.confirm(`${label} delete karna hai?`)) return;

    try {
      await deleteDoc(doc(db, collectionName, id));
      await loadAll();
      notify(`${label} delete ho gaya.`);
    } catch (error) {
      notify("Delete error: " + error.message);
    }
  };

  const changePublishStatus = async (collectionName, id, currentStatus, label) => {
    const nextStatus = currentStatus === "published" ? "draft" : "published";

    if (nextStatus === "published" &&
        !window.confirm(`${label} ko students ke liye publish karein?`)) return;

    try {
      const data = {
        status: nextStatus,
        ...(nextStatus === "published"
          ? { publishedAt: serverTimestamp() }
          : { unpublishedAt: serverTimestamp() })
      };

      await updateDoc(doc(db, collectionName, id), data);
      await loadAll();

      notify(nextStatus === "published"
        ? `${label} publish ho gaya!`
        : `${label} unpublish ho gaya.`);
    } catch (error) {
      notify("Publish status error: " + error.message);
    }
  };

  const saveWebsiteSettings = async e => {
    e.preventDefault();
    setWebsiteLoading(true);

    try {
      await setDoc(doc(db, "websiteSettings", "home"), {
        notice: homeNotice.trim(),
        noticeEnabled,
        logoUrl,
        updatedAt: serverTimestamp()
      }, { merge: true });

      notify("Website Home Page settings save ho gayi!");
    } catch (error) {
      notify("Website settings error: " + error.message);
    } finally {
      setWebsiteLoading(false);
    }
  };

  const saveStudent = async e => {
    e.preventDefault();

    const ok = await saveRecord("students", studentEditId, {
      name: studentName.trim(),
      className: studentClass,
      phone: studentPhone.trim()
    });

    if (ok) {
      setStudentName("");
      setStudentClass("6");
      setStudentPhone("");
      setStudentEditId(null);
    }
  };

  const saveClass = async e => {
    e.preventDefault();
    const clean = className.trim();
    if (!clean) return;

    const ok = await saveRecord("academicClasses", classEditId, {
      name: clean,
      className: clean
    });

    if (ok) {
      setClassName("");
      setClassEditId(null);
    }
  };

  const saveSubject = async e => {
    e.preventDefault();
    if (!subjectName.trim()) return;

    const ok = await saveRecord("academicSubjects", subjectEditId, {
      className: subjectClass,
      name: subjectName.trim()
    });

    if (ok) {
      setSubjectName("");
      setSubjectEditId(null);
    }
  };

  const saveChapter = async e => {
    e.preventDefault();

    if (!chapterSubject || !chapterName.trim()) {
      notify("Subject aur chapter ka naam select karein.");
      return;
    }

    const ok = await saveRecord("academicChapters", chapterEditId, {
      className: chapterClass,
      subjectName: chapterSubject,
      name: chapterName.trim()
    });

    if (ok) {
      setChapterName("");
      setChapterEditId(null);
    }
  };

  const savePracticeQuestion = async e => {
    e.preventDefault();

    if (!practiceSubject || !practiceChapter) {
      notify("Class, subject aur chapter select karein.");
      return;
    }

    if (!practiceQuestion.trim() ||
        Object.values(practiceOptions).some(value => !value.trim())) {
      notify("Question aur chaaron options bharna zaroori hai.");
      return;
    }

    const ok = await saveRecord("practiceQuestions", practiceEditId, {
      className: practiceClass,
      subjectName: practiceSubject,
      chapterName: practiceChapter,
      question: practiceQuestion.trim(),
      options: {
        A: practiceOptions.A.trim(),
        B: practiceOptions.B.trim(),
        C: practiceOptions.C.trim(),
        D: practiceOptions.D.trim()
      },
      answer: practiceAnswer,
      explanation: practiceExplanation.trim(),
      status: practiceEditId ? practiceStatus : "draft"
    });

    if (ok) {
      setPracticeQuestion("");
      setPracticeOptions({ A: "", B: "", C: "", D: "" });
      setPracticeAnswer("A");
      setPracticeExplanation("");
      setPracticeEditId(null);
      setPracticeStatus("draft");
    }
  };

  const editPracticeQuestion = item => {
    setPracticeClass(item.className || "6");
    setPracticeSubject(item.subjectName || "");
    setPracticeChapter(item.chapterName || "");
    setPracticeQuestion(item.question || "");
    setPracticeOptions({
      A: item.options?.A || "",
      B: item.options?.B || "",
      C: item.options?.C || "",
      D: item.options?.D || ""
    });
    setPracticeAnswer(item.answer || "A");
    setPracticeExplanation(item.explanation || "");
    setPracticeStatus(item.status || "draft");
    setPracticeEditId(item.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveMaterial = async e => {
    e.preventDefault();

    try {
      const url = new URL(materialLink.trim());
      if (!["http:", "https:"].includes(url.protocol)) throw new Error();

      const ok = await saveRecord("materials", null, {
        title: materialTitle.trim(),
        className: materialClass,
        link: url.href,
        status: "draft"
      });

      if (ok) {
        setMaterialTitle("");
        setMaterialLink("");
        setMaterialClass("All Classes");
      }
    } catch {
      notify("Valid PDF link daliye.");
    }
  };

  const loadAttempts = async () => {
    setResultsLoading(true);

    try {
      const data = await readCollection("testAttempts");

      data.sort((a, b) =>
        (b.submittedAt?.seconds || 0) - (a.submittedAt?.seconds || 0)
      );

      setAttempts(data);
    } catch (error) {
      notify("Results error: " + error.message);
    } finally {
      setResultsLoading(false);
    }
  };

  const checkAndPublishResult = async attempt => {
    if (attempt.resultPublished) return;
    if (!window.confirm("Result calculate karke publish karein?")) return;

    setGradingId(attempt.id);

    try {
      const [testSnap, keySnap] = await Promise.all([
        getDoc(doc(db, "tests", attempt.testId)),
        getDoc(doc(db, "testAnswerKeys", attempt.testId))
      ]);

      if (!testSnap.exists()) throw new Error("Test nahi mila.");
      if (!keySnap.exists()) throw new Error("Answer key nahi mili.");

      const questions = testSnap.data().questions || [];
      const answers = keySnap.data().answers || [];
      const studentAnswers = attempt.answers || {};

      if (!questions.length || answers.length !== questions.length) {
        throw new Error("Questions aur answer key match nahi karte.");
      }

      let correct = 0;
      let wrong = 0;
      let unanswered = 0;

      const review = questions.map((q, i) => {
        const studentAnswer = studentAnswers[i] || "";
        const correctAnswer = answers[i]?.answer || "";

        const isCorrect = !!studentAnswer &&
          String(studentAnswer).trim().toUpperCase() ===
          String(correctAnswer).trim().toUpperCase();

        if (!studentAnswer) unanswered++;
        else if (isCorrect) correct++;
        else wrong++;

        return {
          question: q.question || "",
          options: q.options || {},
          studentAnswer,
          correctAnswer,
          explanation: answers[i]?.explanation || "",
          isCorrect
        };
      });

      await updateDoc(doc(db, "testAttempts", attempt.id), {
        correctCount: correct,
        wrongCount: wrong,
        unansweredCount: unanswered,
        totalQuestions: questions.length,
        score: correct,
        totalMarks: questions.length,
        percentage: Number((correct / questions.length * 100).toFixed(2)),
        review,
        resultPublished: true,
        resultPublishedAt: serverTimestamp()
      });

      notify(`Result publish ho gaya: ${correct}/${questions.length}`);
      await loadAttempts();
    } catch (error) {
      notify("Result error: " + error.message);
    } finally {
      setGradingId(null);
    }
  };

  const sendDoubtReply = async uid => {
    const reply = (doubtReplies[uid] || "").trim();
    if (!reply) return notify("Reply likhiye.");

    setReplyLoading(true);

    try {
      const messages = doubts.filter(d => d.studentUid === uid);
      const latest = messages[messages.length - 1];

      await addDoc(collection(db, "doubts"), {
        studentUid: uid,
        senderRole: "teacher",
        text: reply,
        testId: latest?.testId || "",
        testTitle: latest?.testTitle || "",
        createdAt: serverTimestamp()
      });

      setDoubtReplies(prev => ({ ...prev, [uid]: "" }));
      notify("Reply student ko bhej diya gaya!");
    } catch (error) {
      notify("Reply error: " + error.message);
    } finally {
      setReplyLoading(false);
    }
  };

  const doubtChats = Object.values(
    doubts.reduce((groups, item) => {
      const uid = item.studentUid || "unknown";

      if (!groups[uid]) {
        groups[uid] = { studentUid: uid, messages: [] };
      }

      groups[uid].messages.push(item);
      return groups;
    }, {})
  );

  const nav = [
    ["home", "⌂", "Dashboard"],
    ["website", "✦", "Website Home Control"],
    ["websiteImages", "🖼️", "Website Images & Logo"],
    ["classes", "▦", "Class Folders"],
    ["subjects", "▤", "Subjects"],
    ["chapters", "▣", "Chapters"],
    ["resources", "▧", "Chapter Content Manager"],
    ["practice", "✎", "Practice Questions"],
    ["students", "♙", "Students"],
    ["academic", "📚", "Academic Management"],
    ["materials", "▤", "Old Materials"],
    ["tests", "✎", "Online Tests"],
    ["aiTest", "✦", "AI PDF Generator"],
    ["aiReels", "🎬", "AI Learning Reels"],
    ["aiTeacher", "👨🏻‍🏫", "Rahmat Sir AI Teacher"],
    ["results", "▥", "Test Results"],
    ["doubts", "✉", "Student Doubts"]
  ];

  const button = {
    background: "linear-gradient(135deg,#f2d58a,#c18b35)",
    color: "#14233d",
    border: "1px solid #ffe3a2",
    padding: "11px 16px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: "bold",
    margin: "4px"
  };

  const secondaryButton = {
    background: "#17365c",
    color: "#fff",
    border: "1px solid #496b91",
    padding: "9px 13px",
    borderRadius: "8px",
    cursor: "pointer",
    margin: "4px",
    fontWeight: "bold"
  };

  const dangerButton = {
    ...secondaryButton,
    background: "#a52e39",
    border: "1px solid #ed7880"
  };

  const input = {
    width: "100%",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid #bdc9d8",
    background: "#fff",
    color: "#172033",
    boxSizing: "border-box",
    fontSize: "14px"
  };

  const field = (label, control) => (
    <label style={{ display: "grid", gap: "7px", color: "#26364c" }}>
      <strong>{label}</strong>
      {control}
    </label>
  );

  const chapterSubjects = subjects.filter(
    s => sameClass(s.className, chapterClass)
  );

  const practiceSubjects = subjects.filter(
    s => sameClass(s.className, practiceClass)
  );

  const practiceChapters = chapters.filter(
    c => sameClass(c.className, practiceClass) &&
      c.subjectName === practiceSubject
  );

  const pageTitle = nav.find(n => n[0] === section)?.[2] || "Dashboard";

  const classOptions = (
    <>
      {[6, 7, 8, 9, 10, 11, 12].map(n =>
        <option key={n} value={String(n)}>Class {n}</option>
      )}

      {classes.map(c => {
        const value = c.name || c.className;
        return <option key={c.id} value={value}>{value}</option>;
      })}
    </>
  );

  const statusBadge = status => {
    const published = status === "published";

    return (
      <span style={{
        display: "inline-block",
        padding: "5px 10px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: "bold",
        color: published ? "#075b35" : "#85500b",
        background: published ? "#d5f7e5" : "#fff0cb"
      }}>
        {published ? "PUBLISHED" : "DRAFT / NOT PUBLISHED"}
      </span>
    );
  };

  const listCard = {
    border: "1px solid #dce3ec",
    borderRadius: "11px",
    padding: "14px",
    marginTop: "11px",
    background: "#fbfcff",
    overflowWrap: "anywhere"
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#071326",
      color: "#fff",
      fontFamily: "Arial,sans-serif"
    }}>
      <style>{`
        * { box-sizing:border-box; }

        .admin-layout {
          display:flex;
          min-height:100vh;
        }

        .admin-sidebar {
          width:260px;
          flex-shrink:0;
          padding:20px 13px;
          background:linear-gradient(180deg,#0b1c37,#061226);
          border-right:1px solid #b58a45;
        }

        .admin-main {
          flex:1;
          min-width:0;
          padding:26px;
        }

        .admin-nav {
          width:100%;
          display:flex;
          gap:11px;
          align-items:center;
          padding:12px 11px;
          margin:4px 0;
          border-radius:9px;
          border:1px solid #304665;
          color:#e4edfa;
          background:#102747;
          text-align:left;
          cursor:pointer;
          font-size:13px;
          font-weight:600;
        }

        .admin-nav.active {
          background:linear-gradient(90deg,#e7bd69,#b88738);
          color:#10213a;
          border-color:#ffe2a1;
          font-weight:bold;
        }

        .admin-card {
          background:#fff;
          color:#172033;
          padding:22px;
          border-radius:15px;
          margin-top:18px;
          box-shadow:0 8px 24px #0002;
        }

        .admin-grid {
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(175px,1fr));
          gap:15px;
          margin-top:20px;
        }

        .admin-form {
          display:grid;
          gap:14px;
          grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
          align-items:end;
        }

        .asset-grid {
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
          gap:15px;
          margin-top:15px;
        }

        .asset-card {
          border:1px solid #dce3ec;
          border-radius:12px;
          padding:14px;
          background:#fbfcff;
          min-width:0;
        }

        .asset-preview {
          width:100%;
          height:135px;
          object-fit:contain;
          background:#edf2f8;
          border:1px solid #dce3ec;
          border-radius:9px;
          margin:10px 0;
        }

        button:disabled {
          opacity:.55;
          cursor:not-allowed;
        }

        @media(max-width:800px) {
          .admin-layout { display:block; }

          .admin-sidebar {
            width:100%;
            border-right:0;
            border-bottom:1px solid #b58a45;
          }

          .admin-sidebar nav {
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:3px;
          }

          .admin-main { padding:14px; }
        }

        @media(max-width:420px) {
          .admin-nav {
            font-size:11px;
            padding:10px 6px;
          }

          .admin-card { padding:15px; }
        }
      `}</style>

      <div className="admin-layout">
        <aside className="admin-sidebar">
          <div style={{ textAlign: "center", padding: "10px 5px 20px" }}>
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="STAR RAHMAT CLASSES Logo"
                style={{
                  width: "75px",
                  height: "75px",
                  borderRadius: "50%",
                  objectFit: "contain",
                  background: "#fff",
                  border: `2px solid ${gold}`,
                  padding: "4px"
                }}
              />
            ) : (
              <div style={{
                width: "65px",
                height: "65px",
                borderRadius: "50%",
                border: `2px solid ${gold}`,
                margin: "auto",
                display: "grid",
                placeItems: "center",
                color: gold,
                fontSize: "27px",
                fontWeight: "bold"
              }}>SR</div>
            )}

            <h2 style={{ color: gold, fontSize: "18px", marginBottom: "5px" }}>
              STAR RAHMAT
            </h2>

            <div style={{
              color: "#c6d2e4",
              fontSize: "12px",
              letterSpacing: "3px"
            }}>CLASSES</div>

            <p style={{ color: "#9eb0c8", fontSize: "11px" }}>
              ADMIN CONTROL CENTER
            </p>
          </div>

          <button onClick={onHome} style={{ ...button, width: "100%" }}>
            ⌂ Visit Website Home
          </button>

          <nav>
            {nav.map(([id, icon, label]) => (
              <button
                key={id}
                className={`admin-nav ${section === id ? "active" : ""}`}
                onClick={() => {
                  setSection(id);
                  setMessage("");

                  if (id === "results") loadAttempts();
                  if (id === "website" || id === "websiteImages") {
                    loadWebsiteSettings();
                  }
                }}
              >
                <span style={{ fontSize: "18px", width: "22px" }}>{icon}</span>
                {label}
                {id === "doubts" && ` (${doubtChats.length})`}
              </button>
            ))}
          </nav>

          <button onClick={logout} style={{
            ...secondaryButton,
            width: "100%",
            marginTop: "20px",
            background: "#a52e39",
            borderColor: "#ed7880"
          }}>
            ↪ Logout
          </button>
        </aside>

        <main className="admin-main">
          <header style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            borderBottom: "1px solid #304665",
            paddingBottom: "18px"
          }}>
            <div>
              <div style={{
                color: gold,
                fontSize: "12px",
                letterSpacing: "2px"
              }}>
                STAR RAHMAT CLASSES / ADMIN
              </div>

              <h1 style={{ margin: "7px 0", fontSize: "25px" }}>
                {pageTitle}
              </h1>

              <div style={{ color: "#aabbd0", fontSize: "13px" }}>
                Welcome back, Admin
              </div>
            </div>

            <div style={{
              color: gold,
              border: `1px solid ${gold}`,
              padding: "10px 14px",
              borderRadius: "10px"
            }}>✦ Premium Admin</div>
          </header>

          {message && (
            <div style={{
              marginTop: "16px",
              padding: "13px",
              borderRadius: "9px",
              background: "#183d39",
              border: "1px solid #4c9b7d",
              color: "#d4ffea"
            }}>{message}</div>
          )}

          {section === "home" && (
            <>
              <h2 style={{ color: gold, marginTop: "25px" }}>
                Welcome to your Control Center
              </h2>

              <p style={{ color: "#b6c4d8" }}>
                Classes, chapters, study content aur publishing yahan se manage karein.
              </p>

              <div className="admin-grid">
                {[
                  ["Total Students", students.length, "♙"],
                  ["Classes", classes.length, "▦"],
                  ["Subjects", subjects.length, "▤"],
                  ["Chapters", chapters.length, "▣"],
                  ["Learning Content", resources.length, "▧"],
                  ["Practice Questions", practiceQuestions.length, "✎"],
                  ["Study Materials", materials.length, "▤"],
                  ["Student Doubts", doubtChats.length, "✉"]
                ].map(([label, count, icon]) => (
                  <div key={label} style={{
                    background: "#102443",
                    border: "1px solid #304665",
                    borderRadius: "16px",
                    padding: "20px",
                    color: "#fff",
                    boxShadow: "0 8px 24px #0003"
                  }}>
                    <div style={{ color: gold, fontSize: "25px" }}>{icon}</div>
                    <div style={{
                      fontSize: "30px",
                      fontWeight: "bold",
                      marginTop: "10px"
                    }}>{count}</div>
                    <div style={{ color: "#c1cde0", marginTop: "5px" }}>
                      {label}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{
                background: "#102443",
                border: "1px solid #304665",
                borderRadius: "16px",
                padding: "20px",
                marginTop: "20px"
              }}>
                <h3 style={{ color: gold }}>Quick Actions</h3>

                {[
                  ["website", "Website Control"],
                  ["websiteImages", "🖼️ Website Images"],
                  ["classes", "Manage Classes"],
                  ["subjects", "Add Subject"],
                  ["chapters", "Add Chapter"],
                  ["resources", "Manage Chapter Content"],
                  ["practice", "Add Practice Question"],
                  ["academic", "Academic Management"],
                  ["tests", "Manage Tests"],
                  ["aiReels", "🎬 AI Learning Reels"]
                ].map(([id, label]) => (
                  <button
                    key={id}
                    style={button}
                    onClick={() => setSection(id)}
                  >
                    + {label}
                  </button>
                ))}
              </div>
            </>
          )}

          {section === "website" && (
            <div className="admin-card">
              <h2>Website Home Page Control</h2>

              <div style={{
                padding: "16px",
                background: "#f1f5f9",
                borderRadius: "12px",
                marginBottom: "20px"
              }}>
                <h3>Website Logo Control</h3>

                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Website Logo"
                    style={{
                      width: "110px",
                      height: "110px",
                      objectFit: "contain",
                      borderRadius: "12px",
                      background: "#fff",
                      padding: "8px",
                      border: "1px solid #ddd"
                    }}
                  />
                ) : (
                  <p>Abhi website logo set nahi hai.</p>
                )}

                <p>Yahan se website ka logo upload ya change karein.</p>

                <input
                  type="file"
                  accept="image/*"
                  disabled={logoUploading || assetUploading === "logoUrl"}
                  onChange={e => {
                    uploadWebsiteLogo(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />

                {logoUploading && <p>Logo upload ho raha hai...</p>}

                {logoUrl && (
                  <button
                    type="button"
                    style={dangerButton}
                    onClick={removeWebsiteLogo}
                  >
                    Remove Logo
                  </button>
                )}
              </div>

              <h3>Homepage Notice Control</h3>

              <form
                onSubmit={saveWebsiteSettings}
                style={{ display: "grid", gap: "15px" }}
              >
                {field("Homepage Notice",
                  <textarea
                    style={{ ...input, minHeight: "120px" }}
                    value={homeNotice}
                    onChange={e => setHomeNotice(e.target.value)}
                    placeholder="Class 10 ka new test Sunday ko hoga..."
                  />
                )}

                <label style={{
                  display: "flex",
                  gap: "10px",
                  alignItems: "center"
                }}>
                  <input
                    type="checkbox"
                    checked={noticeEnabled}
                    onChange={e => setNoticeEnabled(e.target.checked)}
                  />
                  <strong>Notice enabled rakhein</strong>
                </label>

                <button style={button} disabled={websiteLoading}>
                  {websiteLoading ? "Saving..." : "Save Website Settings"}
                </button>
              </form>

              <div style={{
                marginTop: "20px",
                padding: "15px",
                background: "#f8fafc",
                borderRadius: "10px"
              }}>
                <h3>Notice Preview</h3>

                {noticeEnabled && homeNotice.trim()
                  ? <p>{homeNotice}</p>
                  : <p>Notice disabled hai ya abhi likha nahi gaya.</p>}
              </div>
            </div>
          )}

          {section === "websiteImages" && (
            <div className="admin-card">
              <h2>🖼️ Website Images & Logo Manager</h2>

              <p style={{ color: "#53657c", lineHeight: 1.6 }}>
                Yahan se website ke logo, teachers ki photos, class folders,
                subject folders aur Study Zone icons upload ya change kar sakte hain.
                Har image maximum 5 MB ki honi chahiye.
              </p>

              <div style={{
                padding: "13px",
                background: "#eaf3ff",
                border: "1px solid #c8dcf5",
                borderRadius: "10px",
                margin: "15px 0"
              }}>
                <strong>Cloudinary Upload:</strong> Images Cloudinary par upload
                hongi aur unke links Firebase Firestore mein save honge.
              </div>

              {websiteAssetGroups.map(group => (
                <section key={group.title} style={{ marginTop: "28px" }}>
                  <h3 style={{
                    color: "#17365c",
                    borderBottom: "2px solid #e8bd64",
                    paddingBottom: "10px"
                  }}>
                    {group.title}
                  </h3>

                  <div className="asset-grid">
                    {group.items.map(([key, label]) => {
                      const imageUrl = key === "logoUrl"
                        ? (homeAssets.logoUrl || logoUrl || "")
                        : (homeAssets[key] || "");

                      const isUploading = assetUploading === key;

                      return (
                        <div className="asset-card" key={key}>
                          <strong>{label}</strong>

                          {imageUrl ? (
                            <img
                              className="asset-preview"
                              src={imageUrl}
                              alt={label}
                            />
                          ) : (
                            <div
                              className="asset-preview"
                              style={{
                                display: "grid",
                                placeItems: "center",
                                color: "#8292a8",
                                fontSize: "14px"
                              }}
                            >
                              No Image Uploaded
                            </div>
                          )}

                          <label style={{
                            display: "block",
                            background: "#17365c",
                            color: "#fff",
                            padding: "10px",
                            borderRadius: "8px",
                            textAlign: "center",
                            cursor: isUploading ? "not-allowed" : "pointer",
                            marginTop: "8px"
                          }}>
                            {isUploading
                              ? "Uploading..."
                              : imageUrl ? "📷 Change Image" : "＋ Upload Image"}

                            <input
                              type="file"
                              accept="image/*"
                              disabled={!!assetUploading}
                              style={{ display: "none" }}
                              onChange={e => {
                                const file = e.target.files?.[0];

                                if (file) {
                                  uploadWebsiteAsset(key, label, file);
                                }

                                e.target.value = "";
                              }}
                            />
                          </label>

                          {imageUrl && (
                            <button
                              type="button"
                              style={{
                                ...dangerButton,
                                width: "100%",
                                margin: "8px 0 0"
                              }}
                              disabled={!!assetUploading}
                              onClick={() => removeWebsiteAsset(key, label)}
                            >
                              Remove Image
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {section === "classes" && (
            <div className="admin-card">
              <h2>Class Folder Management</h2>

              <form className="admin-form" onSubmit={saveClass}>
                {field("Class Name",
                  <input
                    style={input}
                    value={className}
                    onChange={e => setClassName(e.target.value)}
                    placeholder="Example: 6 or Class 6"
                    required
                  />
                )}

                <button style={button} disabled={loading}>
                  {classEditId ? "Update Class" : "＋ Add Class"}
                </button>

                {classEditId && (
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={() => {
                      setClassEditId(null);
                      setClassName("");
                    }}
                  >Cancel</button>
                )}
              </form>

              <h3>Available Classes ({classes.length})</h3>

              {classes.map(item => (
                <div key={item.id} style={listCard}>
                  <strong>{item.name || item.className}</strong>

                  <button style={secondaryButton} onClick={() => {
                    setClassName(item.name || item.className);
                    setClassEditId(item.id);
                  }}>Edit</button>

                  <button
                    style={dangerButton}
                    onClick={() => removeRecord("academicClasses", item.id, "Class")}
                  >Delete</button>
                </div>
              ))}
            </div>
          )}

          {section === "subjects" && (
            <div className="admin-card">
              <h2>Subject Management</h2>

              <form className="admin-form" onSubmit={saveSubject}>
                {field("Select Class",
                  <select
                    style={input}
                    value={subjectClass}
                    onChange={e => setSubjectClass(e.target.value)}
                  >{classOptions}</select>
                )}

                {field("Subject Name",
                  <input
                    style={input}
                    value={subjectName}
                    onChange={e => setSubjectName(e.target.value)}
                    placeholder="Science, Math, Hindi..."
                    required
                  />
                )}

                <button style={button} disabled={loading}>
                  {subjectEditId ? "Update Subject" : "＋ Add Subject"}
                </button>

                {subjectEditId && (
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={() => {
                      setSubjectEditId(null);
                      setSubjectName("");
                    }}
                  >Cancel</button>
                )}
              </form>

              <h3>All Subjects ({subjects.length})</h3>

              {subjects.map(item => (
                <div key={item.id} style={listCard}>
                  <strong>{item.name}</strong> — Class {item.className}

                  <button style={secondaryButton} onClick={() => {
                    setSubjectClass(item.className);
                    setSubjectName(item.name);
                    setSubjectEditId(item.id);
                  }}>Edit</button>

                  <button
                    style={dangerButton}
                    onClick={() => removeRecord("academicSubjects", item.id, "Subject")}
                  >Delete</button>
                </div>
              ))}
            </div>
          )}

          {section === "chapters" && (
            <div className="admin-card">
              <h2>Chapter Management</h2>

              <form className="admin-form" onSubmit={saveChapter}>
                {field("Select Class",
                  <select
                    style={input}
                    value={chapterClass}
                    onChange={e => {
                      setChapterClass(e.target.value);
                      setChapterSubject("");
                    }}
                  >{classOptions}</select>
                )}

                {field("Select Subject",
                  <select
                    style={input}
                    value={chapterSubject}
                    onChange={e => setChapterSubject(e.target.value)}
                    required
                  >
                    <option value="">Choose Subject</option>
                    {chapterSubjects.map(s =>
                      <option key={s.id} value={s.name}>{s.name}</option>
                    )}
                  </select>
                )}

                {field("Chapter Name",
                  <input
                    style={input}
                    value={chapterName}
                    onChange={e => setChapterName(e.target.value)}
                    placeholder="Chapter 1 - Introduction"
                    required
                  />
                )}

                <button style={button} disabled={loading}>
                  {chapterEditId ? "Update Chapter" : "＋ Add Chapter"}
                </button>

                {chapterEditId && (
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={() => {
                      setChapterEditId(null);
                      setChapterName("");
                    }}
                  >Cancel</button>
                )}
              </form>

              <h3>All Chapters ({chapters.length})</h3>

              {chapters.map(item => (
                <div key={item.id} style={listCard}>
                  <strong>{item.name}</strong>
                  <div>Class {item.className} / {item.subjectName}</div>

                  <button style={secondaryButton} onClick={() => {
                    setChapterClass(item.className);
                    setChapterSubject(item.subjectName);
                    setChapterName(item.name);
                    setChapterEditId(item.id);
                  }}>Edit</button>

                  <button
                    style={dangerButton}
                    onClick={() => removeRecord("academicChapters", item.id, "Chapter")}
                  >Delete</button>
                </div>
              ))}
            </div>
          )}

          {section === "resources" && (
            <div className="admin-card">
              <h2>Chapter Content Manager</h2>

              <p>
                Har class, subject aur chapter ke Notes, PDFs, Worksheets,
                Lectures aur Tests yahan manage karein.
              </p>

              <ChapterContentManager />
            </div>
          )}

          {section === "practice" && (
            <div className="admin-card">
              <h2>Chapter-wise Practice Questions</h2>

              <p>
                Question, four options, correct answer aur explanation add karein.
                Naya question Draft mein save hoga.
              </p>

              <form onSubmit={savePracticeQuestion} style={{
                display: "grid",
                gap: "13px"
              }}>
                <div className="admin-form">
                  {field("Class",
                    <select
                      style={input}
                      value={practiceClass}
                      onChange={e => {
                        setPracticeClass(e.target.value);
                        setPracticeSubject("");
                        setPracticeChapter("");
                      }}
                    >{classOptions}</select>
                  )}

                  {field("Subject",
                    <select
                      style={input}
                      value={practiceSubject}
                      onChange={e => {
                        setPracticeSubject(e.target.value);
                        setPracticeChapter("");
                      }}
                    >
                      <option value="">Choose Subject</option>
                      {practiceSubjects.map(s =>
                        <option key={s.id} value={s.name}>{s.name}</option>
                      )}
                    </select>
                  )}

                  {field("Chapter",
                    <select
                      style={input}
                      value={practiceChapter}
                      onChange={e => setPracticeChapter(e.target.value)}
                    >
                      <option value="">Choose Chapter</option>
                      {practiceChapters.map(c =>
                        <option key={c.id} value={c.name}>{c.name}</option>
                      )}
                    </select>
                  )}
                </div>

                {field("Question",
                  <textarea
                    style={{ ...input, minHeight: "85px" }}
                    value={practiceQuestion}
                    onChange={e => setPracticeQuestion(e.target.value)}
                    placeholder="Apna question likhein..."
                    required
                  />
                )}

                <div className="admin-form">
                  {["A", "B", "C", "D"].map(letter =>
                    field(`Option ${letter}`,
                      <input
                        style={input}
                        value={practiceOptions[letter]}
                        onChange={e => setPracticeOptions(prev => ({
                          ...prev,
                          [letter]: e.target.value
                        }))}
                        placeholder={`Option ${letter}`}
                        required
                      />
                    )
                  )}
                </div>

                {field("Correct Answer",
                  <select
                    style={input}
                    value={practiceAnswer}
                    onChange={e => setPracticeAnswer(e.target.value)}
                  >
                    {["A", "B", "C", "D"].map(letter =>
                      <option key={letter} value={letter}>Option {letter}</option>
                    )}
                  </select>
                )}

                {field("Explanation",
                  <textarea
                    style={{ ...input, minHeight: "75px" }}
                    value={practiceExplanation}
                    onChange={e => setPracticeExplanation(e.target.value)}
                    placeholder="Answer ka explanation (optional)"
                  />
                )}

                {practiceEditId && field("Status",
                  <select
                    style={input}
                    value={practiceStatus}
                    onChange={e => setPracticeStatus(e.target.value)}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                )}

                <div>
                  <button style={button} disabled={loading}>
                    {practiceEditId ? "Update Question" : "＋ Save Question as Draft"}
                  </button>

                  {practiceEditId && (
                    <button
                      type="button"
                      style={secondaryButton}
                      onClick={() => {
                        setPracticeEditId(null);
                        setPracticeQuestion("");
                        setPracticeOptions({ A: "", B: "", C: "", D: "" });
                        setPracticeAnswer("A");
                        setPracticeExplanation("");
                        setPracticeStatus("draft");
                      }}
                    >Cancel Edit</button>
                  )}
                </div>
              </form>

              <h3>All Practice Questions ({practiceQuestions.length})</h3>

              {practiceQuestions.map(item => (
                <div key={item.id} style={listCard}>
                  <strong>{item.question}</strong>

                  <p>
                    Class {item.className} / {item.subjectName} / {item.chapterName}
                  </p>

                  {Object.entries(item.options || {}).map(([key, value]) =>
                    <div key={key}>{key}. {value}</div>
                  )}

                  <p>Correct answer: {item.answer || "Not set"}</p>

                  {item.explanation && <p>Explanation: {item.explanation}</p>}

                  {statusBadge(item.status)}

                  <div>
                    <button
                      style={secondaryButton}
                      onClick={() => editPracticeQuestion(item)}
                    >Edit</button>

                    <button
                      style={{
                        ...button,
                        background: item.status === "published" ? "#a52e39" : "#16834a",
                        color: "#fff"
                      }}
                      onClick={() => changePublishStatus(
                        "practiceQuestions", item.id, item.status, "Practice question"
                      )}
                    >
                      {item.status === "published" ? "Unpublish" : "Publish"}
                    </button>

                    <button
                      style={dangerButton}
                      onClick={() => removeRecord(
                        "practiceQuestions", item.id, "Practice question"
                      )}
                    >Delete</button>
                  </div>
                </div>
              ))}

              {!practiceQuestions.length && <p>Abhi koi practice question nahi hai.</p>}
            </div>
          )}

          {section === "students" && (
            <div className="admin-card">
              <h2>Student Management</h2>

              <form onSubmit={saveStudent} className="admin-form">
                {field("Student Name",
                  <input
                    style={input}
                    value={studentName}
                    onChange={e => setStudentName(e.target.value)}
                    required
                  />
                )}

                {field("Class",
                  <select
                    style={input}
                    value={studentClass}
                    onChange={e => setStudentClass(e.target.value)}
                  >
                    {[6, 7, 8, 9, 10, 11, 12].map(n =>
                      <option key={n} value={String(n)}>Class {n}</option>
                    )}
                  </select>
                )}

                {field("Mobile Number",
                  <input
                    style={input}
                    value={studentPhone}
                    onChange={e => setStudentPhone(e.target.value)}
                  />
                )}

                <button style={button} disabled={loading}>
                  {studentEditId ? "Update Student" : "＋ Add Student"}
                </button>

                {studentEditId && (
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={() => {
                      setStudentEditId(null);
                      setStudentName("");
                      setStudentPhone("");
                      setStudentClass("6");
                    }}
                  >Cancel</button>
                )}
              </form>

              <h3>Students ({students.length})</h3>

              {students.map(s => {
                const imageUrl = s.profileImageUrl || s.photoURL || "";

                return (
                  <div key={s.id} style={listCard}>
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      flexWrap: "wrap"
                    }}>
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={s.name || "Student"}
                          style={{
                            width: "68px",
                            height: "68px",
                            borderRadius: "50%",
                            objectFit: "cover",
                            border: "2px solid #d5a84e"
                          }}
                        />
                      ) : (
                        <div style={{
                          width: "68px",
                          height: "68px",
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          background: "#e7edf5",
                          color: "#18365b",
                          fontSize: "25px",
                          fontWeight: "bold",
                          border: "2px solid #d5a84e"
                        }}>
                          {(s.name || "S").charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div style={{ flex: 1, minWidth: "160px" }}>
                        <strong>{s.name}</strong>
                        <div>Class {s.className} · {s.phone || "No phone"}</div>

                        <label style={{
                          ...secondaryButton,
                          display: "inline-block",
                          cursor: "pointer"
                        }}>
                          {dpUploadingId === s.id ? "Uploading..." : "📷 Change DP"}

                          <input
                            type="file"
                            accept="image/*"
                            disabled={dpUploadingId === s.id}
                            style={{ display: "none" }}
                            onChange={e => {
                              uploadStudentDP(s, e.target.files?.[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>

                        {imageUrl && (
                          <button
                            type="button"
                            style={dangerButton}
                            disabled={dpRemovingId === s.id}
                            onClick={() => removeStudentDP(s)}
                          >
                            {dpRemovingId === s.id ? "Removing..." : "Remove DP"}
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ marginTop: "10px" }}>
                      <button style={secondaryButton} onClick={() => {
                        setStudentName(s.name || "");
                        setStudentClass(s.className || "6");
                        setStudentPhone(s.phone || "");
                        setStudentEditId(s.id);
                      }}>Edit</button>

                      <button
                        style={dangerButton}
                        onClick={() => removeRecord("students", s.id, "Student")}
                      >Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {section === "academic" && (
            <div className="admin-card">
              <AdminAcademicTools />
            </div>
          )}

          {section === "materials" && (
            <div className="admin-card">
              <h2>Old Study Materials</h2>

              <form onSubmit={saveMaterial} className="admin-form">
                {field("Material Title",
                  <input
                    style={input}
                    value={materialTitle}
                    onChange={e => setMaterialTitle(e.target.value)}
                    required
                  />
                )}

                {field("Class",
                  <select
                    style={input}
                    value={materialClass}
                    onChange={e => setMaterialClass(e.target.value)}
                  >
                    <option>All Classes</option>
                    {[6, 7, 8, 9, 10, 11, 12].map(n =>
                      <option key={n}>Class {n}</option>
                    )}
                  </select>
                )}

                {field("Drive Link",
                  <input
                    style={input}
                    value={materialLink}
                    onChange={e => setMaterialLink(e.target.value)}
                    required
                  />
                )}

                <button style={button} disabled={loading}>
                  ＋ Add Material as Draft
                </button>
              </form>

              {materials.map(item => (
                <div key={item.id} style={listCard}>
                  <strong>{item.title}</strong> — {item.className}

                  <p>{statusBadge(item.status)}</p>

                  {item.link && (
                    <a href={item.link} target="_blank" rel="noreferrer">Open</a>
                  )}

                  <button
                    style={{
                      ...button,
                      background: item.status === "published" ? "#a52e39" : "#16834a",
                      color: "#fff"
                    }}
                    onClick={() => changePublishStatus(
                      "materials", item.id, item.status, "Material"
                    )}
                  >
                    {item.status === "published" ? "Unpublish" : "Publish"}
                  </button>

                  <button
                    style={dangerButton}
                    onClick={() => removeRecord("materials", item.id, "Material")}
                  >Delete</button>
                </div>
              ))}
            </div>
          )}

          {section === "tests" && (
            <div className="admin-card">
              <h2>Online Test Management</h2>
              <OnlineTests />
            </div>
          )}

          {section === "aiTest" && (
            <div className="admin-card">
              <h2>AI PDF Test Generator</h2>
              <AIPDFTestGenerator />
            </div>
          )}

          {section === "aiReels" && (
            <div className="admin-card">
              <AdminLearningReels />
            </div>
          )}

          {section === "aiTeacher" && (
            <div className="admin-card">
              <AdminRahmatSirAI />
            </div>
          )}

          {section === "results" && (
            <div className="admin-card">
              <h2>Test Results</h2>

              <button
                style={button}
                onClick={loadAttempts}
                disabled={resultsLoading}
              >
                {resultsLoading ? "Loading..." : "↻ Refresh Results"}
              </button>

              {attempts.map(a => (
                <div key={a.id} style={listCard}>
                  <strong>{a.testTitle || "Online Test"}</strong>
                  <p>Student UID: {a.studentUid}</p>

                  <p>
                    Submitted: {a.submittedAt?.toDate
                      ? a.submittedAt.toDate().toLocaleString()
                      : "Recently"}
                  </p>

                  {a.resultPublished ? (
                    <p>Published: {a.score}/{a.totalMarks} ({a.percentage}%)</p>
                  ) : (
                    <button
                      style={button}
                      disabled={gradingId === a.id}
                      onClick={() => checkAndPublishResult(a)}
                    >
                      {gradingId === a.id
                        ? "Checking..."
                        : "Check & Publish Result"}
                    </button>
                  )}
                </div>
              ))}

              {!attempts.length && !resultsLoading &&
                <p>No test submissions found.</p>}
            </div>
          )}

          {section === "doubts" && (
            <div className="admin-card">
              <h2>Student Doubt Chat</h2>

              {doubtChats.map(chat => (
                <div key={chat.studentUid} style={listCard}>
                  <h3>Student UID: {chat.studentUid}</h3>

                  <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                    {chat.messages.map(item => (
                      <div
                        key={item.id}
                        style={{
                          padding: "11px",
                          margin: "8px 0",
                          borderRadius: "9px",
                          background: item.senderRole === "teacher"
                            ? "#e0edff"
                            : "#e5f7e9"
                        }}
                      >
                        <strong>
                          {item.senderRole === "teacher" ? "Rahmat Sir" : "Student"}
                        </strong>

                        <p style={{ whiteSpace: "pre-wrap" }}>{item.text}</p>

                        <small>
                          {item.createdAt?.toDate
                            ? item.createdAt.toDate().toLocaleString()
                            : "Sending..."}
                        </small>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      sendDoubtReply(chat.studentUid);
                    }}
                    style={{
                      display: "flex",
                      gap: "8px",
                      marginTop: "12px",
                      flexWrap: "wrap"
                    }}
                  >
                    <input
                      style={{ ...input, flex: "1", minWidth: "150px" }}
                      placeholder="Reply likhein..."
                      value={doubtReplies[chat.studentUid] || ""}
                      onChange={e => setDoubtReplies(prev => ({
                        ...prev,
                        [chat.studentUid]: e.target.value
                      }))}
                    />

                    <button style={button} disabled={replyLoading}>
                      Send
                    </button>
                  </form>
                </div>
              ))}

              {!doubtChats.length && <p>Abhi koi doubt nahi aaya hai.</p>}
            </div>
          )}

          <footer style={{
            color: "#8fa3bf",
            textAlign: "center",
            padding: "30px 10px 10px",
            fontSize: "12px"
          }}>
            STAR RAHMAT CLASSES · ADMIN CONTROL CENTER
          </footer>
        </main>
      </div>
    </div>
  );
}

export default AdminDashboard;
