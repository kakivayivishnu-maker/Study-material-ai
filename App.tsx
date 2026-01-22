
import React, { useState, useEffect } from 'react';
import { UserProfile, StudentClass, Board, AppTab } from './types';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import MathSolver from './components/MathSolver';
import QAInterface from './components/QAInterface';
import StudyMaterialSection from './components/StudyMaterialSection';
import LiveTutor from './components/LiveTutor';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [initialQuery, setInitialQuery] = useState<string | undefined>(undefined);
  const [profile, setProfile] = useState<UserProfile>({
    name: 'Student',
    studentClass: StudentClass.C10,
    board: Board.CBSE
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Sync profile from local storage if needed
  useEffect(() => {
    const saved = localStorage.getItem('studymate_profile');
    if (saved) {
      try {
        setProfile(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load profile", e);
      }
    }
  }, []);

  const updateProfile = (newProfile: UserProfile) => {
    setProfile(newProfile);
    localStorage.setItem('studymate_profile', JSON.stringify(newProfile));
  };

  const handleNavigate = (tab: AppTab, query?: string) => {
    setInitialQuery(query);
    setActiveTab(tab);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard profile={profile} onNavigate={handleNavigate} />;
      case 'math':
        return <MathSolver profile={profile} />;
      case 'qa':
        return <QAInterface profile={profile} initialQuery={initialQuery} />;
      case 'notes':
        return <StudyMaterialSection profile={profile} />;
      case 'live':
        return <LiveTutor profile={profile} />;
      default:
        return <Dashboard profile={profile} onNavigate={handleNavigate} />;
    }
  };

  useEffect(() => {
    if (activeTab !== 'qa') {
      setInitialQuery(undefined);
    }
  }, [activeTab]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={(tab) => handleNavigate(tab)} 
        isOpen={isSidebarOpen} 
        setIsOpen={setIsSidebarOpen}
      />
      
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header 
          profile={profile} 
          setProfile={updateProfile} 
          toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} 
        />
        
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto animate-fadeIn">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
