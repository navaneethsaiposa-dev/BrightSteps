import React, { useEffect, useMemo, useState } from 'react';
import { Mic, Play, Square, Trash2, Volume2, Upload, WandSparkles } from 'lucide-react';
import { audioService } from '../../services/audioService';
import { supabase } from '../../lib/supabase';
import { translateBatch } from '../../services/translationService';
import { speakWithCloud } from '../../services/speechService';

type VoiceClip = { id: string; phrase: string; speaker: string; language: string; blob: Blob; createdAt: number };
type VoiceClone = { voice_id: string; voice_name: string; created_at: string };
const DB_NAME = 'brightsteps-comfort-voice';
const STORE = 'clips';
const LANGUAGES = [
  { code: 'te-IN', label: 'Telugu' }, { code: 'kn-IN', label: 'Kannada' },
  { code: 'ta-IN', label: 'Tamil' }, { code: 'hi-IN', label: 'Hindi' },
  { code: 'sa-IN', label: 'Sanskrit (device voice support varies)' }, { code: 'en-IN', label: 'English (India)' },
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
  const [clones, setClones] = useState<VoiceClone[]>([]);
  const [phrase, setPhrase] = useState('You are doing great. Let us learn together!');
  const [speaker, setSpeaker] = useState('Parent');
  const [recording, setRecording] = useState(false);
  const [voicePermission, setVoicePermission] = useState(false);
  const [cloneConsent, setCloneConsent] = useState(false);
  const [cloneFile, setCloneFile] = useState<File | null>(null);
  const [cloneName, setCloneName] = useState('');
  const [cloneBusy, setCloneBusy] = useState(false);
  const [speechText, setSpeechText] = useState('Hello! Let us learn together. You are doing well.');
  const [notice, setNotice] = useState('');
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
  const [available, setAvailable] = useState(false);

  const refreshClones = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('brightsteps_voice_clones')
      .select('voice_id, voice_name, created_at').order('created_at', { ascending: false });
    if (error) throw error;
    setClones((data || []) as VoiceClone[]);
  };

  useEffect(() => {
    const refresh = () => setVoices(window.speechSynthesis?.getVoices() || []);
    refresh();
    window.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
    listClips().then(setClips).catch(() => setNotice('This browser could not open local voice storage.'));
    refreshClones().catch(() => setNotice('Sign in to BrightSteps to manage AI voice clones.'));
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
  const speakPreview = async () => {
    const sourceText = phrase.trim() || 'Hello! Let us learn together. You are doing well.';
    const targetLanguage = language.slice(0, 2);
    try {
      const [translated] = await translateBatch([sourceText], targetLanguage);
      const speechText = translated || sourceText;
      if (['te', 'kn', 'ta', 'hi'].includes(targetLanguage)) {
        if (await speakWithCloud(speechText, targetLanguage)) {
          setNotice('BrightSteps cloud voice is playing.');
          return;
        }
      }
      audioService.setSpeechVoice(voiceURI, language);
      audioService.speak(speechText, { force: true });
      setNotice('Playing the available device voice.');
    } catch (error) {
      audioService.setSpeechVoice(voiceURI, language);
      audioService.speak(sourceText, { force: true });
      setNotice(error instanceof Error ? error.message : 'Cloud voice is unavailable; trying the device voice.');
    }
  };

  const createClone = async () => {
    if (!supabase) { setNotice('BrightSteps sign-in is required for AI voice cloning.'); return; }
    if (!cloneConsent) { setNotice('The adult voice owner must confirm permission before upload.'); return; }
    if (!cloneName.trim()) { setNotice('Enter a name for this voice.'); return; }
    if (!cloneFile || !cloneFile.type.startsWith('audio/')) { setNotice('Choose an audio recording file.'); return; }
    if (cloneFile.size > 5 * 1024 * 1024) { setNotice('Choose an audio file smaller than 5 MB.'); return; }
    setCloneBusy(true); setNotice('Uploading the authorized voice sample to ElevenLabs…');
    try {
      const body = new FormData();
      body.append('action', 'clone');
      body.append('voiceOwnerConsent', 'true');
      body.append('voiceName', cloneName.trim());
      body.append('audio', cloneFile, cloneFile.name);
      const { data, error } = await supabase.functions.invoke('brightsteps-voice', { body });
      if (error) throw error;
      if (data?.error) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
      await refreshClones();
      setCloneName(''); setCloneFile(null); setCloneConsent(false);
      const input = document.getElementById('brightsteps-voice-file') as HTMLInputElement | null;
      if (input) input.value = '';
      setNotice(data?.requiresVerification ? 'Voice created, but ElevenLabs requires verification before it can be used.' : 'Your AI voice was created successfully.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not create the AI voice. Please try again.');
    } finally { setCloneBusy(false); }
  };

  const generateSpeech = async (voiceId: string) => {
    if (!supabase) { setNotice('Sign in to BrightSteps to generate speech with your saved voice.'); return; }
    if (!speechText.trim()) { setNotice('Enter a sentence to speak.'); return; }
    if (language.startsWith('sa')) { setNotice('Sanskrit is not currently supported by the selected ElevenLabs speech model. Use the device voice instead.'); return; }
    setCloneBusy(true); setNotice('Generating speech…');
    try {
      const body = new FormData();
      body.append('action', 'speak'); body.append('voiceOwnerConsent', 'true');
      body.append('voiceId', voiceId); body.append('text', speechText.trim()); body.append('languageCode', language.slice(0, 2));
      const { data, error } = await supabase.functions.invoke('brightsteps-voice', { body });
      if (error) throw error;
      if (data?.error) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: data.contentType || 'audio/mpeg' }));
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.onerror = () => { URL.revokeObjectURL(url); setNotice('The generated audio could not be played.'); };
      await audio.play();
      setNotice('Speech generated and playing.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Speech generation failed. Please try again.');
    } finally { setCloneBusy(false); }
  };

  const deleteClone = async (clone: VoiceClone) => {
    if (!supabase) return;
    if (!window.confirm(`Permanently delete the AI voice “${clone.voice_name}”? This cannot be undone.`)) return;
    setCloneBusy(true); setNotice('Deleting AI voice…');
    try {
      const body = new FormData();
      body.append('action', 'delete'); body.append('voiceOwnerConsent', 'true'); body.append('voiceId', clone.voice_id);
      const { data, error } = await supabase.functions.invoke('brightsteps-voice', { body });
      if (error) throw error;
      if (data?.error) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
      await refreshClones(); setNotice('AI voice deleted.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete this voice.');
    } finally { setCloneBusy(false); }
  };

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
        {!available && <p className="text-xs text-amber-800" role="status">No {LANGUAGES.find(x => x.code === language)?.label} speech voice was found on this device. BrightSteps cloud speech will be used when configured; otherwise install this language's system voice.</p>}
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
        <div className="space-y-2">
          {clips.map(clip => <div key={clip.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 p-3">
            <div className="min-w-0"><p className="font-bold text-sm">{clip.speaker} • {LANGUAGES.find(x => x.code === clip.language)?.label || clip.language}</p><p className="text-xs text-slate-600 break-words">{clip.phrase}</p></div>
            <div className="flex gap-2"><button type="button" onClick={() => playClip(clip)} className="p-2 rounded-lg bg-sky-100 text-sky-900" aria-label="Play recording"><Play size={17}/></button><button type="button" onClick={() => void removeClip(clip.id).then(() => listClips()).then(setClips)} className="p-2 rounded-lg bg-rose-50 text-rose-800" aria-label="Delete recording"><Trash2 size={17}/></button></div>
          </div>)}
          {clips.length === 0 && <p className="text-xs text-slate-500">No familiar voice recordings saved yet.</p>}
        </div>
        <p className="text-xs text-amber-800 bg-amber-50 rounded-xl p-3">Privacy note: these short phrase recordings stay in this browser on this device. They are not uploaded, shared between devices, or used to train an AI model. Delete a recording here when it is no longer needed.</p>
      </div>
      <div className="border-t border-sky-100 pt-4 space-y-3">
        <div><h4 className="font-extrabold text-slate-900 flex items-center gap-2"><WandSparkles size={18}/> AI Comfort Voice</h4><p className="text-sm text-slate-600">Create an Instant Voice Clone from an adult parent's or teacher's recording, then generate new spoken sentences with that voice.</p></div>
        <label className="block text-sm font-bold text-slate-700">Voice name
          <input value={cloneName} onChange={e => setCloneName(e.target.value)} maxLength={60} placeholder="e.g. Mom's learning voice" className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" />
        </label>
        <label className="block text-sm font-bold text-slate-700">Adult voice sample (audio file, up to 5 MB)
          <input id="brightsteps-voice-file" type="file" accept="audio/*" onChange={e => setCloneFile(e.target.files?.[0] || null)} className="mt-1 block w-full rounded-xl border border-slate-300 bg-white p-3 text-sm" />
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 cursor-pointer">
          <input type="checkbox" checked={cloneConsent} onChange={e => setCloneConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-sky-700" />
          <span>I am the adult voice owner and I authorize BrightSteps to upload this recording to ElevenLabs to create and use my voice clone. I understand ElevenLabs processes and stores the voice according to its terms. I will not upload a child's voice or anyone's voice without their explicit permission.</span>
        </label>
        <button type="button" disabled={cloneBusy} onClick={() => void createClone()} className="touch-target rounded-xl bg-indigo-700 px-4 py-2.5 text-white font-bold flex items-center gap-2 disabled:opacity-50"><Upload size={17}/> {cloneBusy ? 'Please wait…' : 'Create AI voice'}</button>
        {clones.length > 0 && <div className="space-y-3">
          <h5 className="font-bold text-slate-800">Your saved AI voices</h5>
          <label className="block text-sm font-bold text-slate-700">Text to speak
            <textarea value={speechText} onChange={e => setSpeechText(e.target.value)} rows={2} maxLength={1200} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3" />
          </label>
          {clones.map(clone => <div key={clone.voice_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div><p className="font-bold text-sm">{clone.voice_name}</p><p className="text-xs text-slate-500">Created {new Date(clone.created_at).toLocaleDateString()}</p></div>
            <div className="flex gap-2"><button type="button" disabled={cloneBusy} onClick={() => void generateSpeech(clone.voice_id)} className="rounded-lg bg-sky-100 px-3 py-2 text-sm font-bold text-sky-900 disabled:opacity-50"><Volume2 size={16} className="inline mr-1"/>Speak</button><button type="button" disabled={cloneBusy} onClick={() => void deleteClone(clone)} className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-bold text-rose-800 disabled:opacity-50"><Trash2 size={16} className="inline mr-1"/>Delete</button></div>
          </div>)}
        </div>}
        <p className="text-xs text-amber-800 bg-amber-50 rounded-xl p-3">AI voice samples are uploaded to ElevenLabs for cloning. Your cloned voice ID is saved privately to your BrightSteps account. The selected ElevenLabs model supports English, Hindi, Kannada, Tamil and Telugu among BrightSteps languages; Sanskrit is not currently supported by this AI voice route. A device's built-in voice remains the fallback.</p>
      </div>
      {notice && <p className="text-sm text-slate-700" role="status" aria-live="polite">{notice}</p>}
    </section>
  );
};
