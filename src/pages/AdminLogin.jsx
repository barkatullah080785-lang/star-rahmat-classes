
import { useState } from "react";
import {
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import AdminDashboard from "./AdminDashboard";

function AdminLogin({ onBack }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      const result = await signInWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      );

      const adminRef = doc(db, "admins", result.user.uid);
      const adminSnap = await getDoc(adminRef);

      if (
        adminSnap.exists() &&
        adminSnap.data().role === "admin"
      ) {
        setIsVerified(true);
      } else {
        await signOut(auth);
        setError("Aapko Admin access nahi diya gaya hai.");
      }

    } catch (err) {
      console.error("Admin login error:", err);

      if (err.code === "auth/invalid-credential") {
        setError("Email ya password galat hai.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Bahut attempts ho gaye. Thodi der baad try karein.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Internet connection check karein.");
      } else {
        setError(err.message || "Login mein problem aa gayi.");
      }

    } finally {
      setLoading(false);
    }
  };

  if (isVerified) {
    return <AdminDashboard onHome={onBack} />;
  }

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: "linear-gradient(135deg, #06152e, #102c52)",
      padding: "20px",
      boxSizing: "border-box"
    }}>
      <form
        onSubmit={handleLogin}
        style={{
          background: "#102443",
          color: "white",
          padding: "35px",
          borderRadius: "18px",
          width: "100%",
          maxWidth: "420px",
          border: "1px solid #e8bd64",
          boxShadow: "0 15px 45px #0005",
          boxSizing: "border-box"
        }}
      >
        <div style={{
          textAlign: "center",
          fontSize: "42px",
          color: "#e8bd64"
        }}>★</div>

        <h1 style={{
          textAlign: "center",
          color: "#e8bd64",
          fontSize: "23px"
        }}>
          STAR RAHMAT CLASSES
        </h1>

        <h2 style={{
          textAlign: "center",
          margin: "22px 0"
        }}>
          Admin Login
        </h2>

        <label style={{ display: "block", marginBottom: "7px" }}>
          Admin Email
        </label>

        <input
          type="email"
          name="email"
          autoComplete="username"
          placeholder="example@gmail.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={inputStyle}
        />

        <label style={{ display: "block", margin: "12px 0 7px" }}>
          Password
        </label>

        <input
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={inputStyle}
        />

        {error && (
          <p style={{
            color: "#ff9b9b",
            marginTop: "14px",
            lineHeight: 1.5
          }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            ...loginButton,
            opacity: loading ? 0.7 : 1
          }}
        >
          {loading ? "Verifying Admin..." : "★ Admin Login"}
        </button>

        <button
          type="button"
          onClick={onBack}
          style={{
            ...loginButton,
            background: "transparent",
            color: "#e8bd64",
            border: "1px solid #e8bd64",
            marginTop: "12px"
          }}
        >
          ← Back to Website
        </button>
      </form>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "14px",
  borderRadius: "9px",
  border: "1px solid #cbd5e1",
  boxSizing: "border-box",
  fontSize: "15px",
  background: "white",
  color: "#111827",
  outline: "none"
};

const loginButton = {
  width: "100%",
  padding: "14px",
  marginTop: "20px",
  borderRadius: "9px",
  border: "none",
  background: "linear-gradient(135deg, #f5df91, #c49a32)",
  color: "#071b3a",
  fontWeight: "bold",
  fontSize: "15px",
  cursor: "pointer"
};

export default AdminLogin;
