
import { useEffect, useState } from "react";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";

const groups = [
  {
    title: "Main Website",
    items: [
      ["logoUrl", "Main Website Logo"],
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

export default function WebsiteAssetsManager() {
  const [assets, setAssets] = useState({});
  const [uploading, setUploading] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const settingsRef = doc(db, "websiteSettings", "home");

    return onSnapshot(settingsRef, snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setAssets({
          ...(data.assets || {}),
          logoUrl: data.logoUrl || data.assets?.logoUrl || ""
        });
      }
    }, error => {
      setMessage("Settings error: " + error.message);
    });
  }, []);

  const uploadImage = async (key, file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Sirf image upload karein.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image 5 MB se chhoti honi chahiye.");
      return;
    }

    setUploading(key);
    setMessage("");

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const imageRef = ref(
        storage,
        `website/homeAssets/${key}_${Date.now()}_${safeName}`
      );

      await uploadBytes(imageRef, file, {
        contentType: file.type
      });

      const url = await getDownloadURL(imageRef);

      await setDoc(doc(db, "websiteSettings", "home"), {
        [`assets.${key}`]: url,
        ...(key === "logoUrl" ? { logoUrl: url } : {}),
        updatedAt: serverTimestamp()
      }, { merge: true });

      setMessage("Image successfully update ho gayi!");
    } catch (error) {
      setMessage("Upload error: " + error.message);
    } finally {
      setUploading("");
    }
  };

  const removeImage = async key => {
    if (!assets[key]) return;
    if (!window.confirm("Ye image remove karein?")) return;

    try {
      await setDoc(doc(db, "websiteSettings", "home"), {
        [`assets.${key}`]: "",
        ...(key === "logoUrl" ? { logoUrl: "" } : {}),
        updatedAt: serverTimestamp()
      }, { merge: true });

      setMessage("Image remove ho gayi.");
    } catch (error) {
      setMessage("Remove error: " + error.message);
    }
  };

  return (
    <div style={{ color: "#172033" }}>
      <h2>Website Images & Logo Manager</h2>
      <p>Yahan se Home Page ke photos aur icons upload, change aur remove karein.</p>

      {message && (
        <p style={{
          padding: 12,
          background: "#edf5ff",
          borderRadius: 8
        }}>{message}</p>
      )}

      {groups.map(group => (
        <section key={group.title} style={{ marginTop: 28 }}>
          <h3 style={{
            borderBottom: "2px solid #e8bd64",
            paddingBottom: 9
          }}>{group.title}</h3>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
            gap: 15
          }}>
            {group.items.map(([key, label]) => (
              <div key={key} style={{
                border: "1px solid #dce3ec",
                borderRadius: 12,
                padding: 14,
                background: "#fff"
              }}>
                <strong>{label}</strong>

                <div style={{
                  height: 125,
                  margin: "12px 0",
                  background: "#f1f5f9",
                  borderRadius: 9,
                  display: "grid",
                  placeItems: "center",
                  overflow: "hidden"
                }}>
                  {assets[key] ? (
                    <img
                      src={assets[key]}
                      alt={label}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain"
                      }}
                    />
                  ) : (
                    <span style={{ color: "#8793a3" }}>No image set</span>
                  )}
                </div>

                <label style={{
                  display: "block",
                  padding: 10,
                  background: "#17365c",
                  color: "#fff",
                  borderRadius: 8,
                  textAlign: "center",
                  cursor: "pointer"
                }}>
                  {uploading === key ? "Uploading..." : "Upload / Change"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!!uploading}
                    style={{ display: "none" }}
                    onChange={e => {
                      uploadImage(key, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>

                {assets[key] && (
                  <button
                    type="button"
                    onClick={() => removeImage(key)}
                    style={{
                      width: "100%",
                      marginTop: 8,
                      padding: 9,
                      border: 0,
                      borderRadius: 8,
                      background: "#a52e39",
                      color: "#fff",
                      cursor: "pointer"
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
