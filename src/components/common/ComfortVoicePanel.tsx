import React, { useEffect, useMemo, useState } from 'react';
import { Mic, Play, Square, Trash2, Volume2, Upload, WandSparkles } from 'lucide-react';
import { audioService } from '../../services/audioService';
import { supabase } from '../../lib/supabase';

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
    const request = db.transaction(STORE, 'readwrite').objectStore(STOR...[truncated]