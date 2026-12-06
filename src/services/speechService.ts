import { supabase } from '../lib/supabase';

let activeAudio: HTMLAudioElement | null = null;
let activeUrl: string | null = null;

export function stopCloudSpeech() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (activeUrl) {
    URL.revokeObjectURL(activeUrl);
    activeUrl = null;
  }
}

/** Uses the server-side Azure Speech key; the key is never sent to the browser. */
export async function speakWithCloud(text: string, language: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.functions.invoke('brightsteps-speech', {
    body: { text, language },
  });
  if (error) throw new Error(error.message || 'Cloud speech request failed.');
  if (data?.error) throw new Error(String(data.error));
  if (typeof data?.audioBase64 !== 'string' || !data.audioBase64) {
    throw new Error('Cloud speech returned no audio.');
  }

  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const blob = new Blob([bytes], { type: data.contentType || 'audio/mpeg' });
  const url = URL.createObjectURL(blob);
  stopCloudSpeech();

  const audio = new Audio(url);
  activeAudio = audio;
  activeUrl = url;
  const cleanup = () => {
    if (activeAudio === audio) activeAudio = null;
    if (activeUrl === url) activeUrl = null;
    URL.revokeObjectURL(url);
  };
  audio.onended = cleanup;
  audio.onerror = cleanup;
  try {
    await audio.play();
    return true;
  } catch (playError) {
    cleanup();
    throw playError;
  }
}
