import React, { useEffect, useMemo, useState } from 'react';
import { Mic, Play, Square, Trash2, Volume2 } from 'lucide-react';
import { audioService } from '../../services/audioService';

type VoiceClip = { id: string; phrase: string; speaker: string; language: string; blob: Blob; createdAt: number };
const DB_NAME = 'brightsteps-comfort-voice';
const STORE = 'clips';
const LANGUAGES = [
  { code: 'te-IN', label: 'Telugu' }, { code: 'kn-IN', label: 'Kannada' },
  { code: 'ta-IN', label: 'Tamil' }, { code: 'hi-IN', label: 'Hindi' },
  { code: 'sa-IN', label: 'Sanskrit (if device supports it)' }, { code: 'en-IN', label: 'English (India)' },
];

function openClipDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function listClips(): Promise<VoiceClip[]> {
  const db = await openClipDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as VoiceClip[]);
    request.onerror = () => reject(request.error);
  });
}
async function saveClip(clip: VoiceClip) {
  const db = await openClipDb();
  return new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).put(clip);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
async function removeClip(id: string) {
  const db = await openClipDb();
  return new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export const ComfortVoicePanel: React.FC = () => {
  const [language, setLanguage] = useState(() => localStorage.getItem('bs_voice_language') || 'en-IN');
  const [voiceURI, setVoiceURI] = useState(() => localStorage.getItem('bs_voice_uri') || '');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [clips, setClips] = useState<VoiceClip[]>([]);
  const [phrase, setPhrase] = useState('You are doing great. Let us learn together!');
  const [speaker, setSpeaker] = useState('Parent');
  const [recording, setRecording] = useState(false);
  const [voicePermission, setVoicePermission] = useState(false);
  const [notice, setNotice] = useState('');
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const refresh = () => setVoices(window.speechSynthesis?.getVoices() || []);
    refresh();
    window.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
    listClips().then(setClips).catch(() => setNotice('This browser could not open local voice storage.'));
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', refresh);
  }, []);

  const languageVoices = useMemo(() => voices.filter(v => v.lang.toLowerCase().startsWith(language.slice(0, 2).toLowerCase())), [voices, language]);
  useEffect(() => {
    setAvailable(languageVoices.length > 0);
    if (voiceURI && !languageVoices.some(v => v.voiceURI === voiceURI)) setVoiceURI('');
  }, [languageVoices, voiceURI]);

  const changeLanguage = (value: string) => {
    setLanguage(value); localStorage.setItem('bs_voice_language', value);
    setVoiceURI(''); localStorage.removeItem('bs_voice_uri');
    audioService.setSpeechVoice('', value);
  };
  const changeVoice = (value: string) => {
    setVoiceURI(value); localStorage.setItem('bs_voice_uri', value);
    audioService.setSpeechVoice(value, language);
  };
  const startRecording = async () => {
    if (!voicePermission) { setNotice('Please confirm that you are the voice owner or have the voice owner’s explicit permission.'); return; }
    if (!phrase.trim()) { setNotice('Enter a short phrase before recording.'); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setNotice('Audio recording is not supported in this browser.'); return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      media.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      media.onstop = async () => {
        try {
          const clip: VoiceClip = { id: crypto.randomUUID(), phrase: phrase.trim(), speaker, language, blob: new Blob(chunks, { type: media.mimeType || 'audio/webm' }), createdAt: Date.now() };
          await saveClip(clip); setClips(await listClips()); setNotice('Recording saved on this device.');
        } catch { setNotice('Could not save this recording.'); }
        stream.getTracks().forEach(track => track.stop());
      };
      media.start(); setRecorder(media); setRecording(true); setNotice('Recording… read the phrase clearly.');
    } catch { setNotice('Microphone permission was not granted.'); }
  };
  const stopRecording = () => { recorder?.stop(); setRecorder(null); setRecording(false); };
  const playClip = (clip: VoiceClip) => {
    const url = URL.createObjectURL(clip.blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    audio.onerror = () => URL.revokeObjectURL(url);
    void audio.play();
  };
  const speakPreview = () => audioService.speak('Hello! Let us learn together. You are doing well.', { force: true });

  return (
    <section className="rounded-2xl border-2 border-sky-100 bg-sky-50/60 p-4 space-y-4" aria-labelledby="comfort-voice-title">
      <div>
        <h3 id="comfort-voice-title" className="text-lg font-extrabold text-slate-900">My Comfort Voice</h3>
        <p className="text-sm text-slate-600">Choose a familiar-sounding device voice or save a parent's or teacher's recorded phrases.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm font-bold text-slate-700">Lesson language
          <select value={language} onChange={e => changeLanguage(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3">
            {LANGUAGES.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold text-slate-700">Available device voice
          <select value={voiceURI} onChange={e => changeVoice(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3">
            <option value="">Default voice</option>
            {languageVoices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={speakPreview} className="touch-target rounded-xl bg-sky-700 px-4 py-2.5 text-white font-bold flex items-center gap-2"><Volume2 size={18}/> Preview voice</button>
        {!available && <p className="text-xs text-amber-800" role="status">No {LANGUAGES.find(x => x.code === language)?.label} speech voice was found on this device. Captions remain available; install a system voice or choose another language.</p>}
      </div>
      <div className="border-t border-sky-100 pt-4 space-y-3">
        <h4 className="font-extrabold text-slate-900">Record a familiar phrase</h4>
        <p className="text-xs text-slate-600">A parent or teacher can record short, specific instructions or encouragement. The student can replay the exact recording; it does not clone the voice or speak new sentences.</p>
        <label className="block text-sm font-bold text-slate-700">Phrase to read
          <textarea value={phrase} onChange={e => setPhrase(e.target.value)} rows={2} maxLength={240} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" />
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 cursor-pointer">
          <input type="checkbox" checked={voicePermission} onChange={e => setVoicePermission(e.target.checked)} className="mt-1 h-5 w-5 accent-sky-700" />
          <span>I am recording my own voice, or I have the voice owner’s explicit permission. I understand this recording is saved on this device.</span>
        </label>
        <label className="block text-sm font-bold text-slate-700">Recorded by
          <select value={speaker} onChange={e => setSpeaker(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3">
            <option>Parent</option><option>Teacher</option><option>Caregiver</option>
          </select>
        </label>
        <button type="button" onClick={recording ? stopRecording : () => void startRecording()} className={`touch-target rounded-xl px-4 py-2.5 font-bold flex items-center gap-2 ${recording ? 'bg-rose-600 text-white' : 'bg-white border border-slate-300 text-slate-800'}`}>
          {recording ? <><Square size={17}/> Stop & save</> : <><Mic size={17}/> Start recording</>}
        </button>
        {notice && <p className="text-sm text-slate-700" role="status">{notice}</p>}
        <div className="space-y-2">
          {clips.map(clip => <div key={clip.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 p-3">
            <div className="min-w-0"><p className="font-bold text-sm">{clip.speaker} • {LANGUAGES.find(x => x.code === clip.language)?.label || clip.language}</p><p className="text-xs text-slate-600 break-words">{clip.phrase}</p></div>
            <div className="flex gap-2"><button type="button" onClick={() => playClip(clip)} className="p-2 rounded-lg bg-sky-100 text-sky-900" aria-label="Play recording"><Play size={17}/></button><button type="button" onClick={() => void removeClip(clip.id).then(() => listClips()).then(setClips)} className="p-2 rounded-lg bg-rose-50 text-rose-800" aria-label="Delete recording"><Trash2 size={17}/></button></div>
          </div>)}
          {clips.length === 0 && <p className="text-xs text-slate-500">No familiar voice recordings saved yet.</p>}
        </div>
        <p className="text-xs text-amber-800 bg-amber-50 rounded-xl p-3">Privacy note: recordings stay in this browser on this device in this first version. They are not uploaded, shared between devices, or used to train an AI model. Delete a recording here when it is no longer needed. Do not record a child or another person without their appropriate permission.</p>
      </div>
      <div className="border-t border-sky-100 pt-4 space-y-1">
        <h4 className="font-extrabold text-slate-900">Optional AI voice clone</h4>
        <p className="text-sm text-slate-600">Not connected yet. A voice owner must create and verify their own clone with the provider, then share it securely. BrightSteps must connect through a protected server function; never put a provider API key in browser code. Standard multilingual speech remains available without cloning.</p>
      </div>
    </section>
  );
};
