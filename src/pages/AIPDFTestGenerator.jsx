
import { useState } from "react";
import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  writeBatch
} from "firebase/firestore";
import { db, model } from "../firebase";

function AIPDFTestGenerator() {
  const [file, setFile] = useState(null);
  const [count, setCount] = useState(10);
  const [customCount, setCustomCount] = useState("25");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  const [questions, setQuestions] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [testTitle, setTestTitle] = useState("");
  const [subject, setSubject] = useState("Science");
  const [message, setMessage] = useState("");

  const finalCount =
    count === "custom" ? Number(customCount) : Number(count);

  const generateQuestions = async () => {
    if (!file) {
      setMessage("Pehle PDF select kijiye.");
      return;
    }

    if (file.type !== "application/pdf") {
      setMessage("Sirf PDF file upload karein.");
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setMessage("Filhaal 12 MB se chhoti PDF upload karein.");
      return;
    }

    if (
      !Number.isInteger(finalCount) ||
      finalCount < 1 ||
      finalCount > 100
    ) {
      setMessage("Question count 1 se 100 ke beech rakhein.");
      return;
    }

    setLoading(true);
    setMessage("");
    setResult("");
    setQuestions([]);
    setEditingIndex(null);

    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const pdfPart = {
        inlineData: {
          data: base64,
          mimeType: "application/pdf"
        }
      };

      const prompt = `
        Is PDF ko dhyan se padho.
        Isse exactly ${finalCount} MCQ questions banao.

        PDF ki language Hindi ya English jo bhi ho, wahi rakho.
        Har question ke 4 options A, B, C, D hon.
        Har question ka correct answer aur detailed explanation do.
        Sirf valid JSON array return karo.
        Markdown ya code block mat lagana.

        Format:
        [
          {
            "question": "Question",
            "options": {
              "A": "Option A",
              "B": "Option B",
              "C": "Option C",
              "D": "Option D"
            },
            "answer": "A",
            "explanation": "Detailed explanation"
          }
        ]

        PDF ke bahar se galat facts mat jodo.
      `;

      const response = await model.generateContent([
        pdfPart,
        prompt
      ]);

      const rawText = response.response.text();

      const cleanText = rawText
        .replace(/```json|```/g, "")
        .trim();

      const parsedQuestions = JSON.parse(cleanText);

      if (!Array.isArray(parsedQuestions) || parsedQuestions.length === 0) {
        throw new Error("AI ne valid question list nahi bheji.");
      }

      const validQuestions = parsedQuestions.every(q =>
        q.question &&
        q.options &&
        ["A", "B", "C", "D"].every(key =>
          typeof q.options[key] === "string" &&
          q.options[key].trim()
        ) &&
        ["A", "B", "C", "D"].includes(q.answer) &&
        typeof q.explanation === "string"
      );

      if (!validQuestions) {
        throw new Error("Kuch questions ka format galat hai. Dobara generate karein.");
      }

      setResult(cleanText);
      setQuestions(parsedQuestions);

      setMessage(
        `${parsedQuestions.length} questions generate ho gaye! Review zaroor karein.`
      );

    } catch (error) {
      setMessage("AI Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Save as Draft
  const saveDraft = async () => {
    if (!testTitle.trim()) {
      setMessage("Pehle test ka naam likhiye.");
      return;
    }

    if (questions.length === 0) {
      setMessage("Koi question available nahi hai.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const isScience =
        subject === "Science" ||
        subject === "Social Science";

      await addDoc(collection(db, "tests"), {
        title: testTitle.trim(),
        subject,
        type: "cbt",
        duration: 120,
        totalQuestions: questions.length,
        attemptLimit: Math.min(
          isScience ? 40 : 50,
          questions.length
        ),
        negativeMarking: false,
        status: "draft",
        questions,
        createdAt: serverTimestamp()
      });

      setMessage("Test Firebase mein Draft ke roop mein save ho gaya!");
      setTestTitle("");

    } catch (error) {
      setMessage("Save Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Generate and Direct Publish
  const publishDirectly = async () => {
    if (!testTitle.trim()) {
      setMessage("Pehle test ka naam likhiye.");
      return;
    }

    if (questions.length === 0) {
      setMessage("Koi question available nahi hai.");
      return;
    }

    const validQuestions = questions.every(q =>
      q.question?.trim() &&
      q.options &&
      ["A", "B", "C", "D"].every(key =>
        typeof q.options[key] === "string" &&
        q.options[key].trim()
      ) &&
      ["A", "B", "C", "D"].includes(q.answer) &&
      typeof q.explanation === "string"
    );

    if (!validQuestions) {
      setMessage("Kisi question mein details missing hain. Pehle check karein.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const isScience =
        subject === "Science" ||
        subject === "Social Science";

      // Generate Firebase document IDs
      const testRef = doc(collection(db, "tests"));
      const answerKeyRef = doc(
        db,
        "testAnswerKeys",
        testRef.id
      );

      // Public questions: answer aur explanation nahi jayenge
      const publicQuestions = questions.map(q => ({
        question: q.question,
        options: {
          A: q.options.A,
          B: q.options.B,
          C: q.options.C,
          D: q.options.D
        }
      }));

      // Private answer key
      const privateAnswers = questions.map(q => ({
        answer: q.answer,
        explanation: q.explanation
      }));

      // Save both documents together
      const batch = writeBatch(db);

      batch.set(testRef, {
        title: testTitle.trim(),
        subject,
        type: "cbt",
        duration: 120,
        totalQuestions: publicQuestions.length,
        attemptLimit: Math.min(
          isScience ? 40 : 50,
          publicQuestions.length
        ),
        negativeMarking: false,
        status: "published",
        answerKeySeparated: true,
        questions: publicQuestions,
        createdAt: serverTimestamp(),
        publishedAt: serverTimestamp()
      });

      batch.set(answerKeyRef, {
        testId: testRef.id,
        answers: privateAnswers,
        createdAt: serverTimestamp()
      });

      await batch.commit();

      setMessage(
        "Test successfully Firebase mein save aur PUBLISH ho gaya! Students ab test de sakte hain."
      );

      setTestTitle("");
      setQuestions([]);
      setResult("");
      setEditingIndex(null);

    } catch (error) {
      setMessage("Publish Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Update question
  const updateQuestion = (index, changes) => {
    setQuestions(prev =>
      prev.map((item, i) =>
        i === index
          ? { ...item, ...changes }
          : item
      )
    );
  };

  const buttonStyle = {
    padding: "12px 18px",
    color: "white",
    border: "none",
    borderRadius: "7px",
    cursor: "pointer",
    fontWeight: "bold"
  };

  return (
    <div style={{
      maxWidth: "850px",
      margin: "0 auto",
      padding: "15px"
    }}>

      <h2 style={{ color: "#123b75" }}>
        AI PDF Test Generator
      </h2>

      <p>
        PDF upload karke AI se MCQ questions banwayein.
      </p>

      {/* PDF Upload */}

      <input
        type="file"
        accept="application/pdf"
        onChange={e => {
          setFile(e.target.files[0] || null);
          setResult("");
          setQuestions([]);
          setMessage("");
          setEditingIndex(null);
        }}
      />

      {file && (
        <p>Selected PDF: {file.name}</p>
      )}

      <hr style={{ margin: "20px 0" }} />

      {/* Question Count */}

      <h3>Kitne Questions chahiye?</h3>

      <select
        value={count}
        onChange={e => setCount(
          e.target.value === "custom"
            ? "custom"
            : Number(e.target.value)
        )}
        style={{
          padding: "12px",
          width: "100%",
          borderRadius: "7px",
          border: "1px solid #174b91"
        }}
      >
        <option value={10}>10 Questions</option>
        <option value={20}>20 Questions</option>
        <option value={30}>30 Questions</option>
        <option value={40}>40 Questions</option>
        <option value={50}>50 Questions</option>
        <option value={80}>80 Questions</option>
        <option value={100}>100 Questions</option>
        <option value="custom">Custom Question Count</option>
      </select>

      {count === "custom" && (
        <div style={{ marginTop: "12px" }}>
          <label>Apni marzi se question count likhein (1–100)</label>

          <input
            type="number"
            min="1"
            max="100"
            value={customCount}
            onChange={e => setCustomCount(e.target.value)}
            placeholder="Jaise 25"
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "12px",
              marginTop: "7px",
              border: "1px solid #174b91",
              borderRadius: "7px"
            }}
          />
        </div>
      )}

      <button
        type="button"
        onClick={generateQuestions}
        disabled={loading}
        style={{
          ...buttonStyle,
          background: "#071b3a",
          marginTop: "18px",
          width: "100%"
        }}
      >
        {loading
          ? "Gemini Questions Bana Raha Hai..."
          : `Generate ${finalCount || ""} MCQ Questions`}
      </button>

      {message && (
        <p style={{
          marginTop: "15px",
          padding: "12px",
          background: "#edf4ff",
          color: "#123b75",
          borderRadius: "7px",
          lineHeight: "1.6"
        }}>
          {message}
        </p>
      )}

      {/* Test Details */}

      {questions.length > 0 && (
        <div style={{
          background: "#edf4ff",
          padding: "20px",
          borderRadius: "10px",
          marginTop: "20px",
          border: "2px solid #174b91"
        }}>

          <h3 style={{ color: "#174b91" }}>
            Test Details
          </h3>

          <input
            type="text"
            placeholder="Test ka naam likhein"
            value={testTitle}
            onChange={e => setTestTitle(e.target.value)}
            style={{
              width: "100%",
              padding: "12px",
              boxSizing: "border-box",
              border: "1px solid #174b91",
              borderRadius: "7px"
            }}
          />

          <br /><br />

          <select
            value={subject}
            onChange={e => setSubject(e.target.value)}
            style={{
              width: "100%",
              padding: "12px",
              border: "1px solid #174b91",
              borderRadius: "7px"
            }}
          >
            <option>Science</option>
            <option>Social Science</option>
            <option>Hindi</option>
            <option>Urdu</option>
            <option>Maths</option>
            <option>Maithili</option>
            <option>Other</option>
          </select>

          <p>
            Generated Questions: {questions.length}
            <br />
            Duration: 120 Minutes
            <br />
            Negative Marking: No
          </p>

          <div style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap"
          }}>

            <button
              type="button"
              onClick={saveDraft}
              disabled={loading}
              style={{
                ...buttonStyle,
                background: "#174b91",
                flex: "1 1 180px"
              }}
            >
              Save as Draft
            </button>

            <button
              type="button"
              onClick={publishDirectly}
              disabled={loading}
              style={{
                ...buttonStyle,
                background: "#15803d",
                flex: "1 1 180px"
              }}
            >
              {loading
                ? "Please Wait..."
                : "Generate & Publish"}
            </button>

          </div>

          <p style={{
            fontSize: "13px",
            color: "#334155",
            marginTop: "12px"
          }}>
            Direct Publish karne par test students ke liye turant available ho jayega.
          </p>

        </div>
      )}

      {/* Generated Questions */}

      {result && (
        <div style={{
          marginTop: "20px",
          padding: "15px",
          background: "#f1f5f9",
          borderRadius: "8px"
        }}>

          <h3 style={{
            color: "#123b75",
            fontSize: "25px",
            textAlign: "center",
            marginBottom: "20px"
          }}>
            AI Generated Questions
          </h3>

          {questions.map((q, index) => (

            <div
              key={index}
              style={{
                background: "#ffffff",
                border: "2px solid #174b91",
                borderRadius: "12px",
                padding: "18px",
                marginBottom: "20px",
                boxShadow: "0 3px 10px rgba(0,0,0,0.08)",
                width: "100%",
                boxSizing: "border-box"
              }}
            >

              <h4 style={{
                background: "#174b91",
                color: "white",
                padding: "12px",
                borderRadius: "8px",
                marginTop: 0,
                fontSize: "17px"
              }}>
                Q{index + 1}. {q.question}
              </h4>

              {/* Edit Form */}

              {editingIndex === index && (
                <div style={{
                  background: "#fff7ed",
                  padding: "15px",
                  borderRadius: "8px",
                  marginBottom: "15px"
                }}>

                  <label>Question Edit Karein</label>

                  <textarea
                    value={q.question}
                    onChange={e =>
                      updateQuestion(index, {
                        question: e.target.value
                      })
                    }
                    style={{
                      width: "100%",
                      padding: "10px",
                      marginTop: "8px",
                      boxSizing: "border-box"
                    }}
                  />

                  {Object.entries(q.options).map(([key, value]) => (
                    <div key={key} style={{ marginTop: "12px" }}>
                      <label>Option {key}</label>

                      <input
                        type="text"
                        value={value}
                        onChange={e =>
                          updateQuestion(index, {
                            options: {
                              ...q.options,
                              [key]: e.target.value
                            }
                          })
                        }
                        style={{
                          width: "100%",
                          padding: "10px",
                          marginTop: "5px",
                          boxSizing: "border-box",
                          border: "1px solid #174b91",
                          borderRadius: "6px"
                        }}
                      />
                    </div>
                  ))}

                  <div style={{ marginTop: "15px" }}>
                    <label>Correct Answer Select Karein</label>

                    <select
                      value={q.answer}
                      onChange={e =>
                        updateQuestion(index, {
                          answer: e.target.value
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        marginTop: "8px",
                        border: "1px solid #174b91",
                        borderRadius: "6px"
                      }}
                    >
                      <option value="A">Option A</option>
                      <option value="B">Option B</option>
                      <option value="C">Option C</option>
                      <option value="D">Option D</option>
                    </select>
                  </div>

                  <div style={{ marginTop: "15px" }}>
                    <label>Explanation Edit Karein</label>

                    <textarea
                      value={q.explanation}
                      onChange={e =>
                        updateQuestion(index, {
                          explanation: e.target.value
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        marginTop: "8px",
                        minHeight: "100px",
                        boxSizing: "border-box",
                        border: "1px solid #174b91",
                        borderRadius: "6px"
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingIndex(null)}
                    style={{
                      ...buttonStyle,
                      background: "#174b91",
                      marginTop: "12px"
                    }}
                  >
                    Save Question
                  </button>

                </div>
              )}

              {/* Display Options */}

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "10px"
              }}>

                {Object.entries(q.options).map(([key, value]) => (
                  <div
                    key={key}
                    style={{
                      background: "#edf4ff",
                      border: "1px solid #c5d8f5",
                      padding: "12px",
                      borderRadius: "8px",
                      color: "#17365f"
                    }}
                  >
                    <strong>{key}.</strong> {value}
                  </div>
                ))}

              </div>

              <div style={{
                background: "#fff0f0",
                borderLeft: "4px solid #dc2626",
                padding: "12px",
                marginTop: "15px",
                borderRadius: "6px",
                color: "#b91c1c"
              }}>
                <strong>Correct Answer: {q.answer}</strong>
              </div>

              <div style={{
                background: "#f1f5f9",
                padding: "12px",
                marginTop: "12px",
                borderRadius: "8px",
                color: "#26364b",
                lineHeight: "1.7"
              }}>
                <strong style={{ color: "#174b91" }}>
                  Explanation:
                </strong>
                <p style={{ marginBottom: 0 }}>
                  {q.explanation}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEditingIndex(index)}
                style={{
                  ...buttonStyle,
                  background: "#174b91",
                  marginRight: "10px",
                  marginTop: "12px"
                }}
              >
                Edit Question
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuestions(prev =>
                    prev.filter((_, i) => i !== index)
                  );
                  setEditingIndex(null);
                }}
                style={{
                  ...buttonStyle,
                  background: "#dc2626",
                  marginTop: "12px"
                }}
              >
                Delete Question
              </button>

            </div>
          ))}

        </div>
      )}

    </div>
  );
}

export default AIPDFTestGenerator;
