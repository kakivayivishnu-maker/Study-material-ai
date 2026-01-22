
import React, { useState } from 'react';
import { UserProfile } from '../types';

interface DashboardProps {
  profile: UserProfile;
  onNavigate: (tab: 'dashboard' | 'math' | 'qa' | 'notes', initialQuery?: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ profile, onNavigate }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigate('qa', searchQuery);
    }
  };

  const stats = [
    { label: 'Math Practice', value: '128 Questions', color: 'bg-blue-100 text-blue-700', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z' },
    { label: 'Science Streak', value: '4 Modules', color: 'bg-emerald-100 text-emerald-700', icon: 'M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z' },
    { label: 'Learning Level', value: 'Class ' + profile.studentClass.replace('Class ', ''), color: 'bg-amber-100 text-amber-700', icon: 'M12 14l9-5-9-5-9 5 9 5zm0 0l9-5-9-5-9 5 9 5zm0 0v6m0-6L3 9m9 5l9-5' },
  ];

  const mathTopics = [
    { name: 'Arithmetic', icon: '🔢', count: '12' },
    { name: 'Algebra', icon: '✖️', count: '08' },
    { name: 'Geometry', icon: '📐', count: '15' },
    { name: 'Trigonometry', icon: '⛰️', count: '06' },
    { name: 'Mensuration', icon: '📦', count: '10' },
    { name: 'Statistics', icon: '📊', count: '05' },
  ];

  const scienceSubjects = [
    { name: 'Physics', topics: 'Motion, Optics, Electricity', icon: '⚡', color: 'from-purple-500 to-indigo-600' },
    { name: 'Chemistry', topics: 'Atoms, Reactions, Periodic Table', icon: '🧪', color: 'from-cyan-500 to-blue-600' },
    { name: 'Biology', topics: 'Life Process, Genetics, Cells', icon: '🧬', color: 'from-green-500 to-emerald-600' },
  ];

  return (
    <div className="space-y-12 pb-20">
      <section className="bg-white rounded-[3rem] p-8 md:p-16 border border-slate-100 shadow-2xl shadow-slate-200/50 relative overflow-hidden text-center">
        <div className="relative z-10 max-w-4xl mx-auto">
          <div className="flex justify-center mb-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest">{profile.board} • {profile.studentClass}</span>
            </div>
          </div>
          
          <h1 className="text-4xl md:text-6xl font-bold font-poppins text-slate-900 mb-8 leading-tight">
            Your AI Study Partner for <span className="text-blue-600">Smarter Learning</span>
          </h1>

          <form onSubmit={handleSearch} className="max-w-2xl mx-auto mb-10 relative group">
            <div className="relative flex items-center bg-slate-50 border-2 border-slate-100 rounded-2xl md:rounded-[2.5rem] p-2 pr-4 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100 transition-all shadow-lg group-hover:shadow-xl">
              <div className="pl-4 text-slate-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>
              <input 
                type="text" 
                placeholder="Ask a question or paste homework"
                className="w-full bg-transparent border-none outline-none px-4 py-4 md:py-5 text-lg font-medium text-slate-700"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button 
                type="submit"
                className="hidden md:block bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-[1.5rem] font-bold transition-all shadow-md active:scale-95"
              >
                Find Answer
              </button>
            </div>
            <button 
              type="submit"
              className="w-full mt-3 md:hidden bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl font-bold transition-all"
            >
              Ask AI
            </button>
          </form>

          <div className="flex flex-wrap justify-center gap-4">
            <button 
              onClick={() => onNavigate('math')}
              className="flex items-center gap-3 px-8 py-4 bg-white border-2 border-slate-100 rounded-2xl font-bold text-slate-700 hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm group"
            >
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>
              </div>
              Solve Maths
            </button>
            <button 
              onClick={() => onNavigate('notes')}
              className="flex items-center gap-3 px-8 py-4 bg-white border-2 border-slate-100 rounded-2xl font-bold text-slate-700 hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm group"
            >
              <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5s3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
              </div>
              Get Study Notes
            </button>
          </div>
        </div>
      </section>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-slate-50 shadow-sm flex items-center gap-5 hover:shadow-md transition-all">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${stat.color} shrink-0`}>
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={stat.icon} /></svg>
            </div>
            <div>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-800">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-2xl font-bold text-slate-900 font-poppins">Math Syllabus Guide</h3>
            <button className="text-blue-600 font-bold text-sm bg-blue-50 px-4 py-2 rounded-xl hover:bg-blue-100 transition-colors">Class {profile.studentClass.replace('Class ', '')} NCERT</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {mathTopics.map((topic, i) => (
              <button 
                key={i} 
                onClick={() => onNavigate('math')}
                className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:border-blue-200 hover:shadow-md transition-all text-left group"
              >
                <div className="text-3xl mb-3 group-hover:scale-110 transition-transform">{topic.icon}</div>
                <h4 className="font-bold text-slate-800 text-sm mb-1">{topic.name}</h4>
                <p className="text-[10px] text-slate-400 font-semibold">{topic.count} Lessons available</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-2xl font-bold text-slate-900 font-poppins mb-6">Science Branches</h3>
          <div className="space-y-4">
            {scienceSubjects.map((sub, i) => (
              <div 
                key={i} 
                className="group bg-white p-2 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-lg transition-all cursor-pointer overflow-hidden"
                onClick={() => onNavigate('qa')}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-16 h-16 rounded-[1.5rem] bg-gradient-to-br ${sub.color} flex items-center justify-center text-3xl shadow-lg shadow-blue-100 group-hover:scale-105 transition-transform`}>
                    {sub.icon}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-bold text-slate-800">{sub.name}</h4>
                    <p className="text-[10px] text-slate-500 line-clamp-1">{sub.topics}</p>
                  </div>
                  <div className="p-3">
                    <svg className="w-5 h-5 text-slate-300 group-hover:text-blue-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"/></svg>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
