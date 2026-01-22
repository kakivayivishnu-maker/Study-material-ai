
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { getGeminiResponse, generateTTS } from '../services/geminiService';
import { UserProfile } from '../types';

declare var renderMathInElement: any;

interface MathSolverProps {
  profile: UserProfile;
}

const playPCMAudio = async (base64Data: string) => {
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
};

const MathContent: React.FC<{ content: string; className?: string }> = ({ content, className = "" }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    setRenderError(false);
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
        console.error("KaTeX Error:", e);
        setRenderError(true);
      }
    }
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
            <p className="opacity-80">This mathematical expression is too complex or formatted incorrectly for the display engine. We've shown the raw text below.</p>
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

const MathSolver: React.FC<MathSolverProps> = ({ profile }) => {
  const [input, setInput] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ text: string; sources?: { title: string; uri: string }[] } | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isPlayingTTS, setIsPlayingTTS] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  const mathTools = useMemo(() => [
    { label: '√x', latex: '\\sqrt{x}' },
    { label: 'x²', latex: 'x^{2}' },
    { label: 'a/b', latex: '\\frac{a}{b}' },
    { label: 'π', latex: '\\pi' },
    { label: 'θ', latex: '\\theta' },
    { label: '∫', latex: '\\int' },
    { label: 'Σ', latex: '\\sum' },
    { label: '±', latex: '\\pm' },
    { label: '≤', latex: '\\le' },
    { label: '≥', latex: '\\ge' },
  ], []);

  const insertLatex = (latex: string) => {
    if (!textAreaRef.current) return;
    const start = textAreaRef.current.selectionStart;
    const end = textAreaRef.current.selectionEnd;
    const text = textAreaRef.current.value;
    setInput(text.substring(0, start) + latex + text.substring(end));
    setTimeout(() => {
      textAreaRef.current?.focus();
      textAreaRef.current?.setSelectionRange(start + latex.length, start + latex.length);
    }, 0);
  };

  const startCamera = async () => {
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      setIsCameraActive(false);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx?.drawImage(videoRef.current, 0, 0);
      setImage(canvasRef.current.toDataURL('image/jpeg'));
      stopCamera();
    }
  };

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject as MediaStream;
    stream?.getTracks().forEach(track => track.stop());
    setIsCameraActive(false);
  };

  const solve = async () => {
    if (!input && !image) return;
    setIsLoading(true);
    setResult(null);
    try {
      const prompt = `Solve this mathematical problem step-by-step: ${input || 'Shown in image'}. Use high-quality LaTeX. Start with a direct answer summary.`;
      const response = await getGeminiResponse(prompt, profile, image || undefined);
      setResult(response);
    } catch (err) {
      setResult({ text: "### Error\nI encountered an issue solving this. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

  const handleListen = async () => {
    if (!result || isPlayingTTS) return;
    setIsPlayingTTS(true);
    try {
      const audioData = await generateTTS(result.text);
      if (audioData) await playPCMAudio(audioData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsPlayingTTS(false);
    }
  };

  const renderGoogleStyleResult = (resultData: { text: string; sources?: { title: string; uri: string }[] }) => {
    const sections = resultData.text.split(/### /);
    const summary = sections[0].trim();
    const steps = sections.slice(1);

    return (
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-xl overflow-hidden animate-fadeIn academic-snippet">
        <div className="bg-[#f8f9fa] px-8 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-xs text-white font-bold">AI</div>
            <span className="text-sm font-bold text-slate-600 uppercase tracking-widest">Problem Solver Overview</span>
          </div>
          <button 
            onClick={handleListen}
            className={`flex items-center gap-2 px-6 py-2 rounded-full text-sm font-bold transition-all ${isPlayingTTS ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}
          >
            {isPlayingTTS ? (
              <><span className="w-2 h-2 bg-white rounded-full animate-ping"></span> Listening...</>
            ) : (
              <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/></svg> Listen</>
            )}
          </button>
        </div>

        <div className="p-8 md:p-12 space-y-10">
          {summary && (
            <div className="text-xl md:text-2xl text-slate-800 leading-relaxed font-medium mb-8">
              <MathContent content={summary} />
            </div>
          )}

          {steps.map((step, i) => {
            const [title, ...rest] = step.split('\n');
            const content = rest.join('\n').trim();
            return (
              <div key={i} className="group border-l-4 border-slate-50 pl-6 py-2 hover:border-blue-100 transition-colors">
                <h4 className="text-xs font-black text-blue-600 uppercase tracking-[0.2em] mb-4 flex items-center gap-3">
                  <span className="w-2 h-2 bg-blue-600 rounded-full"></span>
                  {title}
                </h4>
                <MathContent content={content} className="text-slate-700 text-lg md:text-xl leading-loose" />
              </div>
            );
          })}

          {resultData.sources && (
            <div className="pt-10 border-t border-slate-50">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Verified Learning Sources</p>
              <div className="flex flex-wrap gap-4">
                {resultData.sources.map((src, i) => (
                  <a key={i} href={src.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 bg-slate-50 hover:bg-white border border-slate-100 hover:border-blue-300 rounded-2xl transition-all hover:shadow-lg group">
                    <img src={`https://www.google.com/s2/favicons?domain=${new URL(src.uri).hostname}&sz=32`} className="w-5 h-5" alt="" />
                    <span className="text-xs font-bold text-slate-700 group-hover:text-blue-700">{src.title}</span>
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
    <div className="space-y-8 max-w-5xl mx-auto pb-24">
      <div className="text-center mb-10">
        <h2 className="text-4xl font-bold text-slate-900 font-poppins tracking-tight">Academic Numerical Solver</h2>
        <p className="text-slate-500 mt-3 text-lg">Step-by-step derivations for {profile.board} {profile.studentClass}</p>
      </div>

      <div className="bg-white p-3 rounded-[3rem] border border-slate-100 shadow-xl">
        <div className="p-6 md:p-8 space-y-6">
          {!isCameraActive ? (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest w-full mb-2 ml-1">Math Symbol Palette</span>
                {mathTools.map(tool => (
                  <button key={tool.latex} onClick={() => insertLatex(tool.latex)} className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:border-blue-500 hover:text-blue-600 transition-all shadow-sm">
                    {tool.label}
                  </button>
                ))}
              </div>

              <textarea 
                ref={textAreaRef}
                placeholder="Example: Solve for x: 2x^2 + 5x - 3 = 0"
                className="w-full h-48 p-8 rounded-[2.5rem] border border-slate-100 bg-slate-50/50 focus:ring-4 focus:ring-blue-100 focus:bg-white outline-none resize-none transition-all text-xl font-medium text-slate-800 placeholder:text-slate-300"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />

              {input.trim() && (
                <div className="p-8 bg-blue-50/20 border-2 border-dashed border-blue-100 rounded-[2.5rem] animate-fadeIn text-center">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-6">Live Formatted Preview</p>
                  <MathContent content={input} className="text-2xl min-h-[50px]" />
                </div>
              )}
            </div>
          ) : (
            <div className="relative rounded-[2.5rem] overflow-hidden bg-black aspect-video shadow-2xl border-8 border-slate-100">
              <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <div className="absolute inset-0 border-[4px] border-dashed border-white/20 m-10 rounded-3xl pointer-events-none"></div>
              <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-8">
                <button onClick={capturePhoto} className="bg-white text-blue-600 p-6 rounded-full shadow-2xl scale-110 hover:scale-125 transition-all">
                   <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>
                </button>
                <button onClick={stopCamera} className="bg-black/40 backdrop-blur-xl text-white p-6 rounded-full shadow-2xl hover:bg-red-600 transition-all">
                   <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
            </div>
          )}
          
          <div className="flex flex-wrap items-center gap-4">
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                const reader = new FileReader();
                reader.onloadend = () => setImage(reader.result as string);
                reader.readAsDataURL(file);
              }
            }} />
            
            {!isCameraActive && (
              <>
                <button onClick={startCamera} className="flex items-center gap-3 px-8 py-5 bg-white text-slate-700 rounded-2xl font-bold hover:bg-slate-50 transition-all border-2 border-slate-100 shadow-sm">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>
                  Scan Question
                </button>
                <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-3 px-8 py-5 bg-white text-slate-700 rounded-2xl font-bold hover:bg-slate-50 transition-all border-2 border-slate-100 shadow-sm">
                  <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                  Upload Photo
                </button>
              </>
            )}

            {!isCameraActive && (
              <button 
                disabled={isLoading || (!input && !image)}
                onClick={solve}
                className="flex-1 py-5 bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] font-bold shadow-xl shadow-blue-100 disabled:opacity-50 transition-all flex items-center justify-center gap-4 text-lg"
              >
                {isLoading ? (
                  <>
                    <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                    AI is Solving...
                  </>
                ) : 'Get Numerical Solution'}
              </button>
            )}
          </div>

          {image && !isCameraActive && (
            <div className="relative inline-block mt-6 animate-fadeIn">
              <img src={image} alt="Preview" className="h-40 rounded-[1.5rem] object-cover border-4 border-white shadow-2xl shadow-blue-100" />
              <button onClick={() => setImage(null)} className="absolute -top-4 -right-4 bg-slate-900 text-white w-10 h-10 rounded-full flex items-center justify-center shadow-lg hover:bg-red-600 transition-all text-xl font-bold">×</button>
            </div>
          )}
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />

      {result && renderGoogleStyleResult(result)}
    </div>
  );
};

export default MathSolver;
