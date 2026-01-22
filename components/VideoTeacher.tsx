import React, { useState } from 'react';
import { UserProfile } from '../types';
import { searchVideos, VideoResult } from '../services/geminiService';

interface VideoTeacherProps {
  profile: UserProfile;
}

const LANGUAGES = [
  'English',
  'Hindi',
  'Marathi',
  'Telugu',
  'Tamil',
  'Bengali',
  'Gujarati',
  'Kannada',
  'Malayalam',
  'Punjabi'
];

const VideoTeacher: React.FC<VideoTeacherProps> = ({ profile }) => {
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('English');
  const [isSearching, setIsSearching] = useState(false);
  const [videos, setVideos] = useState<VideoResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!topic.trim()) return;
    
    setIsSearching(true);
    setVideos([]);
    setError(null);

    try {
      const results = await searchVideos(topic, language, profile);
      if (results.length === 0) {
        setError("I couldn't find any high-quality video lessons for this topic. Try rephrasing your search or changing the language.");
      } else {
        setVideos(results);
      }
    } catch (err: any) {
      setError("An error occurred while searching for videos. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="space-y-10 pb-24 max-w-5xl mx-auto">
      <div className="text-center">
        <h2 className="text-4xl font-bold text-slate-800 font-poppins">Video Lesson Hub</h2>
        <p className="text-slate-500 mt-2">Personalized YouTube lessons for {profile.board} • {profile.studentClass}</p>
      </div>

      <div className="bg-white p-8 md:p-12 rounded-[3.5rem] border border-slate-100 shadow-2xl shadow-blue-50">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-2">What chapter are you studying?</label>
            <div className="relative">
              <input 
                type="text"
                placeholder="e.g. Chemical Bonding, Trigonometry, First World War..."
                className="w-full pl-14 pr-6 py-5 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:ring-8 focus:ring-blue-50 focus:border-blue-400 focus:bg-white outline-none transition-all text-lg font-medium"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
              <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-2">Explanation Language</label>
            <select 
              className="w-full px-6 py-5 rounded-2xl border-2 border-slate-100 bg-slate-50/50 focus:ring-8 focus:ring-blue-50 focus:border-blue-400 focus:bg-white outline-none transition-all text-lg font-bold text-slate-700 appearance-none"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {LANGUAGES.map(lang => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>
        </div>

        <button 
          onClick={handleSearch}
          disabled={isSearching || !topic.trim()}
          className="w-full mt-8 py-6 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-xl shadow-xl shadow-blue-200 transition-all flex items-center justify-center gap-4 disabled:opacity-50 active:scale-[0.98]"
        >
          {isSearching ? (
            <>
              <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
              Curating Best Lessons...
            </>
          ) : (
            <>
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"/></svg>
              Find Lessons Now
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-8 bg-amber-50 text-amber-700 rounded-3xl border border-amber-100 animate-fadeIn text-center max-w-2xl mx-auto shadow-sm">
          <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
          </div>
          <p className="font-black uppercase tracking-widest text-sm mb-2">Notice</p>
          <p className="font-medium text-lg">{error}</p>
        </div>
      )}

      {videos.length > 0 && (
        <div className="grid grid-cols-1 gap-12">
          {videos.map((video, idx) => (
            <div key={idx} className="bg-white rounded-[3rem] overflow-hidden shadow-2xl border border-slate-50 animate-fadeIn group">
              <div className="aspect-video w-full bg-slate-100 relative shadow-inner">
                <iframe 
                  src={`https://www.youtube.com/embed/${video.videoId}`}
                  title={video.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full"
                ></iframe>
              </div>
              <div className="p-10 md:p-12 flex flex-col md:flex-row items-start justify-between gap-8">
                <div className="flex-1 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <span className="px-4 py-1.5 bg-red-600 text-white rounded-full text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-red-100">YouTube Lesson</span>
                    <span className="px-4 py-1.5 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black uppercase tracking-[0.2em]">{language}</span>
                    <span className="px-4 py-1.5 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-black uppercase tracking-[0.2em]">{profile.board} Syllabus</span>
                  </div>
                  <h3 className="text-2xl md:text-3xl font-black text-slate-800 leading-tight group-hover:text-blue-600 transition-colors">{video.title}</h3>
                </div>
                <a 
                  href={video.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="w-full md:w-auto px-8 py-4 bg-slate-900 text-white rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-red-600 transition-all shadow-xl hover:-translate-y-1"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/></svg>
                  Watch on YouTube
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {!isSearching && videos.length === 0 && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 no-print">
          <div className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-start gap-6 hover:shadow-xl transition-all">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center shrink-0 text-3xl shadow-sm">🌍</div>
            <div>
              <p className="font-black text-slate-800 uppercase tracking-widest text-sm mb-3">Learn in {language}</p>
              <p className="text-slate-500 leading-relaxed font-medium">We find high-quality educational videos specifically explained in your chosen language to ensure you understand every detail.</p>
            </div>
          </div>
          <div className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-sm flex items-start gap-6 hover:shadow-xl transition-all">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 text-3xl shadow-sm">📺</div>
            <div>
              <p className="font-black text-slate-800 uppercase tracking-widest text-sm mb-3">Syllabus-Aligned</p>
              <p className="text-slate-500 leading-relaxed font-medium">Automatic filters for lessons matching {profile.board} Board standards for {profile.studentClass}.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoTeacher;