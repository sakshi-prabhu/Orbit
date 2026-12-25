"use client";
// Talking to the assistant: the microphone turns speech into text, and the
// device's own voice reads an answer out when asked to.
//
// Both are built into the browser, so they're free and have no limit in Orbit.
// Orbit never gets the sound itself, only the words. (The browser may send the
// sound to its maker to turn it into text: Chrome to Google, Safari to Apple.)
// Not every browser can listen, for example Firefox: then `canListen` is false.
import { useEffect, useRef, useState } from "react";
import { useIsBrowser } from "./useIsBrowser";

const PROBLEMS = {
  "not-allowed": "Orbit can't use the microphone. Allow it for Orbit in your browser or phone settings, then try again.",
  "service-not-allowed": "Voice typing isn't available here. Try the microphone on your phone's keyboard, or type instead.",
  "language-not-supported": "Voice typing doesn't work in your device's language here. Please type instead.",
  "audio-capture": "No microphone was found.",
  network: "Voice typing needs the internet and couldn't reach it. Please try again.",
};
const NOT_HEARD = "I didn't hear anything. Tap the microphone and try again.";

export function useVoice() {
  const isBrowser = useIsBrowser();
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(null); // the id of what is being read, or null
  const [problem, setProblem] = useState(null); // text to show, or null
  const recognition = useRef(null); // the running one, or null
  const utterances = useRef([]); // what is being read; Chrome can stop halfway if nothing holds on to these

  // Leaving the page turns off the microphone and the voice.
  useEffect(
    () => () => {
      const running = recognition.current;
      recognition.current = null;
      running?.abort();
      utterances.current = [];
      window.speechSynthesis?.cancel();
    },
    []
  );

  // Call this from a tap. onWords(text): the words so far, while speaking.
  // onDone(text): everything that was said, once the user goes quiet or calls finish().
  function listen({ onWords, onDone }) {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition || recognition.current) return;
    stopSpeaking(); // or the microphone would hear the answer
    setProblem(null);

    const mic = new Recognition();
    mic.lang = navigator.language;
    mic.interimResults = true;
    let heard = "";
    let failed = null;
    // After cancel(), late events from this microphone must not do anything.
    const current = () => recognition.current === mic;
    mic.onresult = (e) => {
      if (!current()) return;
      heard = Array.from(e.results, (result) => result[0].transcript).join(" ").replace(/\s+/g, " ").trim();
      onWords(heard);
    };
    mic.onerror = (e) => (failed = PROBLEMS[e.error] ?? NOT_HEARD);
    mic.onend = () => {
      if (!current()) return;
      recognition.current = null;
      setListening(false);
      if (heard && !failed) onDone(heard);
      else setProblem(failed ?? NOT_HEARD);
    };

    recognition.current = mic;
    setListening(true);
    mic.start();
  }

  // Stops listening and uses what was said.
  const finish = () => recognition.current?.stop();

  // Stops listening and throws away what was said.
  function cancel() {
    const mic = recognition.current;
    recognition.current = null;
    mic?.abort();
    setListening(false);
    setProblem(null);
  }

  // Reads the text out, instead of anything being read now. id: any value that tells
  // the caller which text it is; `speaking` has it until the end.
  function speak(text, id) {
    const voice = window.speechSynthesis;
    // Sentence by sentence: Chrome goes silent partway through a long text.
    const parts = toSpeech(text).match(/[^.!?\n]+(?:[.!?]+(?!\s|$)[^.!?\n]+)*[.!?]*/g)?.filter((part) => /[\p{L}\p{N}]/u.test(part));
    if (!voice || !parts) return;
    voice.cancel();
    const queue = parts.map((part) => {
      const utterance = new SpeechSynthesisUtterance(part.trim());
      utterance.lang = navigator.language;
      return utterance;
    });
    utterances.current = queue;
    const ended = () => utterances.current === queue && setSpeaking(null);
    queue.at(-1).onend = ended;
    for (const utterance of queue) utterance.onerror = ended;
    setSpeaking(id);
    for (const utterance of queue) voice.speak(utterance);
  }

  function stopSpeaking() {
    utterances.current = [];
    window.speechSynthesis?.cancel();
    setSpeaking(null);
  }

  const canListen = isBrowser && Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);
  const canSpeak = isBrowser && Boolean(window.speechSynthesis);
  return { canListen, canSpeak, listening, speaking, problem, listen, finish, cancel, speak, stopSpeaking };
}

// Leaves out what sounds odd when read aloud: stars, list dashes and emoji.
const toSpeech = (text) =>
  text
    .replaceAll("*", "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, "");
