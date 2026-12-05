
import { useState, useRef } from "react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  signInWithPhoneNumber
} from "firebase/auth";

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

import { auth, db } from "../firebase";

function Login({ onBack, onLoginSuccess }) {
  const [mode, setMode] = useState("phone");
  const [isSignup, setIsSignup] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState("");
  const [className, setClassName] = useState("");

  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const recaptchaRef = useRef(null);

  const resetRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch (err) {
        console.log("reCAPTCHA cleanup:", err);
      }
      recaptchaRef.current = null;
    }
  };

  const getFirebaseError = (err) => {
    console.error("Firebase Error Code:", err.code);
    console.error("Firebase Error Message:", err.message);
    console.error("Full Firebase Error:", err);

    const errors = {
      "auth/invalid-phone-number":
        "Mobile number galat hai. Sahi 10 digit Indian number enter karein.",

      "auth/too-many-requests":
        "Bahut baar request ki gayi hai. Kuch der baad dobara try karein.",

      "auth/captcha-check-failed":
        "reCAPTCHA verification fail hua. Page refresh karke dobara try karein.",

      "auth/invalid-app-credential":
        "Firebase app verification fail hua. Authorized domain ya reCAPTCHA configuration check karni hogi.",

      "auth/operation-not-allowed":
        "Firebase ne Phone OTP request reject ki hai. Error code: auth/operation-not-allowed. Phone provider aur Firebase project configuration dobara check karein.",

      "auth/quota-exceeded":
        "Firebase ki SMS limit poori ho gayi hai. Daily SMS quota ya billing settings check karein.",

      "auth/network-request-failed":
        "Internet connection check kijiye aur dobara try karein.",

      "auth/unauthorized-domain":
        "Ye website Firebase mein Authorized Domains mein add nahi hai.",

      "auth/app-not-authorized":
        "Firebase app is project mein authorized nahi hai. Firebase configuration check karein.",

      "auth/invalid-verification-code":
        "OTP galat hai. Sahi 6 digit OTP enter karein.",

      "auth/code-expired":
        "OTP expire ho gaya hai. Naya OTP mangwayein.",

      "auth/email-already-in-use":
        "Ye email pehle se registered hai. Login kijiye.",

      "auth/invalid-credential":
        "Email ya password galat hai.",

      "auth/weak-password":
        "Password kam se kam 6 characters ka hona chahiye."
    };

    return errors[err.code] ||
      `Firebase Error Code: ${err.code || "Unknown"} | Message: ${err.message || "Unknown error"}`;
  };

  const validateProfile = () => {
    if (!name.trim()) {
      setError("Apna naam likhiye.");
      return false;
    }

    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setError("Sahi 10 digit Indian mobile number likhiye.");
      return false;
    }

    if (!className) {
      setError("Apni class select kijiye.");
      return false;
    }

    return true;
  };

  const saveStudentProfile = async (user) => {
    if (!user) {
      throw new Error("Student authentication nahi mila.");
    }

    const profileRef = doc(db, "students", user.uid);
    const profileSnap = await getDoc(profileRef);

    if (profileSnap.exists()) {
      const oldProfile = profileSnap.data();

      if (oldProfile.name && oldProfile.phone && oldProfile.className) {
        onLoginSuccess({
          ...oldProfile,
          uid: user.uid,
          userId: user.uid
        });
        return;
      }
    }

    const profile = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      className,
      uid: user.uid,
      userId: user.uid,
      authProvider: user.phoneNumber ? "phone" : "email",
      mobileVerified: !!user.phoneNumber,
      updatedAt: serverTimestamp(),
      createdAt: profileSnap.exists()
        ? oldProfileCreatedAt(profileSnap)
        : serverTimestamp()
    };

    await setDoc(profileRef, profile, { merge: true });

    onLoginSuccess({
      ...profile,
      uid: user.uid,
      userId: user.uid
    });
  };

  const oldProfileCreatedAt = (snapshot) => {
    return snapshot.data().createdAt || serverTimestamp();
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim() || !password) {
      setError("Email aur password dono likhiye.");
      return;
    }

    try {
      setLoading(true);

      const result = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const profileRef = doc(db, "students", result.user.uid);
      const profileSnap = await getDoc(profileRef);

      if (profileSnap.exists()) {
        const oldProfile = profileSnap.data();

        if (oldProfile.name && oldProfile.phone && oldProfile.className) {
          onLoginSuccess({
            ...oldProfile,
            uid: result.user.uid,
            userId: result.user.uid
          });
          return;
        }

        setName(oldProfile.name || "");
        setPhone(oldProfile.phone || "");
        setAddress(oldProfile.address || "");
        setClassName(oldProfile.className || "");
      }

      setMode("completeProfile");
      setMessage("Apni student details complete kijiye.");
    } catch (err) {
      setError(getFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignup = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!validateProfile()) return;

    if (!email.trim() || password.length < 6) {
      setError("Valid email aur kam se kam 6 character ka password likhiye.");
      return;
    }

    try {
      setLoading(true);

      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      await saveStudentProfile(result.user);
    } catch (err) {
      setError(getFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const sendOTP = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!validateProfile()) return;

    try {
      setLoading(true);

      resetRecaptcha();

      auth.languageCode = "en";

      recaptchaRef.current = new RecaptchaVerifier(
        auth,
        "recaptcha-container",
        {
          size: "invisible",
          callback: () => {
            console.log("reCAPTCHA verified successfully");
          },
          "expired-callback": () => {
            setError("reCAPTCHA expire ho gaya. Dobara Send OTP dabayein.");
            resetRecaptcha();
          }
        }
      );

      const formattedPhone = "+91" + phone.trim();

      console.log("Firebase project:", auth.app.options.projectId);
      console.log("Sending OTP to:", formattedPhone);

      const result = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        recaptchaRef.current
      );

      setConfirmation(result);
      setMessage(
        "OTP request successful! Ab apna 6 digit OTP enter kijiye. Firebase test number ke liye configured test OTP use karein."
      );
    } catch (err) {
      setError(getFirebaseError(err));
      resetRecaptcha();
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!confirmation) {
      setError("Pehle OTP mangwayein.");
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setError("6 digit OTP enter kijiye.");
      return;
    }

    try {
      setLoading(true);

      const result = await confirmation.confirm(otp.trim());

      await saveStudentProfile(result.user);
    } catch (err) {
      setError(getFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const completeProfile = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!validateProfile()) return;

    try {
      setLoading(true);
      await saveStudentProfile(auth.currentUser);
    } catch (err) {
      setError(getFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const changeMode = (newMode) => {
    resetRecaptcha();
    setMode(newMode);
    setConfirmation(null);
    setOtp("");
    setError("");
    setMessage("");
  };

  const inputStyle = {
    width: "100%",
    padding: "13px",
    marginBottom: "14px",
    border: "1px solid #d6dce7",
    borderRadius: "8px",
    boxSizing: "border-box",
    fontSize: "15px"
  };

  const buttonStyle = {
    width: "100%",
    padding: "13px",
    background: "#d4af37",
    color: "#071b3a",
    border: "none",
    borderRadius: "8px",
    fontWeight: "bold",
    fontSize: "15px",
    cursor: "pointer",
    marginTop: "5px"
  };

  const renderStudentFields = () => (
    <>
      <input
        style={inputStyle}
        placeholder="Student Full Name *"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <input
        style={inputStyle}
        placeholder="10 Digit Mobile Number *"
        value={phone}
        onChange={(e) =>
          setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
        }
        inputMode="numeric"
        required
      />

      <select
        style={inputStyle}
        value={className}
        onChange={(e) => setClassName(e.target.value)}
        required
      >
        <option value="">Select Your Class *</option>
        {[6, 7, 8, 9, 10, 11, 12].map((item) => (
          <option key={item} value={String(item)}>
            Class {item}
          </option>
        ))}
      </select>

      <input
        style={inputStyle}
        type="email"
        placeholder="Email Address (Optional)"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <input
        style={inputStyle}
        placeholder="Address (Optional)"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />
    </>
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "#eef2f8",
        padding: "20px",
        fontFamily: "Arial, sans-serif"
      }}
    >
      <div
        style={{
          background: "white",
          padding: "30px",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "440px",
          boxShadow: "0 8px 30px #071b3a18"
        }}
      >
        <h1
          style={{
            color: "#071b3a",
            textAlign: "center",
            fontSize: "25px"
          }}
        >
          STAR RAHMAT CLASSES
        </h1>

        <h2 style={{ textAlign: "center", color: "#263957" }}>
          Student Login
        </h2>

        {mode !== "completeProfile" && (
          <div
            style={{
              display: "flex",
              gap: "8px",
              margin: "20px 0"
            }}
          >
            <button
              type="button"
              onClick={() => changeMode("phone")}
              style={{
                ...buttonStyle,
                background: mode === "phone" ? "#071b3a" : "#e8edf5",
                color: mode === "phone" ? "white" : "#071b3a"
              }}
            >
              Mobile OTP
            </button>

            <button
              type="button"
              onClick={() => changeMode("email")}
              style={{
                ...buttonStyle,
                background: mode === "email" ? "#071b3a" : "#e8edf5",
                color: mode === "email" ? "white" : "#071b3a"
              }}
            >
              Email Login
            </button>
          </div>
        )}

        {mode === "phone" && (
          <form onSubmit={confirmation ? verifyOTP : sendOTP}>
            <h3>
              {confirmation
                ? "Verify Mobile OTP"
                : "Mobile Registration / Login"}
            </h3>

            {!confirmation && renderStudentFields()}

            {confirmation && (
              <>
                <p style={{ color: "#555", fontSize: "14px" }}>
                  Mobile: +91 {phone}
                </p>

                <input
                  style={inputStyle}
                  placeholder="Enter 6 Digit OTP"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  inputMode="numeric"
                  required
                />
              </>
            )}

            <button
              type="submit"
              style={buttonStyle}
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : confirmation
                ? "Verify OTP"
                : "Send Mobile OTP"}
            </button>

            {confirmation && (
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setOtp("");
                  setError("");
                  setMessage("");
                  resetRecaptcha();
                }}
                style={{
                  ...buttonStyle,
                  background: "#e8edf5"
                }}
              >
                Change Mobile Number
              </button>
            )}

            <p
              style={{
                fontSize: "13px",
                color: "#555",
                textAlign: "center"
              }}
            >
              OTP nahi aaya? Email ID se bhi login kar sakte hain.
            </p>
          </form>
        )}

        {mode === "email" && (
          <form onSubmit={isSignup ? handleEmailSignup : handleEmailLogin}>
            <h3>
              {isSignup ? "New Student Registration" : "Login With Email"}
            </h3>

            {isSignup && renderStudentFields()}

            <input
              style={inputStyle}
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              style={inputStyle}
              type="password"
              placeholder="Password (Minimum 6 Characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button
              type="submit"
              style={buttonStyle}
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : isSignup
                ? "Create Student Account"
                : "Login"}
            </button>

            <p style={{ textAlign: "center", fontSize: "14px" }}>
              {isSignup ? "Already registered?" : "New student?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setIsSignup(!isSignup);
                  setError("");
                  setMessage("");
                }}
                style={{
                  border: "none",
                  background: "none",
                  color: "#174b91",
                  cursor: "pointer",
                  fontWeight: "bold"
                }}
              >
                {isSignup ? "Login" : "Create Account"}
              </button>
            </p>
          </form>
        )}

        {mode === "completeProfile" && (
          <form onSubmit={completeProfile}>
            <h3>Complete Your Student Details</h3>

            {renderStudentFields()}

            <button
              type="submit"
              style={buttonStyle}
              disabled={loading}
            >
              {loading ? "Saving..." : "Save Details"}
            </button>
          </form>
        )}

        {error && (
          <p
            style={{
              color: "#c62828",
              background: "#ffebee",
              padding: "10px",
              borderRadius: "7px",
              fontSize: "13px",
              overflowWrap: "anywhere"
            }}
          >
            {error}
          </p>
        )}

        {message && (
          <p
            style={{
              color: "#176b36",
              background: "#e8f5e9",
              padding: "10px",
              borderRadius: "7px",
              fontSize: "13px"
            }}
          >
            {message}
          </p>
        )}

        <div id="recaptcha-container"></div>

        <button
          type="button"
          onClick={onBack}
          style={{
            ...buttonStyle,
            background: "#071b3a",
            color: "white",
            marginTop: "18px"
          }}
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}

export default Login;
