
import React, { useState, useEffect } from "react";
import "./App.css";

import Classes from "./pages/Classes";
import Login from "./pages/Login";
import AdminLogin from "./pages/AdminLogin";
import StudentDashboard from "./pages/StudentDashboard";
import MotivationalShayari from "./pages/MotivationalShayari";
import StudentLearningReels from "./pages/StudentLearningReels";

import { auth, db } from "./firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

import "./testAI";

const DEFAULT_LOGO = "/assets/star-rahmat-logo.png";
const DEFAULT_RAHMAT_PHOTO = "/assets/rahmat-sir.png";
const DEFAULT_BARKAT_PHOTO = "/assets/barkat-sir.png";

function App() {
  const [page, setPage] = useState("home");
  const [student, setStudent] = useState(null);
  const [checkingLogin, setCheckingLogin] = useState(true);
  const [loginTarget, setLoginTarget] = useState("dashboard");
  const [initialClass, setInitialClass] = useState(null);

  const [homeNotice, setHomeNotice] = useState(
    "Welcome to STAR RAHMAT CLASSES — Quality Education for Classes 6–12."
  );

  const [noticeEnabled, setNoticeEnabled] = useState(true);
  const [homeAssets, setHomeAssets] = useState({});

  // Student login check
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setStudent(null);
        setCheckingLogin(false);
        return;
      }

      try {
        const studentRef = doc(db, "students", user.uid);
        const studentSnap = await getDoc(studentRef);

        if (studentSnap.exists()) {
          const profile = studentSnap.data();

          if (profile.name && profile.phone && profile.className) {
            setStudent(profile);
          } else {
            setStudent(null);
          }
        } else {
          setStudent(null);
        }
      } catch (error) {
        console.error("Student profile error:", error);
        setStudent(null);
      } finally {
        setCheckingLogin(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Website settings aur images ka live Firebase listener
  useEffect(() => {
    const settingsRef = doc(db, "websiteSettings", "home");

    const unsubscribe = onSnapshot(
      settingsRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();

          setHomeNotice(
            data.notice ||
              "Welcome to STAR RAHMAT CLASSES."
          );

          setNoticeEnabled(data.noticeEnabled !== false);

          setHomeAssets({
            ...(data.assets || {}),
            logoUrl: data.logoUrl || data.assets?.logoUrl || "",
          });
        } else {
          setHomeAssets({});
        }
      },
      (error) => {
        console.error("Website settings error:", error);
      }
    );

    return () => unsubscribe();
  }, []);

  // Firebase images, otherwise default images
  const LOGO = homeAssets.logoUrl || DEFAULT_LOGO;

  const RAHMAT_PHOTO =
    homeAssets.rahmatPhotoUrl || DEFAULT_RAHMAT_PHOTO;

  const BARKAT_PHOTO =
    homeAssets.barkatPhotoUrl || DEFAULT_BARKAT_PHOTO;

  // Class image keys
  const getClassImage = (classNumber) => {
    const image = homeAssets[`class${classNumber}Icon`];

    if (image) {
      return (
        <img
          src={image}
          alt={`Class ${classNumber}`}
          className="home-folder-image"
        />
      );
    }

    return null;
  };

  // Study Zone icons
  const renderStudyIcon = (assetKey, fallback) => {
    const imageUrl = homeAssets[assetKey];

    if (imageUrl) {
      return (
        <img
          src={imageUrl}
          alt=""
          className="home-study-image"
        />
      );
    }

    return fallback;
  };

  const goHome = () => {
    setPage("home");
    setInitialClass(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openClasses = (classNumber = null) => {
    setInitialClass(classNumber);
    setPage("classes");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openStudentDashboard = () => {
    if (student && auth.currentUser) {
      setPage("dashboard");
    } else {
      setLoginTarget("dashboard");
      setPage("login");
    }
  };

  const openLearningReels = () => {
    if (student && auth.currentUser) {
      setPage("reels");
    } else {
      setLoginTarget("reels");
      setPage("login");
    }
  };

  const handleLoginSuccess = (profile) => {
    setStudent(profile);
    setPage(loginTarget === "reels" ? "reels" : "dashboard");
  };

  const handleLogout = () => {
    setStudent(null);
    setPage("home");
    setInitialClass(null);
  };

  const scrollToSection = (id) => {
    if (page !== "home") {
      setPage("home");

      setTimeout(() => {
        if (id === "home") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          document.getElementById(id)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }, 200);
    } else if (id === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  if (checkingLogin) {
    return (
      <div className="loading-screen">
        <div className="loading-star">★</div>
        <h2>STAR RAHMAT CLASSES</h2>
        <p>Preparing Your Learning Experience...</p>
      </div>
    );
  }

  if (page === "dashboard") {
    if (!student || !auth.currentUser) {
      return (
        <Login
          onBack={goHome}
          onLoginSuccess={handleLoginSuccess}
        />
      );
    }

    return (
      <StudentDashboard
        student={student}
        onLogout={handleLogout}
        onHome={goHome}
      />
    );
  }

  if (page === "login") {
    return (
      <Login
        onBack={goHome}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (page === "admin") {
    return <AdminLogin onBack={goHome} />;
  }

  if (page === "classes") {
    return (
      <Classes
        onBack={goHome}
        initialClass={initialClass}
      />
    );
  }

  if (page === "reels") {
    if (!student || !auth.currentUser) {
      return (
        <Login
          onBack={goHome}
          onLoginSuccess={handleLoginSuccess}
        />
      );
    }

    return (
      <StudentLearningReels
        student={student}
        onHome={goHome}
        onDashboard={openStudentDashboard}
      />
    );
  }

  return (
    <div className="website" id="home">

      {/* HEADER */}
      <header className="main-header">
        <div className="header-top">
          <a
            href="#home"
            className="brand-area"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("home");
            }}
          >
            <img
              src={LOGO}
              alt="STAR RAHMAT CLASSES Logo"
              className="header-logo"
            />

            <div className="brand-writing">
              <h1>STAR RAHMAT CLASSES</h1>
              <p>Quality Education for Classes 6–12th</p>
            </div>
          </a>

          <div className="social-area">
            <span>Follow Us</span>
            <a href="#" onClick={(e) => e.preventDefault()} aria-label="YouTube">▶</a>
            <a href="#" onClick={(e) => e.preventDefault()} aria-label="Instagram">◎</a>
            <a href="#" onClick={(e) => e.preventDefault()} aria-label="Facebook">f</a>
            <a href="#" onClick={(e) => e.preventDefault()} aria-label="WhatsApp">◉</a>
          </div>
        </div>

        <nav className="desktop-nav">
          <button className="nav-home" onClick={() => scrollToSection("home")}>Home</button>
          <button onClick={() => scrollToSection("main-content")}>Explore Classes</button>
          <button onClick={() => scrollToSection("teachers")}>Our Teachers</button>
          <button onClick={() => scrollToSection("ai-reels")}>AI Sir & Reels</button>
          <button onClick={() => scrollToSection("study-zone")}>Study Zone</button>
          <button onClick={() => scrollToSection("contact")}>Contact</button>
          <button className="login-nav" onClick={openStudentDashboard}>
            {student ? "My Dashboard" : "Student Login"}
          </button>
          <button onClick={() => setPage("admin")}>Admin Login</button>
        </nav>
      </header>

      <main>

        {/* HERO */}
        <section className="hero-banner" id="hero">
          <div className="hero-glow hero-glow-one"></div>
          <div className="hero-glow hero-glow-two"></div>

          <div className="hero-logo-side">
            <img
              src={LOGO}
              alt="STAR RAHMAT CLASSES"
              className="hero-main-logo"
            />
          </div>

          <div className="hero-center">
            <div className="hero-cap">★</div>

            <h1 className="hero-title">
              STAR RAHMAT
              <span>CLASSES</span>
            </h1>

            <div className="hero-quality">
              Quality Education for Classes 6–12th
            </div>

            <p className="hero-slogan">
              Dream Big, Learn More, Achieve More.
            </p>

            <button
              className="gold-action"
              onClick={() => scrollToSection("main-content")}
            >
              Explore Your Classes →
            </button>
          </div>

          <div className="hero-teacher-side">
            <img
              src={RAHMAT_PHOTO}
              alt="Rahmat Sir - All Subjects Expert"
              className="hero-teacher-photo"
              loading="eager"
            />

            <div className="hero-dream">Believe in Yourself</div>

            <div className="hero-teacher-label">
              <strong>RAHMAT SIR</strong>
              <span>All Subjects Expert</span>
            </div>
          </div>

          <div className="hero-bottom-quote">
            <div className="quote-lamp">🪔</div>

            <div className="quote-content">
              <MotivationalShayari />
            </div>

            <div className="quote-belief">
              Believe • Learn • Succeed
              <span>★</span>
            </div>
          </div>
        </section>

        {/* ANNOUNCEMENT */}
        {noticeEnabled && homeNotice.trim() && (
          <section className="announcement-bar">
            <div className="announcement-title">
              <span className="announcement-speaker">📢</span>
              <strong>Latest Updates</strong>
            </div>

            <div className="announcement-message">
              <span className="new-label">LIVE</span>
              <span>{homeNotice}</span>
            </div>

            <button
              className="announcement-button"
              onClick={() => scrollToSection("main-content")}
            >
              Explore
            </button>
          </section>
        )}

        {/* CLASSES AND TEACHERS */}
        <section className="main-two-column" id="main-content">

          <div className="classes-panel">
            <div className="pencils-decoration">✏️</div>
            <div className="books-decoration">📚</div>

            <div className="panel-heading">
              <div className="panel-icon">🎓</div>
              <div>
                <h2>Explore Your Classes</h2>
                <p>Choose Your Class & Start Learning</p>
              </div>
            </div>

            <div className="class-button-grid">
              {[6, 7, 8, 9, 10, 11, 12].map((classNumber) => (
                <button
                  className="class-button"
                  key={classNumber}
                  onClick={() => openClasses(classNumber)}
                >
                  {getClassImage(classNumber) || (
                    <span className="home-class-fallback">📚</span>
                  )}
                  <span>Class {classNumber}</span>
                </button>
              ))}

              <button
                className="dashboard-gold-button"
                onClick={openStudentDashboard}
              >
                <span>🎓</span>
                {student ? "Student Dashboard" : "Student Login"}
              </button>
            </div>
          </div>

          <div className="teachers-panel" id="teachers">
            <div className="panel-heading teacher-heading">
              <div className="panel-icon">👨‍🏫</div>
              <div>
                <h2>Meet Our Teachers</h2>
                <p>Your Guides, Your Mentors</p>
              </div>
            </div>

            <div className="teacher-cards">

              <div className="teacher-profile">
                <img
                  src={RAHMAT_PHOTO}
                  alt="Rahmat Sir"
                  className="teacher-profile-photo"
                  loading="lazy"
                />

                <div className="teacher-profile-name">RAHMAT SIR</div>
                <p>All Subjects Expert</p>
                <div className="teacher-stars">★★★★★</div>
              </div>

              <div className="teacher-profile">
                <img
                  src={BARKAT_PHOTO}
                  alt="Barkat Sir"
                  className="teacher-profile-photo"
                  loading="lazy"
                />

                <div className="teacher-profile-name">BARKAT SIR</div>
                <p>Science Expert</p>
                <div className="teacher-stars">★★★★★</div>
              </div>

            </div>
          </div>
        </section>

        {/* AI SIR AND REELS */}
        <section className="flagship-grid" id="ai-reels">

          <div className="flagship-card">
            <div className="flagship-art">
              {homeAssets.aiLogoUrl ? (
                <img
                  src={homeAssets.aiLogoUrl}
                  alt="AI Sir"
                  className="home-flagship-image"
                />
              ) : (
                "🤖"
              )}
            </div>

            <div className="flagship-content">
              <h2>Aapka AI Sir</h2>
              <h3>Your Personal AI Teacher</h3>
              <p>
                Apne doubts poochhiye, difficult topics samajhiye
                aur AI ke saath smart learning kijiye.
              </p>

              <button className="gold-action" onClick={openStudentDashboard}>
                Ask AI Sir →
              </button>
            </div>
          </div>

          <div className="flagship-card reels-card">
            <div className="flagship-art reels-art">
              {homeAssets.learningReelsIcon ? (
                <img
                  src={homeAssets.learningReelsIcon}
                  alt="Learning Reels"
                  className="home-flagship-image"
                />
              ) : (
                "🎬"
              )}
            </div>

            <div className="flagship-content">
              <h2>Learning Reels</h2>
              <h3>Learn Through Short Questions</h3>
              <p>
                MCQ questions, four options, instant answers
                aur explanations ke saath seekhiye.
              </p>

              <button className="gold-action" onClick={openLearningReels}>
                Open Learning Reels →
              </button>
            </div>
          </div>
        </section>

        {/* STUDY ZONE */}
        <section className="study-zone-section" id="study-zone">
          <div className="study-zone-title">
            <span>★</span>
            <h2>Study Zone</h2>
            <span>★</span>
          </div>

          <div className="study-zone-grid">

            <button className="study-tile" onClick={openStudentDashboard}>
              <span className="study-tile-icon">
                {renderStudyIcon("studyMaterialsIcon", "📖")}
              </span>
              <strong>Study Materials</strong>
              <small>Notes & PDFs</small>
            </button>

            <button className="study-tile" onClick={openStudentDashboard}>
              <span className="study-tile-icon">
                {renderStudyIcon("videoLearningIcon", "🎥")}
              </span>
              <strong>Video Learning</strong>
              <small>Learn & Understand</small>
            </button>

            <button className="study-tile" onClick={openStudentDashboard}>
              <span className="study-tile-icon">
                {renderStudyIcon("onlineTestsIcon", "📝")}
              </span>
              <strong>Online Tests</strong>
              <small>Test Your Knowledge</small>
            </button>

            <button className="study-tile" onClick={() => openClasses()}>
              <span className="study-tile-icon">
                {renderStudyIcon("mathPantiIcon", "➗")}
              </span>
              <strong>Math Panti</strong>
              <small>Maths Practice</small>
            </button>

            <button className="study-tile" onClick={() => openClasses()}>
              <span className="study-tile-icon">
                {renderStudyIcon("gkQuestionsIcon", "🌍")}
              </span>
              <strong>GK Questions</strong>
              <small>General Knowledge</small>
            </button>

            <button className="study-tile" onClick={() => openClasses()}>
              <span className="study-tile-icon">
                {renderStudyIcon("sciencePantiIcon", "🔬")}
              </span>
              <strong>Science Panti</strong>
              <small>Explore Science</small>
            </button>

          </div>
        </section>

        {/* CONTACT */}
        <section className="contact-section" id="contact">
          <h2>Start Your Learning Journey</h2>
          <p>STAR RAHMAT CLASSES — Learn Today, Lead Tomorrow.</p>

          <button className="gold-action" onClick={openStudentDashboard}>
            {student ? "Open Student Dashboard" : "Student Login"}
          </button>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="main-footer">
        <div className="footer-main">

          <div className="footer-brand">
            <img src={LOGO} alt="STAR RAHMAT CLASSES Logo" />

            <div>
              <h2>STAR RAHMAT CLASSES</h2>
              <p>Quality Education for Classes 6–12th</p>
              <p>Learn Today, Lead Tomorrow.</p>
            </div>
          </div>

          <div className="footer-column">
            <h3>Quick Links</h3>
            <button onClick={() => scrollToSection("home")}>Home</button>
            <button onClick={() => scrollToSection("main-content")}>Explore Classes</button>
            <button onClick={() => scrollToSection("ai-reels")}>AI Sir & Reels</button>
            <button onClick={() => scrollToSection("study-zone")}>Study Zone</button>
          </div>

          <div className="footer-column">
            <h3>For Students</h3>
            <button onClick={openStudentDashboard}>Student Dashboard</button>
            <button onClick={openLearningReels}>Learning Reels</button>
            <button onClick={() => openClasses()}>All Classes</button>
            <button onClick={openStudentDashboard}>Study Materials</button>
          </div>

          <div className="footer-column">
            <h3>Our Website</h3>
            <button onClick={() => scrollToSection("contact")}>Contact Us</button>
            <button onClick={() => scrollToSection("teachers")}>Our Teachers</button>
            <button onClick={() => setPage("admin")}>Admin Login</button>
          </div>

          <div className="footer-social">
            <h3>Follow Us</h3>

            <div className="footer-social-icons">
              <a href="#" onClick={(e) => e.preventDefault()} aria-label="YouTube">▶</a>
              <a href="#" onClick={(e) => e.preventDefault()} aria-label="Instagram">◎</a>
              <a href="#" onClick={(e) => e.preventDefault()} aria-label="Facebook">f</a>
              <a href="#" onClick={(e) => e.preventDefault()} aria-label="WhatsApp">◉</a>
            </div>

            <div className="footer-motto">
              Dream Big
              <span>★</span>
              Achieve More
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} STAR RAHMAT CLASSES. All Rights Reserved.
          </span>
          <span>Designed with dedication for better learning.</span>
        </div>
      </footer>

      {/* MOBILE NAV */}
      <nav className="mobile-bottom-nav">
        <button onClick={() => scrollToSection("home")}>
          <span>⌂</span>
          Home
        </button>

        <button onClick={() => scrollToSection("main-content")}>
          <span>📚</span>
          Classes
        </button>

        <button onClick={openStudentDashboard}>
          <span>🎓</span>
          Dashboard
        </button>

        <button onClick={openLearningReels}>
          <span>🎬</span>
          Reels
        </button>

        <button onClick={() => setPage("admin")}>
          <span>⚙️</span>
          Admin
        </button>
      </nav>
    </div>
  );
}

export default App;
