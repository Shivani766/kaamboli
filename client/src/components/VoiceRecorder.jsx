import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Mic, MicOff, Trash2, WandSparkles } from 'lucide-react';

const SpeechRecognition = typeof window !== 'undefined'
  ? window.SpeechRecognition || window.webkitSpeechRecognition
  : null;

export default function VoiceRecorder({ transcript, setTranscript, onParse, busy }) {
  const [language, setLanguage] = useState('en-IN');
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [interim, setInterim] = useState('');
  const [micMessage, setMicMessage] = useState('');
  const recognitionRef = useRef(null);
  const startingRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const transcriptRef = useRef(transcript);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => () => {
    stopRequestedRef.current = true;
    startingRef.current = false;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }
  }, []);

  function stopListening() {
    stopRequestedRef.current = true;
    startingRef.current = false;
    const recognition = recognitionRef.current;
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        recognitionRef.current = null;
        setListening(false);
        setStarting(false);
      }
    } else {
      setListening(false);
      setStarting(false);
    }
  }

  function startListening() {
    setMicMessage('');
    if (!SpeechRecognition) {
      setMicMessage('Speech recognition is not supported in this browser. Type your command below or use Chrome.');
      return;
    }
    if (startingRef.current || recognitionRef.current) return;
    if (!window.isSecureContext && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      setMicMessage('Microphone access requires HTTPS. Open this site using a secure connection.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    startingRef.current = true;
    stopRequestedRef.current = false;
    setStarting(true);
    setInterim('');

    recognition.onstart = () => {
      startingRef.current = false;
      setStarting(false);
      setListening(true);
      setMicMessage('');
    };
    recognition.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript?.trim();
        if (!text) continue;
        if (result.isFinal) finalText += `${finalText ? ' ' : ''}${text}`;
        else interimText += `${interimText ? ' ' : ''}${text}`;
      }
      if (finalText) {
        const current = transcriptRef.current.trim();
        const updated = current ? `${current} ${finalText}` : finalText;
        transcriptRef.current = updated;
        setTranscript(updated);
      }
      setInterim(interimText);
    };
    recognition.onerror = (event) => {
      startingRef.current = false;
      setStarting(false);
      setInterim('');
      const messages = {
        'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings, then try again.',
        'service-not-allowed': 'The browser speech service is blocked. Check browser permissions or type your command instead.',
        'audio-capture': 'No microphone was found. Connect a microphone or type your command instead.',
        'network': 'Speech recognition needs a network connection in this browser. You can still type your command.',
        'no-speech': 'No speech was detected. Try again closer to the microphone.',
        'language-not-supported': `Speech recognition does not support ${language}. Choose another language.`,
        'aborted': stopRequestedRef.current ? '' : 'Speech recognition stopped unexpectedly. Please try again.'
      };
      setMicMessage(messages[event.error] || `Speech recognition error: ${event.error || 'unknown error'}.`);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      startingRef.current = false;
      setStarting(false);
      setListening(false);
      setInterim('');
      if (!stopRequestedRef.current && !transcriptRef.current.trim()) {
        setMicMessage((current) => current || 'Listening ended without transcription. Check microphone permission and try again.');
      }
    };
    try {
      recognition.start();
    } catch (error) {
      recognitionRef.current = null;
      startingRef.current = false;
      setStarting(false);
      setListening(false);
      setMicMessage(error.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow microphone access in your browser settings.'
        : `Could not start speech recognition: ${error.message || 'please try again'}.`);
    }
  }

  function clearTranscript() {
    transcriptRef.current = '';
    setTranscript('');
    setInterim('');
    setMicMessage('');
  }

  function useExample(text) {
    if (listening || starting) stopListening();
    transcriptRef.current = text;
    setTranscript(text);
    setInterim('');
    setMicMessage('');
  }

  const status = busy ? 'Processing your command…'
    : listening ? 'Listening… speak clearly'
      : starting ? 'Requesting microphone access…'
        : 'Ready to listen or type';

  return (
    <div className="panel-card space-y-5">
      <div>
        <p className="text-xs font-black uppercase tracking-[.15em] text-amber-700">Voice assistant</p>
        <h2 className="mt-1 text-2xl font-black text-ink">Speak naturally. Review before saving.</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Use Hindi, Hinglish, or English. Nothing is saved until you review and confirm the parsed entries.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700">
          Recognition language
          <select aria-label="Recognition language" value={language} disabled={listening || starting} onChange={(event) => setLanguage(event.target.value)} className="bg-transparent font-extrabold text-ink outline-none">
            <option value="en-IN">English (India) / Hinglish</option>
            <option value="hi-IN">Hindi</option>
          </select>
        </label>
        {!listening && !starting ? (
          <button type="button" onClick={startListening} disabled={busy} className="touch-button min-h-14 gap-3 rounded-xl bg-safety px-6 text-base font-black text-ink hover:bg-amber-400 disabled:opacity-50">
            <Mic size={22} /> Tap &amp; Speak
          </button>
        ) : (
          <button type="button" onClick={stopListening} className="touch-button min-h-14 gap-3 rounded-xl bg-rose-700 px-6 text-base font-black text-white hover:bg-rose-800">
            <MicOff size={21} /> Stop Listening
          </button>
        )}
        {listening && <span className="inline-flex items-center gap-2 text-sm font-extrabold text-rose-700"><span className="h-3 w-3 animate-pulse rounded-full bg-rose-600" />Recording</span>}
      </div>

      <p role="status" aria-live="polite" className={`text-sm font-bold ${listening ? 'text-rose-700' : 'text-slate-600'}`}>{status}</p>
      {micMessage && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-950">{micMessage}</p>}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-black text-ink">Try a sample command</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            'Aaj Ramesh aur Suresh full day aaye, Mohan ko 500 rupaye advance diya aur 20 cement bags aur 2 trolley sand aayi.',
            'Aaj Mohan half day aaya.',
            'Aaj ki report dikhao'
          ].map((example) => <button key={example} type="button" onClick={() => useExample(example)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs font-bold text-slate-700 hover:border-amber-500">{example.length > 58 ? `${example.slice(0, 58)}…` : example}</button>)}
        </div>
      </div>

      <div>
        <label htmlFor="voice-transcript" className="mb-2 block text-sm font-extrabold text-slate-800">Command transcript</label>
        <textarea id="voice-transcript" rows={5} value={transcript} onChange={(event) => { transcriptRef.current = event.target.value; setTranscript(event.target.value); }} placeholder="Example: Aaj Ramesh aur Suresh full day aaye, Mohan ko 500 rupaye advance diya aur 20 cement bags aaye." className="w-full rounded-xl border border-slate-300 bg-white p-4 text-base font-semibold leading-7 text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200" />
        {interim && <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-sm italic text-slate-600" aria-live="polite">Hearing: {interim}</p>}
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={clearTranscript} disabled={!transcript && !interim} className="touch-button min-h-12 gap-2 rounded-xl border border-slate-300 bg-white px-4 font-extrabold text-slate-700 disabled:opacity-50"><Trash2 size={17} />Clear Text</button>
        <button type="button" onClick={onParse} disabled={busy || listening || starting || !transcript.trim()} className="touch-button min-h-12 gap-2 rounded-xl bg-ink px-5 font-extrabold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? <LoaderCircle size={18} className="animate-spin" /> : <WandSparkles size={18} />}
          {busy ? 'Processing…' : listening || starting ? 'Stop listening to process' : 'Process Command'}
        </button>
      </div>
    </div>
  );
}
