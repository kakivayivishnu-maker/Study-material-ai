
import React, { useState } from 'react';
import { UserProfile } from '../types';
import { generateStudyMaterial } from '../services/geminiService';

interface StudyMaterialSectionProps {
  profile: UserProfile;
}

const subjects = [
  { name: 'Mathematics', icon: '🔢', topics: ['Arithmetic', 'Algebra', 'Geometry', 'Trigonometry', 'Calculus'] },
  { name: 'Physics', icon: '⚡', topics: ['Motion', 'Electricity', 'Light', 'Gravitation'] },
  { name: 'Chemistry', icon: '🧪', topics: ['Atoms', 'Chemical Reactions', 'Periodic Table', 'Organic'] },
  { name: 'Biology', icon: '🧬', topics: ['Cells', 'Human Body', 'Plants', 'Genetics'] },
  { name: 'Science', icon: '🔬', topics: ['Environmental', 'Basic Principles'] },
];

const StudyMaterialSection: React.FC<StudyMaterialSectionProps> = ({ profile }) => {
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [material, setMaterial] = useState<{ title: string; sections: { title: string; content: string }[] } | null>(null);

  const handleGenerate = async (topicOverride?: string) => {
    const activeTopic = topicOverride || topic;
    if (!activeTopic.trim()) return;
    
    setIsGenerating(true);
    setMaterial(null);
    try {
      const data = await generateStudyMaterial(activeTopic, profile, selectedSubject || undefined);
      setMaterial(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    setIsDownloading(true);
    // Short delay to allow state to settle and any UI updates to finish
    setTimeout(() => {
      window.print();
      setIsDownloading(false);
    }, 500);
  };

  const handleShare = async () => {
    if (!material) return;
    
    // Ensure the URL is valid and absolute for the Share API
    let shareUrl = '';
    try {
      shareUrl = window.location.href;
      // Basic check to ensure it's a valid absolute URL (starts with http/https)
      if (!shareUrl.startsWith('http')) {
        shareUrl = window.location.origin || 'https://studymate-ai.app';
      }
      new URL(shareUrl); // Final validation check
    } catch (e) {
      shareUrl = 'https://studymate-ai.app'; // Safe fallback
    }

    const shareData = {
      title: `StudyMate AI: ${material.title}`,
      text: `Check out these study notes for ${profile.studentClass} (${profile.board}) on ${material.title}.`,
      url: shareUrl
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err: any) {
        // Handle specific errors like user cancellation or invalid URL gracefully
        if (err.name !== 'AbortError') {
          console.error("Sharing failed, falling back to PDF save:", err);
          handlePrint(); 
        }
      }
    } else {
      // Fallback for desktop or non-supported browsers
      handlePrint();
    }
  };

  return (
    <div className="space-y-8 pb-24">
      {/* Search and Subject Header */}
      <div className="bg-white p-8 md:p-12 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40 text-center no-print relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-block px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold uppercase tracking-widest mb-4">
            Curated Revision Hub
          </div>
          <h2 className="text-3xl md:text-5xl font-bold text-slate-800 font-poppins mb-4 tracking-tight">Smart Study Materials</h2>
          <p className="text-slate-500 max-w-2xl mx-auto mb-10 text-lg">
            AI-powered notes for <span className="text-blue-600 font-bold">{profile.board}</span> {profile.studentClass}, perfectly aligned with your syllabus.
          </p>
          
          <div className="max-w-3xl mx-auto mb-8">
            <div className="flex flex-col sm:flex-row gap-3 bg-slate-50 p-2 rounded-3xl border border-slate-100 focus-within:ring-4 focus-within:ring-blue-100 transition-all">
              <input 
                type="text" 
                placeholder="Topic (e.g., 'Newton's Laws' or 'Algebra')..."
                className="flex-1 px-6 py-4 bg-transparent border-none outline-none text-lg font-medium text-slate-700"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
              />
              <button 
                disabled={isGenerating || !topic.trim()}
                onClick={() => handleGenerate()}
                className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-4 rounded-2xl font-bold shadow-lg shadow-blue-200 disabled:opacity-50 transition-all flex items-center justify-center gap-3 whitespace-nowrap"
              >
                {isGenerating ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                )}
                Generate Note
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-4xl mx-auto">
            {subjects.map((sub) => (
              <button
                key={sub.name}
                onClick={() => setSelectedSubject(sub.name)}
                className={`p-4 rounded-2xl border-2 transition-all group ${
                  selectedSubject === sub.name 
                  ? 'border-blue-600 bg-blue-50 text-blue-700' 
                  : 'border-slate-100 hover:border-blue-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <div className="text-2xl mb-2 group-hover:scale-110 transition-transform">{sub.icon}</div>
                <div className="text-xs font-bold uppercase tracking-widest">{sub.name}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedSubject && !material && !isGenerating && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 no-print animate-fadeIn">
          {subjects.find(s => s.name === selectedSubject)?.topics.map(t => (
            <button 
              key={t}
              onClick={() => { setTopic(t); handleGenerate(t); }}
              className="p-6 bg-white border border-slate-100 rounded-2xl shadow-sm hover:shadow-md hover:border-blue-200 transition-all text-left flex items-center justify-between group"
            >
              <div>
                <h4 className="font-bold text-slate-800">{t}</h4>
                <p className="text-xs text-slate-400 mt-1">{selectedSubject} • Chapter Study</p>
              </div>
              <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"/></svg>
              </div>
            </button>
          ))}
        </div>
      )}

      {isGenerating && (
        <div className="flex flex-col items-center justify-center p-20 animate-pulse no-print">
          <div className="relative mb-6">
            <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            </div>
            <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white px-2 py-1 rounded text-[8px] font-bold">LIVE SEARCH</div>
          </div>
          <p className="text-slate-800 text-xl font-bold">Scanning Educational Sources...</p>
          <p className="text-slate-500 mt-2 text-sm max-w-xs text-center">Referencing top Indian educational portals for accurate syllabus-aligned notes.</p>
        </div>
      )}

      {material && (
        <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl overflow-hidden animate-fadeIn print-card">
          <div className="bg-slate-900 p-12 text-white no-print relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <span className="px-4 py-1.5 bg-blue-600 rounded-full text-[10px] uppercase font-black tracking-[0.2em] shadow-lg shadow-blue-500/30">Official Study Pack</span>
                <span className="px-4 py-1.5 bg-white/10 border border-white/20 rounded-full text-[10px] uppercase font-bold tracking-widest backdrop-blur-md">{profile.studentClass}</span>
              </div>
              <h3 className="text-4xl md:text-6xl font-bold font-poppins leading-tight mb-4">{material.title}</h3>
              <p className="text-slate-400 text-lg">Generated for {profile.board} Students</p>
            </div>
          </div>
          
          <div className="print-only hidden p-12 border-b-8 border-slate-900 bg-white">
             <div className="flex justify-between items-start mb-12">
                <div>
                   <p className="text-blue-600 font-black tracking-widest uppercase text-xs mb-2">StudyMate AI Official Notes</p>
                   <h1 className="text-5xl font-bold text-slate-900 mb-2">{material.title}</h1>
                   <p className="text-slate-500 font-bold text-lg">{profile.board} • {profile.studentClass}</p>
                </div>
                <div className="text-right">
                   <div className="bg-slate-900 text-white p-3 rounded-lg font-bold mb-2">AI-Sourced</div>
                   <p className="text-slate-400 text-[10px] uppercase tracking-tighter">Generated on {new Date().toLocaleDateString()}</p>
                </div>
             </div>
          </div>
          
          <div className="p-8 md:p-20 space-y-16">
            {material.sections.map((section, idx) => (
              <div key={idx} className="group page-break-inside-avoid relative">
                <div className="flex items-start gap-6">
                   <div className="hidden md:flex shrink-0 w-12 h-12 bg-slate-50 text-slate-400 rounded-2xl items-center justify-center font-black text-xl no-print group-hover:bg-blue-600 group-hover:text-white transition-all">
                      {idx + 1}
                   </div>
                   <div className="flex-1">
                      <h4 className="text-2xl md:text-3xl font-bold text-slate-900 mb-6 flex items-center gap-3">
                        <div className="md:hidden w-8 h-8 bg-blue-600 text-white rounded-lg flex items-center justify-center text-sm font-bold no-print">{idx + 1}</div>
                        {section.title}
                      </h4>
                      <div className="text-slate-700 leading-relaxed text-lg md:text-xl whitespace-pre-wrap prose prose-lg prose-slate max-w-none">
                        {section.content}
                      </div>
                   </div>
                </div>
                {idx !== material.sections.length - 1 && <div className="mt-16 h-px bg-slate-100 w-full no-print"></div>}
              </div>
            ))}
          </div>

          <div className="bg-slate-50 p-10 md:p-16 flex flex-col md:flex-row gap-6 border-t border-slate-100 no-print">
            <button 
              onClick={handlePrint}
              disabled={isDownloading}
              className="flex-[2] py-6 bg-blue-600 text-white font-black text-lg rounded-3xl hover:bg-blue-700 shadow-xl shadow-blue-200 transition-all flex items-center justify-center gap-4 active:scale-95 disabled:opacity-50"
            >
              {isDownloading ? (
                <div className="w-8 h-8 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
              )}
              Save to Mobile as PDF
            </button>
            <button 
              onClick={handleShare}
              className="flex-1 py-6 bg-white border-2 border-slate-200 text-slate-700 font-bold text-lg rounded-3xl hover:bg-slate-50 transition-all flex items-center justify-center gap-3 active:scale-95"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
              Share Note
            </button>
          </div>
          
          <div className="bg-emerald-600 p-8 text-center text-white no-print">
             <div className="flex items-center justify-center gap-3 mb-2">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <h4 className="text-xl font-bold">Pro Tip for Mobile Users</h4>
             </div>
             <p className="opacity-90 text-sm max-w-lg mx-auto leading-relaxed">
               Click <strong>Save to Mobile</strong>, then in the print preview, pinch-out or click the share icon to save directly as a PDF to your phone's memory.
             </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudyMaterialSection;
