
const { setGlobalOptions } = require("firebase-functions");
const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");

const { initializeApp } = require("firebase-admin/app");
const {
  getFirestore,
  FieldValue
} = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();

setGlobalOptions({ maxInstances: 10 });

function getAnswerLimit(subject) {
  const name = (subject || "").toLowerCase();

  if (
    name.includes("science") ||
    name.includes("सामाजिक विज्ञान") ||
    name.includes("विज्ञान")
  ) {
    return 40;
  }

  return 50;
}

exports.submitTest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Student login zaroori hai."
    );
  }

  const studentUid = request.auth.uid;
  const { testId, answers, timeTakenSeconds, automaticallySubmitted } =
    request.data || {};

  if (
    typeof testId !== "string" ||
    !testId ||
    !answers ||
    typeof answers !== "object" ||
    Array.isArray(answers)
  ) {
    throw new HttpsError(
      "invalid-argument",
      "Test information sahi nahi hai."
    );
  }

  const testRef = db.collection("tests").doc(testId);
  const keyRef = db.collection("testAnswerKeys").doc(testId);

  const [testSnap, keySnap] = await Promise.all([
    testRef.get(),
    keyRef.get()
  ]);

  if (!testSnap.exists || !keySnap.exists) {
    throw new HttpsError(
      "not-found",
      "Test ya answer key nahi mili."
    );
  }

  const test = testSnap.data();
  const answerKey = keySnap.data();

  if (
    test.status !== "published" ||
    test.type !== "cbt" ||
    test.answerKeySeparated !== true
  ) {
    throw new HttpsError(
      "failed-precondition",
      "Ye test available nahi hai."
    );
  }

  const questions = test.questions || [];
  const correctAnswers = answerKey.answers || [];

  if (
    questions.length === 0 ||
    questions.length !== correctAnswers.length
  ) {
    throw new HttpsError(
      "failed-precondition",
      "Questions aur answer key match nahi kar rahe."
    );
  }

  const maxAnswers = getAnswerLimit(test.subject);

  const submittedEntries = Object.entries(answers).filter(
    ([index, value]) =>
      Number.isInteger(Number(index)) &&
      Number(index) >= 0 &&
      Number(index) < questions.length &&
      ["A", "B", "C", "D"].includes(
        String(value).toUpperCase()
      )
  );

  if (submittedEntries.length > maxAnswers) {
    throw new HttpsError(
      "invalid-argument",
      "Attempt limit cross ho gayi."
    );
  }

  const studentAnswers = {};

  for (const [index, value] of submittedEntries) {
    studentAnswers[index] = String(value).toUpperCase();
  }

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  const review = questions.map((question, index) => {
    const studentAnswer = studentAnswers[index] || null;
    const key = correctAnswers[index];

    const correctAnswer = String(
      key.answer || ""
    ).trim().toUpperCase();

    if (!["A", "B", "C", "D"].includes(correctAnswer)) {
      throw new HttpsError(
        "failed-precondition",
        "Answer key mein galat format hai."
      );
    }

    const isCorrect = studentAnswer === correctAnswer;

    if (!studentAnswer) {
      unansweredCount++;
    } else if (isCorrect) {
      correctCount++;
    } else {
      wrongCount++;
    }

    return {
      questionNumber: index + 1,
      question: question.question,
      options: question.options,
      studentAnswer,
      correctAnswer,
      isCorrect,
      explanation: key.explanation || ""
    };
  });

  const totalQuestions = questions.length;
  const percentage = Number(
    ((correctCount / totalQuestions) * 100).toFixed(2)
  );

  const score = correctCount;

  const safeTime = Math.max(
    0,
    Math.min(
      Number(timeTakenSeconds) || 0,
      7 * 24 * 60 * 60
    )
  );

  const attemptData = {
    testId,
    testTitle: test.title || "",
    subject: test.subject || "",
    studentUid,
    answers: studentAnswers,
    totalQuestions,
    answeredCount: correctCount + wrongCount,
    correctCount,
    wrongCount,
    unansweredCount,
    score,
    percentage,
    timeTakenSeconds: safeTime,
    automaticallySubmitted: Boolean(automaticallySubmitted),
    review,
    submittedAt: FieldValue.serverTimestamp()
  };

  const attemptRef = await db
    .collection("testAttempts")
    .add(attemptData);

  return {
    success: true,
    attemptId: attemptRef.id,
    totalQuestions,
    correctCount,
    wrongCount,
    unansweredCount,
    score,
    percentage,
    timeTakenSeconds: safeTime,
    review
  };
});
