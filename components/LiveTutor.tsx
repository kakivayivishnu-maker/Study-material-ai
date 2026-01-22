
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { UserProfile } from '../types';

// Utility functions for Live API as per guidelines
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

interface LiveTutorProps {
  profile: UserProfile;
}

const LiveTutor: React.FC<LiveTutorProps> = ({ profile }) => {
  const [isActive, setIsActive] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'active' | 'error'>('idle');
  const [transcriptions, setTranscriptions] = useState<{ role: 'user' | 'bot', text: string }[]>([]);
  const [currentBotTranscription, setCurrentBotTranscription] = useState('');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptionBufferRef = useRef({ user: '', bot: '' });

  const startSession = async () => {
    setStatus('connecting');
    setTranscriptions([]);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;
      inputAudioContextRef.current = inputCtx;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setStatus('active');
            setIsActive(true);
            
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for (let i = 0; i < l; i++) {
                int16[i] = inputData[i] * 32768;
              }
              const pcmBlob: Blob = {
                data: encode(new Uint8Array(int16.buffer)),
                mimeType: 'audio/pcm;rate=16000',
              };

              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Audio output
            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData && audioContextRef.current) {
              const ctx = audioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }

            // Transcriptions
            if (message.serverContent?.inputAudioTranscription) {
              const text = message.serverContent.inputAudioTranscription.text;
              transcriptionBufferRef.current.user += text;
            }
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              transcriptionBufferRef.current.bot += text;
              setCurrentBotTranscription(prev => prev + text);
            }

            if (message.serverContent?.turnComplete) {
              if (transcriptionBufferRef.current.user) {
                setTranscriptions(prev => [...prev, { role: 'user', text: transcriptionBufferRef.current.user }]);
              }
              if (transcriptionBufferRef.current.bot) {
                setTranscriptions(prev => [...prev, { role: 'bot', text: transcriptionBufferRef.current.bot }]);
              }
              transcriptionBufferRef.current = { user: '', bot: '' };
              setCurrentBotTranscription('');
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onerror: (e) => {
            console.error("Live Session Error:", e);
            setStatus('error');
          },
          onclose: () => {
            setStatus('idle');
            setIsActive(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: `You are StudyMate AI, a friendly academic tutor for a ${profile.studentClass} student in India following the ${profile.board} board. 
          Help with homework, explain concepts, and be encouraging. Keep explanations concise as this is a voice conversation.`,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        }
      });

      sessionRef.current = await sessionPromise;

    } catch (err) {
      console.error("Failed to start live session:", err);
      setStatus('error');
    }
  };

  const stopSession = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    setIsActive(false);
    setStatus('idle');
  };

  useEffect(() => {
    return () => stopSession();
  }, []);

  return (
    <div className="flex flex-col h-[calc(100vh-160px)] space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold text-slate-800 font-poppins">Live Voice Tutor</h2>
        <p className="text-slate-500">Real-time academic support for {profile.studentClass} ({profile.board})</p>
      </div>

      <div className="flex-1 bg-white rounded-[3rem] border border-slate-100 shadow-xl overflow-hidden flex flex-col relative">
        {/* Visualization area */}
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gradient-to-b from-blue-50/50 to-white">
          <div className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-500 ${isActive ? 'bg-blue-600 shadow-2xl shadow-blue-200' : 'bg-slate-100'}`}>
            {isActive && (
              <>
                <div className="absolute inset-0 rounded-full bg-blue-400 animate-ping opacity-20"></div>
                <div className="absolute -inset-4 rounded-full border-4 border-blue-100 animate-pulse opacity-40"></div>
              </>
            )}
            <svg className={`w-20 h-20 ${isActive ? 'text-white' : 'text-slate-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </div>
          
          <div className="mt-12 text-center">
            {status === 'idle' && <p className="text-slate-400 font-medium">Click start to speak with your AI Tutor</p>}
            {status === 'connecting' && <p className="text-blue-600 font-bold animate-pulse">Connecting to Tutor...</p>}
            {status === 'active' && <p className="text-emerald-500 font-bold flex items-center gap-2"><span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span> Live and Listening</p>}
            {status === 'error' && <p className="text-red-500 font-bold">Connection Error. Please check microphone permissions.</p>}
          </div>
        </div>

        {/* Transcription log */}
        <div className="h-64 border-t border-slate-50 bg-slate-50/30 p-6 overflow-y-auto space-y-4">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 sticky top-0 bg-white/0 backdrop-blur-sm py-1">Conversation Transcription</h4>
          {transcriptions.map((t, i) => (
            <div key={i} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] px-4 py-2 rounded-2xl text-sm ${t.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-slate-100 text-slate-700 rounded-tl-none shadow-sm'}`}>
                {t.text}
              </div>
            </div>
          ))}
          {currentBotTranscription && (
            <div className="flex justify-start animate-fadeIn">
              <div className="max-w-[80%] px-4 py-2 rounded-2xl text-sm bg-white border border-blue-100 text-blue-800 rounded-tl-none shadow-sm italic">
                {currentBotTranscription}
              </div>
            </div>
          )}
          {transcriptions.length === 0 && !currentBotTranscription && (
            <p className="text-slate-300 text-center text-sm italic mt-8">Your conversation will appear here...</p>
          )}
        </div>

        {/* Controls */}
        <div className="p-8 bg-white border-t border-slate-50 flex justify-center">
          {!isActive ? (
            <button 
              onClick={startSession}
              disabled={status === 'connecting'}
              className="flex items-center gap-3 px-10 py-5 bg-blue-600 hover:bg-blue-700 text-white rounded-[2rem] font-bold text-lg shadow-xl shadow-blue-200 transition-all active:scale-95 disabled:opacity-50"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>
              Start Tutor Session
            </button>
          ) : (
            <button 
              onClick={stopSession}
              className="flex items-center gap-3 px-10 py-5 bg-slate-900 hover:bg-red-600 text-white rounded-[2rem] font-bold text-lg shadow-xl shadow-slate-200 transition-all active:scale-95 group"
            >
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse group-hover:bg-white"></div>
              End Conversation
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold">1</div>
          <p className="text-xs text-slate-500">Ask any question naturally as if talking to a real teacher.</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold">2</div>
          <p className="text-xs text-slate-500">The tutor understands ${profile.board} syllabus context automatically.</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold">3</div>
          <p className="text-xs text-slate-500">You can interrupt at any time to ask for clarification.</p>
        </div>
      </div>
    </div>
  );
};

export default LiveTutor;
