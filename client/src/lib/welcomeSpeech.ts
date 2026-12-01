/**
 * KAVACH — Native browser welcome narration.
 * Style: Night Shift Automotive HUD Minimalism. This uses the Web Speech API
 * only after a driver-facing overlay is available, preferring familiar female
 * system voices while preserving a cross-browser system-voice fallback.
 */
import type { Language } from "@/lib/i18n";

export type WelcomeSpeechState = "idle" | "speaking" | "unavailable";

const preferredFemaleVoiceNames = [
  "google uk english female",
  "google us english",
  "microsoft zira",
  "samantha",
  "victoria",
  "ava",
  "aria",
  "female",
];

const preferredHindiVoiceNames = [
  "google hindi",
  "microsoft heera",
  "lekha",
  "hindi female",
  "female",
];

const scriptFor = (language: Language, driverName: string) => language === "hi"
  ? `कावच में आपका स्वागत है, ${driverName}। हमें खुशी है कि आप हमारे साथ हैं। सड़क पर आपकी सुरक्षा हमारी सर्वोच्च प्राथमिकता है। अब से हमारा एज एआई सिस्टम पृष्ठभूमि में खतरों की निगरानी करेगा, थकान पर नज़र रखेगा और हर यात्रा में आपकी सुरक्षा करेगा। निश्चिंत होकर चलें, कावच आपके साथ है।`
  : `Welcome aboard, ${driverName}. We are thrilled to have you with us. Your safety on the road is our absolute top priority. From this moment on, our Edge-AI system will run silently in the background, monitoring for hazards, tracking fatigue, and protecting you on every journey. Drive with complete peace of mind knowing we have always got your back. Let's make every trip a safe one.`;

function selectPreferredVoice(voices: SpeechSynthesisVoice[], language: Language) {
  const languagePrefix = language === "hi" ? "hi" : "en";
  const languageVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(languagePrefix));
  const candidates = languageVoices.length ? languageVoices : voices;
  const preference = language === "hi" ? preferredHindiVoiceNames : preferredFemaleVoiceNames;
  return candidates.find((voice) => preference.some((name) => voice.name.toLowerCase().includes(name)))
    ?? candidates[0]
    ?? null;
}

export function canSpeakWelcome() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function speakWelcome({
  driverName,
  language,
  onStart,
  onEnd,
}: {
  driverName: string;
  language: Language;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  if (!canSpeakWelcome()) return false;

  const synthesis = window.speechSynthesis;
  synthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(scriptFor(language, driverName));
  utterance.lang = language === "hi" ? "hi-IN" : "en-US";
  utterance.pitch = 1.1;
  utterance.rate = 0.95;
  utterance.volume = 1;
  const preferredVoice = selectPreferredVoice(synthesis.getVoices(), language);
  if (preferredVoice) utterance.voice = preferredVoice;
  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  synthesis.speak(utterance);
  return true;
}

export function stopWelcomeSpeech() {
  if (canSpeakWelcome()) window.speechSynthesis.cancel();
}
