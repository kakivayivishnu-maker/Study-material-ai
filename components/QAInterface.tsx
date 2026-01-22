import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, Message } from '../types';
import { getGeminiResponse, generateTTS, GeminiResult, searchVideos, VideoResult } from '../services/geminiService';

declare var renderMathInElement: any;

interface QAInterfaceProps {
  profile: UserProfile;
  initialQuery?: string;
}

interface ExtendedMessage extends Message {
  sources?: { title: string; uri: string }[];
  suggestedVideos?: VideoResult[];
}

const playPCMAudio = async (base64Data: string) => {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const binary = atob(base64Data);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    
    const dataInt16 = new Int16Array(bytes.buffer);
    const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < dataInt16.length; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }
    
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
  } catch (err) {
    console.error("Audio playback error:", err);
  }
};

const MathContent: React.FC<{ content: string; className?: string }> = ({ content, className = "" }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    setRenderError(false);
    const render = () => {
      if (containerRef.current && typeof renderMathInElement !== 'undefined') {
        try {
          renderMathInElement(containerRef.current, {
            delimiters: [
              { left: '$$', right: '$$', display: true },
              { left: '$', right: '$', display: false },
              { left: '\\(', right: '\\)', display: false },
              { left: '\\[', right: '\\]', display: true },
            ],
            throwOnError: true,
            errorColor: '#ef4444',
          });
        } catch (e) {
          console.warn("KaTeX rendering deferred or failed:", e);
          setRenderError(true);
        }
      }
    };

    const timer = setTimeout(render, 50);
    return () => clearTimeout(timer);
  }, [content]);

  return (
    <div className="relative">
      {renderError && (
        <div className="mb-4 p-4 bg-amber-50 border border-amber-100 rounded-2xl text-amber-800 text-sm flex items-start gap-3 animate-fadeIn no-print">
          <svg className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <p className="font-bold">Formula Display Notice</p>
            <p className="opacity-80">This expression might be too complex or formatted incorrectly. Raw output is shown below.</p>
          </div>
        </div>
      )}
      <div 
        ref={containerRef} 
        className={`${className} academic-content ${renderError ? 'font-mono text-sm bg-slate-50 p-4 rounded-xl overflow-x-auto' : ''}`}
      >
        {content}
      </div>
    </div>
  );
};

