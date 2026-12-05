
import React, { useEffect, useState } from "react";

const messages = [
  { language: "हिंदी शायरी", text: "मंज़िल उन्हीं को मिलती है, जिनके सपनों में जान होती है। पंखों से कुछ नहीं होता, हौसलों से उड़ान होती है।" },
  { language: "हिंदी शायरी", text: "अभी तो नापी है मुट्ठी भर ज़मीन तुमने, अभी पूरा आसमान बाकी है। हिम्मत मत हारना, तुम्हारा इम्तिहान बाकी है।" },
  { language: "हिंदी शायरी", text: "मेहनत इतनी ख़ामोशी से करो कि तुम्हारी कामयाबी शोर मचा दे।" },
  { language: "हिंदी शायरी", text: "गिरकर संभलना ही असली जीत है, मुश्किलों से लड़ना ही असली प्रीत है।" },
  { language: "हिंदी शायरी", text: "किताबों को अपना साथी बना लो, सफलता को अपनी कहानी बना लो।" },
  { language: "हिंदी शायरी", text: "जो आज पसीना बहाते हैं, वही कल इतिहास बनाते हैं।" },
  { language: "हिंदी शायरी", text: "रास्ते मुश्किल हैं तो क्या हुआ, मंज़िल भी तो शानदार होगी। मेहनत जारी रखो, एक दिन जीत तुम्हारे नाम होगी।" },
  { language: "हिंदी शायरी", text: "खुद पर विश्वास रखो, अंधेरों में भी उजाला मिलेगा। कोशिश करते रहो, एक दिन सफलता का प्याला मिलेगा।" },
  { language: "हिंदी शायरी", text: "समय की कदर करना सीख लो, समय तुम्हारी कदर करना सीख जाएगा।" },
  { language: "हिंदी शायरी", text: "छोटी-छोटी कोशिशें एक दिन बड़ी कामयाबी बन जाती हैं।" },
  { language: "हिंदी शायरी", text: "हार से मत डरना मेरे दोस्त, हार ही जीत का रास्ता दिखाती है।" },
  { language: "हिंदी शायरी", text: "सपने वो नहीं जो नींद में आते हैं, सपने वो हैं जो सोने नहीं देते।" },
  { language: "हिंदी शायरी", text: "किस्मत के भरोसे मत बैठो, अपनी मेहनत से किस्मत लिखो।" },
  { language: "हिंदी शायरी", text: "आज की मेहनत कल की पहचान बनेगी, तुम्हारी लगन ही तुम्हारी उड़ान बनेगी।" },
  { language: "हिंदी शायरी", text: "मुश्किलों से कह दो थोड़ा और ठहरें, अभी हमारे हौसलों के सफर बाकी हैं।" },
  { language: "हिंदी शायरी", text: "जो पढ़ाई से दोस्ती कर लेते हैं, वे कामयाबी से मुलाकात कर लेते हैं।" },
  { language: "हिंदी शायरी", text: "हर सुबह एक नया अवसर लाती है, मेहनत करने वालों की दुनिया बदल जाती है।" },
  { language: "हिंदी शायरी", text: "ख्वाब ऊँचे रखो और इरादे मजबूत, मेहनत से बदल दो अपनी किस्मत का रुख।" },
  { language: "हिंदी शायरी", text: "रुकना नहीं, झुकना नहीं, चाहे कितनी भी मुश्किल आए। मेहनत की राह पर चलकर, सफलता खुद चलकर आए।" },
  { language: "हिंदी शायरी", text: "तुम्हारी आज की लगन, तुम्हारे कल की शान बनेगी। बस मेहनत करते रहो, सफलता तुम्हारी पहचान बनेगी।" },

  { language: "ENGLISH QUOTE", text: "Dream big, work hard, stay focused, and make it happen." },
  { language: "ENGLISH QUOTE", text: "Your future is created by what you do today, not tomorrow." },
  { language: "ENGLISH QUOTE", text: "Small steps every day lead to big achievements." },
  { language: "ENGLISH QUOTE", text: "Believe in yourself. You are stronger than you think." },
  { language: "ENGLISH QUOTE", text: "Success begins with the decision to try." },
  { language: "ENGLISH QUOTE", text: "Don't stop when you are tired. Stop when you are done." },
  { language: "ENGLISH QUOTE", text: "Education is the most powerful tool to change your future." },
  { language: "ENGLISH QUOTE", text: "Every expert was once a beginner. Keep learning." },
  { language: "ENGLISH QUOTE", text: "Great things never come from comfort zones." },
  { language: "ENGLISH QUOTE", text: "Your only limit is the one you set in your mind." },
  { language: "ENGLISH QUOTE", text: "Be patient. Great achievements take time." },
  { language: "ENGLISH QUOTE", text: "Work hard in silence. Let your success make the noise." },
  { language: "ENGLISH QUOTE", text: "Failure is not the opposite of success; it is part of success." },
  { language: "ENGLISH QUOTE", text: "Make every day count. Your dreams are worth the effort." },
  { language: "ENGLISH QUOTE", text: "A positive mind and a determined heart can achieve wonders." }
];

function MotivationalShayari() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentMessage = messages[currentIndex];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((previous) => (previous + 1) % messages.length);
    }, 7000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="shayari-panel">
      <div className="shayari-heading">
        <span>✦ LIVE MOTIVATION ✦</span>
        <p>हर दिन नई सोच • Every Day New Inspiration</p>
      </div>

      <div className="shayari-content">
        <div className="shayari-teacher-placeholder">
          <span>RS</span>
          <small>Rahmat Sir</small>
        </div>

        <div className="shayari-message">
          <span className="shayari-language" key={currentIndex}>
            {currentMessage.language}
          </span>

          <h2 key={`quote-${currentIndex}`}>
            “{currentMessage.text}”
          </h2>

          <p>— Rahmat Sir</p>
        </div>
      </div>

      <div className="shayari-progress">
        <div
          key={currentIndex}
          className="shayari-progress-fill"
        />
      </div>

      <div className="shayari-footer">
        <span>{currentIndex + 1} / {messages.length}</span>
        <span>✨ मेहनत जारी रखो, कामयाबी तुम्हारा इंतज़ार कर रही है ✨</span>
        <span>Auto changing</span>
      </div>
    </div>
  );
}

export default MotivationalShayari;
