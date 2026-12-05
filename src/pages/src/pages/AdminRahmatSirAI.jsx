
import React, { useEffect, useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

const CLOUD_NAME = "tdz2dqgb";
const UPLOAD_PRESET = "rahmat_teacher_upload";

function AdminRahmatSirAI() {
  const [teacherName, setTeacherName] = useState("Rahmat Sir [AI]");
  const [photoUrl, setPhotoUrl] = useState("");
  const [voiceUrl, setVoiceUrl] = useState("");

  const [photoFile, setPhotoFile] = useState(null);
  const [voiceFile, setVoiceFile] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const settingsRef = doc(db, "aiTeacherSettings", "main");
        const snapshot = await getDoc(settingsRef);

        if (snapshot.exists()) {
          const data = snapshot.data();
          setTeacherName(data.teacherName || "Rahmat Sir [AI]");
          setPhotoUrl(data.photoUrl || "");
          setVoiceUrl(data.voiceUrl || "");
        }
      } catch (error) {
        console.error("Settings load error:", error);
        setMessage("Settings load nahi hui. Firebase rules check karein.");
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  const uploadToCloudinary = async (file, resourceType) => {
    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`,
      {
        method: "POST",
        body: formData,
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

  const handleSave = async () => {
    if (!teacherName.trim()) {
      setMessage("Teacher ka naam likhiye.");
      return;
    }

    if (!photoUrl && !photoFile) {
      setMessage("Pehle Rahmat Sir ki photo select karein.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      let finalPhotoUrl = photoUrl;
      let finalVoiceUrl = voiceUrl;

      if (photoFile) {
        finalPhotoUrl = await uploadToCloudinary(
          photoFile,
          "image"
        );
      }

      if (voiceFile) {
        finalVoiceUrl = await uploadToCloudinary(
          voiceFile,
          "video"
        );
      }

      await setDoc(
        doc(db, "aiTeacherSettings", "main"),
        {
          teacherName: teacherName.trim(),
          photoUrl: finalPhotoUrl,
          voiceUrl: finalVoiceUrl,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setPhotoUrl(finalPhotoUrl);
      setVoiceUrl(finalVoiceUrl);
      setPhotoFile(null);
      setVoiceFile(null);

      const photoInput = document.getElementById("teacher-photo");
      const voiceInput = document.getElementById("teacher-voice");

      if (photoInput) photoInput.value = "";
      if (voiceInput) voiceInput.value = "";

      setMessage("Rahmat Sir AI ki settings successfully save ho gayi!");
    } catch (error) {
      console.error("Save error:", error);
      setMessage("Error: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={styles.card}>Settings load ho rahi hain...</div>;
  }

  return (
    <div style={styles.card}>
      <h2 style={styles.heading}>👨🏻‍🏫 Rahmat Sir AI Teacher Settings</h2>

      <p style={styles.info}>
        Yahan se teacher ka naam, photo aur voice upload kar sakte hain.
        Save karne ke baad students ko updated details dikhengi.
      </p>

      <label style={styles.label}>Teacher ka naam</label>

      <input
        type="text"
        value={teacherName}
        onChange={(e) => setTeacherName(e.target.value)}
        placeholder="Rahmat Sir"
        style={styles.input}
      />

      <label style={styles.label}>Teacher ki photo upload karein</label>

      <input
        id="teacher-photo"
        type="file"
        accept="image/*"
        onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
        style={styles.file}
      />

      {photoFile && (
        <p style={styles.small}>Selected: {photoFile.name}</p>
      )}

      {photoUrl && (
        <div style={styles.previewBox}>
          <p style={styles.label}>Current teacher photo:</p>
          <img
            src={photoUrl}
            alt="Rahmat Sir"
            style={styles.photo}
          />
        </div>
      )}

      <label style={styles.label}>
        Teacher ki voice/audio upload karein (optional)
      </label>

      <input
        id="teacher-voice"
        type="file"
        accept="audio/*"
        onChange={(e) => setVoiceFile(e.target.files?.[0] || null)}
        style={styles.file}
      />

      {voiceFile && (
        <p style={styles.small}>Selected: {voiceFile.name}</p>
      )}

      {voiceUrl && (
        <div style={styles.previewBox}>
          <p style={styles.label}>Current voice:</p>
          <audio controls src={voiceUrl} style={{ width: "100%" }} />
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        style={{
          ...styles.button,
          opacity: saving ? 0.6 : 1,
        }}
      >
        {saving ? "Uploading aur Saving..." : "💾 Save Teacher Settings"}
      </button>

      {message && (
        <p style={styles.message}>{message}</p>
      )}
    </div>
  );
}

const styles = {
  card: {
    width: "100%",
    maxWidth: "650px",
    margin: "20px auto",
    padding: "24px",
    background: "#ffffff",
    borderRadius: "18px",
    boxShadow: "0 5px 25px rgba(0,0,0,0.10)",
    boxSizing: "border-box",
  },
  heading: {
    color: "#173b72",
    marginTop: 0,
    fontSize: "23px",
  },
  info: {
    color: "#555",
    lineHeight: 1.6,
  },
  label: {
    display: "block",
    fontWeight: "bold",
    marginTop: "18px",
    marginBottom: "8px",
    color: "#222",
  },
  input: {
    width: "100%",
    padding: "12px",
    border: "1px solid #ccc",
    borderRadius: "9px",
    boxSizing: "border-box",
    fontSize: "16px",
  },
  file: {
    width: "100%",
    padding: "10px",
    border: "1px solid #ddd",
    borderRadius: "9px",
    boxSizing: "border-box",
  },
  photo: {
    width: "170px",
    height: "170px",
    objectFit: "cover",
    borderRadius: "15px",
    border: "3px solid #ddd",
  },
  previewBox: {
    marginTop: "15px",
    padding: "12px",
    background: "#f5f7fb",
    borderRadius: "12px",
  },
  small: {
    color: "#666",
    fontSize: "13px",
  },
  button: {
    width: "100%",
    padding: "15px",
    marginTop: "25px",
    border: "none",
    borderRadius: "10px",
    background: "#1769d2",
    color: "#fff",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  message: {
    marginTop: "18px",
    padding: "12px",
    background: "#eef5ff",
    borderRadius: "8px",
    color: "#174477",
    overflowWrap: "anywhere",
  },
};

export default AdminRahmatSirAI;