const QAInterface: React.FC<QAInterfaceProps> = ({ profile, initialQuery }) => {
  const [messages, setMessages] = useState<ExtendedMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isPlayingTTS, setIsPlayingTTS] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialQuery) handleSend(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isTyping]);

  const handleSend = async (textOverride?: string) => {
    const text = textOverride || inputValue;
    if (!text.trim()) return;

    const userMsg: ExtendedMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    try {
      const isVideoRequested = text.toLowerCase().includes('video') || text.toLowerCase().includes('watch');
      
      const responsePromise = getGeminiResponse(text, profile, undefined, true);
      
      let videoPromise: Promise<VideoResult[]> | null = null;
      if (isVideoRequested) {
        // Extract a clean topic for video search
        videoPromise = searchVideos(text, 'English', profile);
      }

      const [result, suggestedVideos] = await Promise.all([
        responsePromise,
        videoPromise || Promise.resolve([])
      ]);

      const botMsg: ExtendedMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result.text,
        timestamp: new Date(),
        sources: result.sources,
        suggestedVideos: suggestedVideos.length > 0 ? suggestedVideos : undefined
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsTyping(false);
    }
  };

  const handleListen = async (text: string, msgId: string) => {
    if (isPlayingTTS === msgId) return;
    setIsPlayingTTS(msgId);
    try {
      const audioData = await generateTTS(text);
      if (audioData) await playPCMAudio(audioData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsPlayingTTS(null);
    }
  };

  const renderSnippet = (msg: ExtendedMessage) => {
    const sections = msg.content.split(/### /);
    const summary = sections[0].trim();
    const steps = sections.slice(1);

    return (
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-xl overflow-hidden animate-fadeIn max-w-4xl mx-auto mb-12 academic-snippet">
        <div className="bg-slate-50/50 px-8 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-[10px] text-white font-black">AI</div>
            <span className="text-xs font-black text-slate-500 uppercase tracking-[0.2em]">StudyMate Overview</span>
          </div>
          <button 
            onClick={() => handleListen(msg.content, msg.id)}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold transition-all shadow-sm ${isPlayingTTS === msg.id ? 'bg-blue-600 text-white shadow-blue-200' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}
          >
            {isPlayingTTS === msg.id ? (
              <><span className="listen-pulse bg-white"></span> Speaking...</>
            ) : (
              <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/></svg> Listen</>
            )}
          </button>
        </div>

        <div className="p-8 md:p-12 space-y-12">
          {summary && (
            <div className="text-xl md:text-2xl text-slate-800 leading-relaxed font-medium">
              <MathContent content={summary} />
            </div>
          )}

          <div className="space-y-10">
            {steps.map((step, i) => {
              const [title, ...rest] = step.split('\n');
              const content = rest.join('\n').trim();
              return (
                <div key={i} className="group animate-fadeIn" style={{ animationDelay: `${i * 0.1}s` }}>
                  <h4 className="text-[13px] font-black text-blue-600 uppercase tracking-[0.15em] mb-5 flex items-center gap-3">
                    <span className="w-2 h-2 bg-blue-600 rounded-full shadow-sm"></span>
                    {title}
                  </h4>
                  <div className="pl-6 border-l-4 border-slate-50 group-hover:border-blue-100 transition-colors">
                    <MathContent content={content} className="text-slate-600 text-lg md:text-xl leading-loose prose max-w-none" />
                  </div>
                </div>
              );
            })}
          </div>

          {msg.suggestedVideos && (
            <div className="pt-12 border-t border-slate-100">
               <p className="text-[10px] font-black text-red-600 uppercase tracking-[0.2em] mb-6 flex items-center gap-2">
                 <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/></svg>
                 Top Suggested Video Lessons
               </p>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 {msg.suggestedVideos.slice(0, 2).map((vid, idx) => (
                   <div key={idx} className="bg-slate-50 rounded-3xl overflow-hidden border border-slate-100 flex flex-col">
                      <div className="aspect-video relative">
                        <iframe 
                          src={`https://www.youtube.com/embed/${vid.videoId}`}
                          title={vid.title}
                          className="absolute inset-0 w-full h-full"
                          allowFullScreen
                        />
                      </div>
                      <div className="p-4">
                        <h5 className="text-sm font-bold text-slate-800 line-clamp-2">{vid.title}</h5>
                      </div>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {msg.sources && (
            <div className="pt-12 border-t border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Sources and Resources</p>
              <div className="flex flex-wrap gap-4">
                {msg.sources.map((src, i) => (
                  <a key={i} href={src.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 bg-slate-50 hover:bg-white border border-slate-100 hover:border-blue-200 rounded-2xl transition-all group shadow-sm hover:shadow-md">
                    <div className="w-5 h-5 bg-white rounded-md flex items-center justify-center shadow-sm overflow-hidden">
                      <img src={`https://www.google.com/s2/favicons?domain=${new URL(src.uri).hostname}&sz=32`} className="w-3.5 h-3.5" alt="" />
                    </div>
                    <span className="text-xs font-bold text-slate-700 group-hover:text-blue-700 truncate max-w-[180px]">{src.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] md:h-[calc(100vh-160px)]">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-8 space-y-12">
        {messages.length === 0 && (
          <div className="max-w-2xl mx-auto text-center py-20">
            <h3 className="text-4xl font-bold text-slate-900 mb-4 font-poppins tracking-tight">How can I help you today?</h3>
            <p className="text-slate-500 mb-12 text-lg">Ask any question from your {profile.board} syllabus.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {['Explain Photosynthesis with video', 'What are Newton\'s Laws? (Video)', 'Solve x^2 - 4x + 4 = 0', 'Coordinate Geometry basics'].map(q => (
                <button key={q} onClick={() => handleSend(q)} className="p-5 bg-white border border-slate-200 rounded-2xl text-left text-base font-bold text-slate-700 hover:border-blue-500 hover:bg-blue-50 transition-all shadow-sm">
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className="animate-fadeIn">
            {msg.role === 'user' ? (
              <div className="max-w-2xl mx-auto mb-10 text-right">
                <div className="inline-block px-8 py-5 bg-slate-900 text-white rounded-[2.5rem] rounded-tr-none shadow-xl font-bold text-lg">
                  {msg.content}
                </div>
              </div>
            ) : renderSnippet(msg)}
          </div>
        ))}
        
        {isTyping && (
          <div className="max-w-4xl mx-auto flex justify-start pl-8 mb-10">
            <div className="flex items-center gap-4 text-slate-400">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce [animation-delay:0.4s]"></div>
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.2em] animate-pulse">Consulting educational database...</span>
            </div>
          </div>
        )}
      </div>

      <div className="p-6 bg-white/80 backdrop-blur-xl border-t border-slate-100">
        <div className="max-w-4xl mx-auto flex items-center gap-4 p-2 bg-slate-100/50 rounded-[2.5rem] border border-slate-200 focus-within:bg-white focus-within:ring-8 focus-within:ring-blue-50 focus-within:border-blue-200 transition-all shadow-sm">
          <input 
            type="text" 
            placeholder="Ask about math, science... (Type 'video' for lessons)"
            className="flex-1 bg-transparent border-none outline-none px-6 py-4 text-xl font-medium text-slate-800 placeholder:text-slate-300"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          />
          <button onClick={() => handleSend()} disabled={!inputValue.trim() || isTyping} className="bg-blue-600 text-white p-5 rounded-full shadow-xl hover:bg-blue-700 transition-all disabled:opacity-50 active:scale-95">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default QAInterface;