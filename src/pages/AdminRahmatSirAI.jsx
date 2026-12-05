import React, { useEffect, useRef, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

const CLOUD_NAME = "tdz2dqgb";
const UPLOAD_PRESET = "rahmat_teacher_upload";
const SETTINGS_DOC = doc(db, "aiTeacherSettings", "main");

const styles = {
  page: {
    minHeight: "100vh",
    padding: "24px",
    background: "linear-gradient(135deg, #ecfdf5, #f8fafc)",
    color: "#12352b",
    fontFamily: "Arial, sans-serif",
    boxSizing: "border-box",
  },
  wrap: { maxWidth: 900, margin: "0 auto" },
  heading: { fontSize: 28, fontWeight: 800, margin: "0 0 8px" },
  sub: { color: "#527064", margin: "0 0 22px", lineHeight: 1.5 },
  card: {
    background: "#fff",
    border: "1px solid #d9eee4",
    borderRadius: 18,
    padding: 22,
    marginBottom: 18,
    boxShadow: "0 8px 25px rgba(15, 80, 55, .07)",
  },
  label: { display: "block", fontWeight: 700, marginBottom: 8 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 14px",
    border: "1px solid #cbded4",
    borderRadius: 10,
    fontSize: 15,
    outlineColor: "#15945f",
  },
  button: {
    border: 0,
    borderRadius: 10,
    padding: "12px 18px",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 14,
  },
  primary: { background: "#087a4b", color: "#fff" },
  secondary: { background: "#e7f5ed", color: "#08633e" },
  muted: { color: "#668075", fontSize: 13 },
};

function CropEditor({ imageUrl, onCancel, onApply }) {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);

  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(50);
  const [offsetY, setOffsetY] = useState(50);
  const [imageReady, setImageReady] = useState(false);
  const [cropping, setCropping] = useState(false);

  const outputWidth = 1200;
  const outputHeight = 900;
  const aspect = outputWidth / outputHeight;

  const drawCrop = () => {
    const canvas = canvasRef.current;
    const img = imageRef.current;

    if (!canvas || !img || !img.naturalWidth) return;

    const ctx = canvas.getContext("2d");

    canvas.width = 600;
    canvas.height = 450;

    const baseWidth = img.naturalWidth;
    const baseHeight = img.naturalHeight;

    let cropWidth = baseWidth;
    let cropHeight = baseHeight;

    if (cropWidth / cropHeight > aspect) {
      cropWidth = cropHeight * aspect;
    } else {
      cropHeight = cropWidth / aspect;
    }

    cropWidth /= zoom;
    cropHeight /= zoom;

    const maxX = Math.max(0, baseWidth - cropWidth);
    const maxY = Math.max(0, baseHeight - cropHeight);

    const sx = (maxX * offsetX) / 100;
    const sy = (maxY * offsetY) / 100;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.drawImage(
      img,
      sx,
      sy,
      cropWidth,
      cropHeight,
      0,
      0,
      canvas.width,
      canvas.height
    );
  };

  useEffect(() => {
    const img = new Image();

    img.onload = () => {
      imageRef.current = img;
      setImageReady(true);
    };

    img.onerror = () => {
      alert("Photo open nahi ho paayi. Dusri image select karein.");
    };

    img.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => {
    if (imageReady) drawCrop();
  }, [imageReady, zoom, offsetX, offsetY]);

  const applyCrop = () => {
    if (!imageReady || !canvasRef.current) return;

    setCropping(true);

    try {
      const previewCanvas = canvasRef.current;

      const finalCanvas = document.createElement("canvas");

      finalCanvas.width = outputWidth;
      finalCanvas.height = outputHeight;

      const ctx = finalCanvas.getContext("2d");

      ctx.drawImage(
        previewCanvas,
        0,
        0,
        outputWidth,
        outputHeight
      );

      finalCanvas.toBlob(
        (blob) => {
          setCropping(false);

          if (!blob) {
            alert("Crop nahi ho paaya. Dobara try karein.");
            return;
          }

          const croppedFile = new File(
            [blob],
            "teacher-photo-cropped.jpg",
            {
              type: "image/jpeg",
              lastModified: Date.now(),
            }
          );

          onApply(croppedFile, URL.createObjectURL(blob));
        },
        "image/jpeg",
        0.92
      );
    } catch (error) {
      setCropping(false);
      console.error("Crop error:", error);
      alert("Photo crop karte waqt error aaya.");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(4, 20, 13, .78)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        overflowY: "auto",
      }}
    >
      <div
        style={{
          width: "min(100%, 680px)",
          background: "#fff",
          borderRadius: 18,
          padding: 20,
          boxSizing: "border-box",
          margin: "auto",
        }}
      >
        <h2 style={{ margin: "0 0 6px", color: "#075b3b" }}>
          Photo Crop / Adjust
        </h2>

        <p style={{ color: "#61756b", fontSize: 13, marginTop: 0 }}>
          Photo ko zoom karein aur position adjust karein.
          Preview 4:3 ratio mein hai.
        </p>

        <div
          style={{
            width: "100%",
            maxWidth: 600,
            aspectRatio: "4 / 3",
            margin: "12px auto 18px",
            overflow: "hidden",
            borderRadius: 12,
            border: "2px solid #15945f",
            background: "#edf7f1",
          }}
        >
          {!imageReady && (
            <p style={{ padding: 20 }}>Photo load ho rahi hai...</p>
          )}

          <canvas
            ref={canvasRef}
            style={{
              display: imageReady ? "block" : "none",
              width: "100%",
              height: "100%",
              objectFit: "contain",
            }}
          />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={styles.label}>
            Zoom: {zoom.toFixed(1)}x
          </label>

          <input
            type="range"
            min="1"
            max="3"
            step="0.1"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            style={{ width: "100%" }}
          />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={styles.label}>
            Left / Right position
          </label>

          <input
            type="range"
            min="0"
            max="100"
            value={offsetX}
            onChange={(e) => setOffsetX(Number(e.target.value))}
            style={{ width: "100%" }}
          />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={styles.label}>
            Up / Down position
          </label>

          <input
            type="range"
            min="0"
            max="100"
            value={offsetY}
            onChange={(e) => setOffsetY(Number(e.target.value))}
            style={{ width: "100%" }}
          />
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            style={{ ...styles.button, ...styles.secondary }}
            onClick={() => {
              setZoom(1);
              setOffsetX(50);
              setOffsetY(50);
            }}
          >
            Reset
          </button>

          <button
            type="button"
            style={{ ...styles.button, ...styles.secondary }}
            onClick={onCancel}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!imageReady || cropping}
            style={{
              ...styles.button,
              ...styles.primary,
              opacity: !imageReady || cropping ? 0.6 : 1,
              marginLeft: "auto",
            }}
            onClick={applyCrop}
          >
            {cropping ? "Cropping..." : "Apply Crop"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminRahmatSirAI() {
  const [teacherName, setTeacherName] = useState("Rahmat Sir");

  const [photoUrl, setPhotoUrl] = useState("");
  const [voiceUrl, setVoiceUrl] = useState("");

  const [photoFile, setPhotoFile] = useState(null);
  const [voiceFile, setVoiceFile] = useState(null);

  const [photoPreview, setPhotoPreview] = useState("");
  const [cropSource, setCropSource] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const photoInputRef = useRef(null);
  const voiceInputRef = useRef(null);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      try {
        const snap = await getDoc(SETTINGS_DOC);

        if (snap.exists() && active) {
          const data = snap.data();

          setTeacherName(data.teacherName || "Rahmat Sir");
          setPhotoUrl(data.photoUrl || "");
          setVoiceUrl(data.voiceUrl || "");
          setPhotoPreview(data.photoUrl || "");
        }
      } catch (err) {
        console.error("Settings load error:", err);

        if (active) {
          setError("Saved settings load nahi hui: " + err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreview);
      }

      if (cropSource && cropSource.startsWith("blob:")) {
        URL.revokeObjectURL(cropSource);
      }
    };
  }, [photoPreview, cropSource]);

  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Kripya JPG, PNG ya WebP image select karein.");
      event.target.value = "";
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError("Photo 15 MB se chhoti honi chahiye.");
      event.target.value = "";
      return;
    }

    setError("");
    setMessage("");

    const objectUrl = URL.createObjectURL(file);

    setCropSource(objectUrl);
    event.target.value = "";
  };

  const handleCropApplied = (file, previewUrl) => {
    setPhotoFile(file);
    setPhotoPreview(previewUrl);
    setCropSource("");

    setMessage("Photo crop ho gayi hai. Ab Save Settings dabayein.");
  };

  const uploadFile = async (file, resourceType) => {
    const endpoint =
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`;

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);

    const response = await fetch(endpoint, {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (!response.ok || !result.secure_url) {
      throw new Error(
        result.error?.message || "Cloudinary upload failed."
      );
    }

    return result.secure_url;
  };

  const saveSettings = async () => {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      let finalPhotoUrl = photoUrl;
      let finalVoiceUrl = voiceUrl;

      if (photoFile) {
        finalPhotoUrl = await uploadFile(photoFile, "image");
      }

      if (voiceFile) {
        finalVoiceUrl = await uploadFile(voiceFile, "video");
      }

      await setDoc(
        SETTINGS_DOC,
        {
          teacherName: teacherName.trim() || "Rahmat Sir",
          photoUrl: finalPhotoUrl,
          voiceUrl: finalVoiceUrl,
          updatedAt: new Date(),
        },
        { merge: true }
      );

      setPhotoUrl(finalPhotoUrl);
      setVoiceUrl(finalVoiceUrl);

      setPhotoFile(null);
      setVoiceFile(null);

      setMessage(
        "Settings successfully save ho gayi! Student Dashboard par bhi update dikhega."
      );
    } catch (err) {
      console.error("Save settings error:", err);

      setError(
        "Save nahi ho paaya: " +
        (err.message || "Unknown error")
      );
    } finally {
      setSaving(false);
    }
  };

  const removeSelectedPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(photoUrl || "");

    setMessage(
      "Nayi selected photo hata di gayi hai. Purani saved photo rahegi."
    );
  };

  const removeSavedPhoto = () => {
    setPhotoUrl("");
    setPhotoPreview("");
    setPhotoFile(null);

    setMessage(
      "Photo remove karne ke liye ab Save Settings dabayein."
    );
  };

  const handleVoiceSelect = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      !(
        file.type.startsWith("audio/") ||
        file.type.startsWith("video/")
      )
    ) {
      setError("Kripya audio file select karein.");
      event.target.value = "";
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setError("Voice file 25 MB se chhoti honi chahiye.");
      event.target.value = "";
      return;
    }

    setVoiceFile(file);
    setError("");

    setMessage(
      "Voice file select ho gayi hai. Save Settings dabayein."
    );

    event.target.value = "";
  };

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.wrap}>
          Rahmat Sir AI settings load ho rahi hain...
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        <h1 style={styles.heading}>
          Rahmat Sir AI – Admin Settings
        </h1>

        <p style={styles.sub}>
          Yahan se teacher ka naam, photo aur voice update karein.
          Save karne ke baad Student Dashboard par bhi updated
          details dikhenge.
        </p>

        <section style={styles.card}>
          <h2 style={{ marginTop: 0, color: "#087a4b" }}>
            Teacher Details
          </h2>

          <label
            style={styles.label}
            htmlFor="teacher-name"
          >
            Teacher Name
          </label>

          <input
            id="teacher-name"
            style={styles.input}
            value={teacherName}
            onChange={(e) => setTeacherName(e.target.value)}
            placeholder="Rahmat Sir"
          />
        </section>

        <section style={styles.card}>
          <h2 style={{ marginTop: 0, color: "#087a4b" }}>
            Teacher Photo
          </h2>

          <p style={styles.muted}>
            Photo select karne ke baad crop editor mein zoom
            aur position adjust kar sakte hain.
          </p>

          {photoPreview ? (
            <div style={{ margin: "14px 0" }}>
              <img
                src={photoPreview}
                alt="Teacher preview"
                style={{
                  width: 220,
                  height: 165,
                  objectFit: "cover",
                  borderRadius: 14,
                  border: "3px solid #b7e3ca",
                  display: "block",
                }}
              />

              <p style={styles.muted}>
                {photoFile
                  ? "New cropped photo (not saved yet)"
                  : "Currently saved photo"}
              </p>
            </div>
          ) : (
            <div
              style={{
                width: 220,
                height: 165,
                borderRadius: 14,
                background: "#e8f4ed",
                display: "grid",
                placeItems: "center",
                color: "#668075",
                margin: "14px 0",
              }}
            >
              No photo selected
            </div>
          )}

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoSelect}
            style={{ display: "none" }}
          />

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              style={{ ...styles.button, ...styles.secondary }}
              onClick={() => photoInputRef.current?.click()}
            >
              {photoPreview
                ? "Change / Crop Photo"
                : "Upload Teacher Photo"}
            </button>

            {photoFile && (
              <button
                type="button"
                style={{ ...styles.button, ...styles.secondary }}
                onClick={removeSelectedPhoto}
              >
                Undo New Photo
              </button>
            )}

            {photoPreview && (
              <button
                type="button"
                style={{
                  ...styles.button,
                  background: "#fff0f0",
                  color: "#a12828",
                }}
                onClick={removeSavedPhoto}
              >
                Remove Photo
              </button>
            )}
          </div>
        </section>

        <section style={styles.card}>
          <h2 style={{ marginTop: 0, color: "#087a4b" }}>
            Teacher Voice
          </h2>

          <p style={styles.muted}>
            Apni teacher voice recording upload karein.
            MP3, WAV, M4A jaise audio formats use kar sakte hain.
          </p>

          {voiceUrl && (
            <div style={{ margin: "12px 0" }}>
              <audio
                controls
                src={voiceUrl}
                style={{ width: "100%", maxWidth: 450 }}
              />

              <p style={styles.muted}>
                Currently saved voice
              </p>
            </div>
          )}

          {voiceFile && (
            <p style={{ color: "#087a4b", fontSize: 13 }}>
              Selected: {voiceFile.name}
            </p>
          )}

          <input
            ref={voiceInputRef}
            type="file"
            accept="audio/*"
            onChange={handleVoiceSelect}
            style={{ display: "none" }}
          />

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              style={{ ...styles.button, ...styles.secondary }}
              onClick={() => voiceInputRef.current?.click()}
            >
              Upload / Change Voice
            </button>

            {voiceFile && (
              <button
                type="button"
                style={{ ...styles.button, ...styles.secondary }}
                onClick={() => {
                  setVoiceFile(null);
                  setMessage("New voice selection hata di gayi hai.");
                }}
              >
                Undo New Voice
              </button>
            )}

            {voiceUrl && (
              <button
                type="button"
                style={{
                  ...styles.button,
                  background: "#fff0f0",
                  color: "#a12828",
                }}
                onClick={() => {
                  setVoiceUrl("");
                  setVoiceFile(null);

                  setMessage(
                    "Voice remove karne ke liye Save Settings dabayein."
                  );
                }}
              >
                Remove Voice
              </button>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            style={{
              ...styles.card,
              borderColor: "#f1b7b7",
              background: "#fff5f5",
              color: "#a12828",
              padding: 14,
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              ...styles.card,
              borderColor: "#b7e3ca",
              background: "#f0fff6",
              color: "#087a4b",
              padding: 14,
            }}
          >
            {message}
          </div>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={saveSettings}
          style={{
            ...styles.button,
            ...styles.primary,
            width: "100%",
            padding: 16,
            fontSize: 16,
            opacity: saving ? 0.65 : 1,
            cursor: saving ? "not-allowed" : "pointer",
          }}
        >
          {saving
            ? "Uploading & Saving..."
            : "Save Rahmat Sir AI Settings"}
        </button>
      </div>

      {cropSource && (
        <CropEditor
          imageUrl={cropSource}
          onCancel={() => setCropSource("")}
          onApply={handleCropApplied}
        />
      )}
    </div>
  );
}