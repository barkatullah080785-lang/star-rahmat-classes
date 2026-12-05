
import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  onSnapshot
} from "firebase/firestore";
import { db } from "../firebase";

function Classes({ onBack, initialClass }) {
  const [selectedClass, setSelectedClass] = useState(
    initialClass ? Number(initialClass) : null
  );
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedSubSubject, setSelectedSubSubject] = useState(null);
  const [selectedChapter, setSelectedChapter] = useState(null);

  const [chapters, setChapters] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Firebase website images
  const [websiteAssets, setWebsiteAssets] = useState({});

  const classList = [6, 7, 8, 9, 10, 11, 12];

  const subjectsForClass = {
    6: ["Science", "Hindi", "English", "Social Science", "Urdu", "Math"],
    7: ["Science", "Hindi", "English", "Social Science", "Urdu", "Math"],
    8: ["Science", "Hindi", "English", "Social Science", "Urdu", "Math"],
    9: ["Science", "Social Science", "Math", "Hindi", "Urdu", "English", "Maithili"],
    10: ["Science", "Social Science", "Math", "Hindi", "Urdu", "English", "Maithili"],
    11: ["Arts", "Science", "Commerce"],
    12: ["Arts", "Science", "Commerce"]
  };

  const subSubjects = {
    Science: ["Physics", "Chemistry", "Biology"],
    "Social Science": ["Politics", "History", "Economics", "Geography"]
  };

  const icons = {
    Science: "🔬",
    "Social Science": "🌍",
    Math: "📐",
    Hindi: "📖",
    Urdu: "📝",
    English: "🔤",
    Maithili: "📚",
    Physics: "⚡",
    Chemistry: "🧪",
    Biology: "🧬",
    Politics: "🏛️",
    History: "📜",
    Economics: "📊",
    Geography: "🌏",
    Arts: "🎨",
    Commerce: "💼"
  };

  // Admin image manager ke saath matching keys
  const subjectImageKeys = {
    Math: "mathIcon",
    Hindi: "hindiIcon",
    Urdu: "urduIcon",
    English: "englishIcon",
    Maithili: "maithiliIcon",
    Physics: "physicsIcon",
    Chemistry: "chemistryIcon",
    Biology: "biologyIcon",
    Politics: "politicsIcon",
    History: "historyIcon",
    Economics: "economicsIcon",
    Geography: "geographyIcon"
  };

  // Firebase se images automatically load
  useEffect(() => {
    const settingsRef = doc(db, "websiteSettings", "home");

    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setWebsiteAssets(data.assets || {});
        } else {
          setWebsiteAssets({});
        }
      },
      (err) => {
        console.error("Website images load error:", err);
      }
    );

    return () => unsubscribe();
  }, []);

  const getClassIcon = (num) => {
    const image = websiteAssets[`class${num}Icon`];

    if (image) {
      return (
        <img
          src={image}
          alt={`Class ${num}`}
          className="firebase-folder-icon"
        />
      );
    }

    return "📚";
  };

  const getSubjectIcon = (subject) => {
    const key = subjectImageKeys[subject];
    const image = key ? websiteAssets[key] : "";

    if (image) {
      return (
        <img
          src={image}
          alt={subject}
          className="firebase-folder-icon"
        />
      );
    }

    return icons[subject] || "📘";
  };

  const normalize = (value) =>
    String(value || "")
      .toLowerCase()
      .replace(/^class\s*/i, "")
      .trim();

  const isSeniorClass = selectedClass >= 11;

  const currentSubjects = selectedClass
    ? subjectsForClass[selectedClass] || []
    : [];

  const currentSubSubjects = selectedSubject
    ? subSubjects[selectedSubject] || []
    : [];

  const activeSubject = selectedSubSubject || selectedSubject;

  useEffect(() => {
    if (initialClass !== null && initialClass !== undefined) {
      setSelectedClass(Number(initialClass));
      setSelectedSubject(null);
      setSelectedSubSubject(null);
      setSelectedChapter(null);
    }
  }, [initialClass]);

  useEffect(() => {
    if (!selectedClass || !activeSubject) {
      setChapters([]);
      setResources([]);
      return;
    }

    let active = true;

    const loadContent = async () => {
      setLoading(true);
      setError("");
      setChapters([]);
      setResources([]);

      try {
        const [chapterSnapshot, resourceSnapshot] = await Promise.all([
          getDocs(collection(db, "academicChapters")),
          getDocs(collection(db, "learningResources"))
        ]);

        if (!active) return;

        const chapterData = chapterSnapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }))
          .filter((item) =>
            normalize(item.className) === normalize(selectedClass) &&
            normalize(item.subjectName) === normalize(activeSubject)
          );

        const resourceData = resourceSnapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }))
          .filter((item) =>
            normalize(item.className) === normalize(selectedClass) &&
            normalize(item.subjectName) === normalize(activeSubject)
          );

        if (active) {
          setChapters(chapterData);
          setResources(resourceData);
        }
      } catch (err) {
        console.error("Learning content error:", err);
        if (active) {
          setError(
            "Content load nahi ho paya. Internet aur Firebase settings check karein."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadContent();

    return () => {
      active = false;
    };
  }, [selectedClass, activeSubject]);

  const openClass = (num) => {
    setSelectedClass(num);
    setSelectedSubject(null);
    setSelectedSubSubject(null);
    setSelectedChapter(null);
  };

  const openSubject = (subject) => {
    setSelectedSubject(subject);
    setSelectedSubSubject(null);
    setSelectedChapter(null);
  };

  const openSubSubject = (item) => {
    setSelectedSubSubject(item);
    setSelectedChapter(null);
  };

  const goHome = () => {
    setSelectedClass(null);
    setSelectedSubject(null);
    setSelectedSubSubject(null);
    setSelectedChapter(null);

    if (onBack) onBack();
  };

  const goBack = () => {
    if (selectedChapter) {
      setSelectedChapter(null);
    } else if (selectedSubSubject) {
      setSelectedSubSubject(null);
    } else if (selectedSubject) {
      setSelectedSubject(null);
    } else if (selectedClass) {
      setSelectedClass(null);
    } else if (onBack) {
      onBack();
    }
  };

  const getChapterName = (chapter) =>
    chapter.name || chapter.title || chapter.chapterName || "Untitled Chapter";

  const getResourceName = (resource) =>
    resource.title || resource.name || "Study Material";

  const getResourceIcon = (resource) => {
    const type = String(resource.type || "").toLowerCase();

    if (type.includes("pdf")) return "📄";
    if (type.includes("video") || type.includes("lecture")) return "🎥";

    return "📚";
  };

  const getChapterResources = () => {
    if (!selectedChapter) return [];

    const chapterName = getChapterName(selectedChapter);

    return resources.filter(
      (resource) =>
        normalize(resource.chapterName) === normalize(chapterName)
    );
  };

  const pageTitle = selectedChapter
    ? getChapterName(selectedChapter)
    : selectedSubSubject
      ? selectedSubSubject
      : selectedSubject
        ? selectedSubject
        : selectedClass
          ? `Class ${selectedClass}`
          : "Explore Your Classes";

  const pageSubtitle = selectedChapter
    ? `Class ${selectedClass} • ${activeSubject}`
    : selectedSubSubject
      ? "Choose a chapter and start learning"
      : selectedSubject
        ? currentSubSubjects.length
          ? "Choose your learning section"
          : "Explore chapters and study materials"
        : selectedClass
          ? "Choose your subject or stream"
          : "Your journey to success starts here";

  const renderChapterList = () => (
    <>
      {loading && (
        <div className="info-card">
          <div className="big-icon">⏳</div>
          <h3>Loading Chapters...</h3>
          <p>Study material load ho raha hai.</p>
        </div>
      )}

      {error && (
        <div className="info-card">
          <div className="big-icon">⚠️</div>
          <h3>Something went wrong</h3>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && chapters.length === 0 && (
        <div className="info-card">
          <div className="big-icon">📚</div>
          <h2>Chapters Coming Soon</h2>
          <p>
            Is subject ke chapters abhi Admin Panel se add nahi kiye gaye hain.
          </p>
          <small>
            Admin Panel mein isi Class aur Subject ke naam se chapters add karein.
          </small>
        </div>
      )}

      {!loading && !error && chapters.length > 0 && (
        <div className="chapter-list">
          {chapters.map((chapter, index) => (
            <button
              type="button"
              key={chapter.id}
              className="chapter-card"
              onClick={() => setSelectedChapter(chapter)}
            >
              <span className="chapter-number">{index + 1}</span>
              <span className="chapter-name">{getChapterName(chapter)}</span>
              <span className="chapter-arrow">→</span>
            </button>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="classes-page">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .classes-page {
          min-height: 100vh;
          background:
            radial-gradient(ellipse at 50% 0%, rgba(35,83,119,.55), transparent 55%),
            linear-gradient(145deg, #071326, #102b48 55%, #071326);
          color: #fff8e9;
          padding: 28px 18px 40px;
          font-family: Arial, sans-serif;
        }

        .classes-container {
          max-width: 1150px;
          margin: auto;
        }

        .classes-header {
          text-align: center;
          padding: 10px 0 28px;
        }

        .brand-symbol {
          color: #f2d18a;
          font-size: 35px;
        }

        .brand-name {
          color: #f2d18a;
          font-size: 17px;
          font-weight: 800;
          letter-spacing: 3px;
          margin: 5px 0;
        }

        .brand-tagline {
          color: #b6c3d0;
          font-size: 10px;
          letter-spacing: 3px;
        }

        .top-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 28px;
        }

        .nav-btn {
          border: 1px solid rgba(242,209,138,.55);
          border-radius: 30px;
          padding: 11px 19px;
          background: rgba(255,255,255,.06);
          color: #f2d18a;
          font-weight: 700;
          cursor: pointer;
        }

        .nav-btn:hover {
          background: rgba(242,209,138,.15);
        }

        .heading {
          text-align: center;
          margin-bottom: 36px;
        }

        .eyebrow {
          color: #d9b568;
          letter-spacing: 2px;
          font-size: 11px;
          font-weight: bold;
        }

        .page-title {
          color: #f6e3ae;
          font-size: clamp(29px, 5vw, 45px);
          margin: 13px 0 10px;
        }

        .page-subtitle {
          color: #c2cfdb;
          font-size: 14px;
        }

        .class-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 19px;
        }

        .class-card {
          position: relative;
          overflow: hidden;
          min-height: 185px;
          padding: 24px 15px;
          border-radius: 20px;
          border: 1px solid rgba(217,181,104,.48);
          background: linear-gradient(145deg, rgba(30,68,103,.96), rgba(8,25,46,.98));
          color: #f6e3ae;
          cursor: pointer;
          text-align: center;
          box-shadow: 0 9px 28px rgba(0,0,0,.22);
          transition: transform .25s, border-color .25s, box-shadow .25s;
        }

        .class-card::before {
          content: "";
          position: absolute;
          width: 130px;
          height: 130px;
          border-radius: 50%;
          background: rgba(217,181,104,.08);
          top: -70px;
          right: -45px;
        }

        .class-card:hover {
          transform: translateY(-6px);
          border-color: #f6e3ae;
          box-shadow: 0 14px 32px rgba(217,181,104,.16);
        }

        .class-icon {
          font-size: 37px;
          margin-bottom: 10px;
          min-height: 65px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .firebase-folder-icon {
          width: 55px;
          height: 55px;
          object-fit: contain;
          display: inline-block;
          border-radius: 10px;
        }

        .class-icon .firebase-folder-icon {
          width: 65px;
          height: 65px;
        }

        .class-card h2 {
          font-size: 21px;
          margin: 5px 0 8px;
        }

        .class-card p {
          color: #c7d0d9;
          font-size: 12px;
          margin: 0;
        }

        .card-link {
          display: inline-block;
          margin-top: 15px;
          color: #e4c47f;
          font-weight: bold;
          font-size: 12px;
        }

        .info-card {
          max-width: 720px;
          margin: 15px auto;
          padding: 30px 20px;
          text-align: center;
          border-radius: 19px;
          border: 1px solid rgba(217,181,104,.5);
          background: linear-gradient(145deg, #183454, #0b1a30);
          line-height: 1.7;
          color: #f6e3ae;
        }

        .info-card p, .info-card small {
          color: #c2cfdb;
        }

        .big-icon {
          font-size: 40px;
        }

        .content-area {
          max-width: 800px;
          margin: 30px auto;
        }

        .section-heading {
          color: #f6e3ae;
          font-size: 20px;
          margin: 28px 0 17px;
          text-align: left;
        }

        .chapter-list, .resource-list {
          display: flex;
          flex-direction: column;
          gap: 13px;
        }

        .chapter-card, .resource-card {
          display: flex;
          align-items: center;
          gap: 14px;
          width: 100%;
          padding: 17px;
          border-radius: 15px;
          border: 1px solid rgba(217,181,104,.4);
          background: linear-gradient(145deg, #183454, #0b1a30);
          color: #f6e3ae;
          text-align: left;
        }

        .chapter-card {
          cursor: pointer;
          transition: transform .2s, border-color .2s;
        }

        .chapter-card:hover {
          transform: translateY(-3px);
          border-color: #f6e3ae;
        }

        .chapter-number {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: 1px solid #d9b568;
          background: rgba(217,181,104,.13);
          font-weight: bold;
        }

        .chapter-name {
          flex: 1;
          font-weight: bold;
          font-size: 14px;
        }

        .chapter-arrow {
          color: #d9b568;
          font-size: 21px;
        }

        .resource-icon {
          font-size: 29px;
        }

        .resource-details {
          flex: 1;
          min-width: 0;
        }

        .resource-details h3 {
          color: #f6e3ae;
          font-size: 15px;
          margin: 0 0 6px;
          overflow-wrap: anywhere;
        }

        .resource-details p {
          color: #b9c5d1;
          font-size: 12px;
          margin: 0;
        }

        .open-link {
          color: #08172d;
          background: linear-gradient(135deg, #f6e3ae, #d9b568);
          padding: 10px 15px;
          border-radius: 22px;
          text-decoration: none;
          font-weight: bold;
          font-size: 12px;
          white-space: nowrap;
        }

        .unavailable {
          color: #d9b568;
          font-size: 11px;
        }

        .classes-footer {
          text-align: center;
          color: #9daebe;
          font-size: 11px;
          margin-top: 55px;
          line-height: 1.9;
        }

        .classes-footer strong {
          color: #d9b568;
          letter-spacing: 2px;
          font-size: 13px;
        }

        @media(max-width:750px) {
          .class-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 13px;
          }

          .class-card {
            min-height: 165px;
            padding: 20px 10px;
          }
        }

        @media(max-width:420px) {
          .classes-page {
            padding: 18px 13px 30px;
          }

          .class-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .class-card {
            min-height: 150px;
            border-radius: 16px;
          }

          .class-card h2 {
            font-size: 17px;
          }

          .brand-name {
            font-size: 14px;
            letter-spacing: 2px;
          }

          .nav-btn {
            padding: 10px 13px;
            font-size: 12px;
          }

          .resource-card {
            flex-wrap: wrap;
          }
        }
      `}</style>

      <div className="classes-container">
        <header className="classes-header">
          <div className="brand-symbol">✦</div>
          <div className="brand-name">STAR RAHMAT CLASSES</div>
          <div className="brand-tagline">
            LEARN TODAY • LEAD TOMORROW
          </div>
        </header>

        <div className="top-actions">
          <button type="button" className="nav-btn" onClick={goBack}>
            ← Back
          </button>

          <button type="button" className="nav-btn" onClick={goHome}>
            🏠 Home
          </button>
        </div>

        <section className="heading">
          <div className="eyebrow">✦ YOUR EDUCATION • YOUR FUTURE ✦</div>
          <h1 className="page-title">{pageTitle}</h1>
          <p className="page-subtitle">{pageSubtitle}</p>
        </section>

        {!selectedClass && (
          <div className="class-grid">
            {classList.map((num) => (
              <button
                type="button"
                key={num}
                className="class-card"
                onClick={() => openClass(num)}
              >
                <div className="class-icon">{getClassIcon(num)}</div>
                <h2>Class {num}</h2>
                <p>Explore subjects and study materials</p>
                <span className="card-link">OPEN CLASS →</span>
              </button>
            ))}
          </div>
        )}

        {selectedClass && !selectedSubject && (
          <div className="class-grid">
            {currentSubjects.map((subject) => (
              <button
                type="button"
                key={subject}
                className="class-card"
                onClick={() => openSubject(subject)}
              >
                <div className="class-icon">
                  {getSubjectIcon(subject)}
                </div>

                <h2>{subject}</h2>

                <p>
                  {subSubjects[subject]
                    ? "Choose your section"
                    : isSeniorClass
                      ? "Explore stream"
                      : "Explore subject"}
                </p>

                <span className="card-link">OPEN SUBJECT →</span>
              </button>
            ))}
          </div>
        )}

        {selectedSubject &&
          !selectedSubSubject &&
          currentSubSubjects.length > 0 && (
            <>
              <div className="class-grid">
                {currentSubSubjects.map((item) => (
                  <button
                    type="button"
                    key={item}
                    className="class-card"
                    onClick={() => openSubSubject(item)}
                  >
                    <div className="class-icon">
                      {getSubjectIcon(item)}
                    </div>

                    <h2>{item}</h2>
                    <p>Explore chapters and lessons</p>
                    <span className="card-link">OPEN SECTION →</span>
                  </button>
                ))}
              </div>

              <div className="content-area">
                <h2 className="section-heading">
                  {selectedSubject} - General Chapters
                </h2>

                {renderChapterList()}
              </div>
            </>
          )}

        {selectedSubject &&
          !selectedChapter &&
          (selectedSubSubject || currentSubSubjects.length === 0) && (
            <div className="content-area">
              {renderChapterList()}
            </div>
          )}

        {selectedChapter && (
          <div className="content-area">
            <div className="info-card">
              <div className="big-icon">📖</div>
              <h2>{getChapterName(selectedChapter)}</h2>
              <p>
                Class {selectedClass} • {activeSubject}
              </p>
            </div>

            <h2 className="section-heading">Study Materials</h2>

            {getChapterResources().length === 0 ? (
              <div className="info-card">
                <div className="big-icon">📂</div>
                <h3>Materials Coming Soon</h3>
                <p>
                  Is chapter ke PDF aur lectures abhi Admin Panel se add nahi kiye gaye hain.
                </p>
              </div>
            ) : (
              <div className="resource-list">
                {getChapterResources().map((resource) => {
                  const link = String(resource.link || "").trim();
                  const validLink = /^https?:\/\//i.test(link);

                  return (
                    <div key={resource.id} className="resource-card">
                      <div className="resource-icon">
                        {getResourceIcon(resource)}
                      </div>

                      <div className="resource-details">
                        <h3>{getResourceName(resource)}</h3>
                        <p>{resource.type || "Study Material"}</p>
                      </div>

                      {validLink ? (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="open-link"
                        >
                          Open ↗
                        </a>
                      ) : (
                        <span className="unavailable">
                          Link unavailable
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <footer className="classes-footer">
          <strong>✦ STAR RAHMAT CLASSES ✦</strong>
          <br />
          Learn Today, Lead Tomorrow
          <br />
          Education • Discipline • Success
        </footer>
      </div>
    </div>
  );
}

export default Classes;
