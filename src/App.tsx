import { useState, useEffect } from "react";
import { auth, db } from "./lib/firebase";
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, User } from "firebase/auth";
import { 
  doc, getDoc, setDoc, collection, onSnapshot, query, addDoc, 
  serverTimestamp, where // Import where for filtered queries
} from "firebase/firestore";
import { Layout, Play, BookOpen, BarChart2, Laptop, Plus, Globe, LogIn, LogOut, CheckCircle, ChevronRight, Award, Trophy, MapPin, Loader2 } from "lucide-react";
import ReactPlayer from "react-player";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "./lib/utils";

// Types
type Language = "en" | "mr" | "hi";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface LessonData {
  id: string;
  videoId: string;
  lesson: {
    title_en: string;
    title_mr: string;
    title_hi: string;
    difficulty: "Foundation" | "Intermediate" | "Advanced";
    summary: { en: string; mr: string; hi: string };
  };
  curriculum: {
    chapters: { time: string; label: string }[];
    key_concepts: string[];
  };
  assessment: {
    q: string;
    options: string[];
    correct: number;
    hint: string;
  }[];
}

interface UserProfile {
  impactPoints: number;
  completedLessons: string[];
  skillMap: { Science: number; Math: number; English: number };
  location: "Thane" | "Rural";
  preferredLang?: Language;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem("mindstix_lang") as Language) || "en");
  const [view, setView] = useState<"student" | "admin">("student");
  const [lessons, setLessons] = useState<LessonData[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<LessonData | null>(null);
  const isAdminUser = user?.email === "simranthakur.mindstix@gmail.com";

  // Authentication
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        // Fetch or create profile
        const profilePath = `user_progress/${u.uid}`;
        const profileRef = doc(db, "user_progress", u.uid);
        getDoc(profileRef).then((snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setProfile(data);
            if (data.preferredLang) {
              setLang(data.preferredLang);
            }
          } else {
            const newProfile: UserProfile = {
              impactPoints: 0,
              completedLessons: [],
              skillMap: { Science: 0, Math: 0, English: 0 },
              location: Math.random() > 0.5 ? "Thane" : "Rural",
              preferredLang: lang
            };
            setDoc(profileRef, newProfile).catch(err => handleFirestoreError(err, OperationType.WRITE, profilePath));
            setProfile(newProfile);
          }
        }).catch(err => handleFirestoreError(err, OperationType.GET, profilePath));
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Fetch Lessons
  useEffect(() => {
    if (!user) return;
    const lessonPath = "lessons";
    // Using filtered query to match security rules (Pillar 8)
    const q = query(collection(db, lessonPath), where("status", "==", "published"));
    const unsubscribe = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as LessonData[];
      setLessons(data);
      if (data.length > 0 && !selectedLesson) {
        setSelectedLesson(data[0]);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, lessonPath);
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    localStorage.setItem("mindstix_lang", lang);
  }, [lang]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-brand-cream">
        <Loader2 className="w-10 h-10 animate-spin text-brand-saffron" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-brand-cream flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 bg-brand-sage rounded-2xl flex items-center justify-center text-white font-bold text-3xl mb-8 shadow-lg">M</div>
        <div className="max-w-md w-full bg-white rounded-[32px] shadow-sm p-8 text-center border border-brand-border">
          <h1 className="text-4xl font-serif font-bold italic text-brand-sage mb-2">Abhyasika</h1>
          <p className="text-brand-muted text-xs uppercase tracking-widest mb-8 font-semibold">Mindstix Foundation Tutor</p>
          <button
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 bg-brand-sage text-white rounded-2xl py-4 font-semibold hover:bg-brand-earth transition shadow-md"
          >
            <LogIn className="w-5 h-5" />
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-cream text-brand-earth font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/50 backdrop-blur-md border-b border-brand-border px-4 py-3 md:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-brand-sage rounded-xl flex items-center justify-center text-white font-bold text-xl">M</div>
            <div>
              <h1 className="text-xl font-serif font-bold italic text-brand-sage">Abhyasika</h1>
              <p className="text-[10px] uppercase tracking-widest text-brand-muted leading-none">Mindstix Digital Hub</p>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-4">
            <div className="flex bg-brand-surface p-1 rounded-xl border border-brand-border/50">
              {(["en", "mr", "hi"] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => {
                    setLang(l);
                    if (user && profile) {
                      const profilePath = `user_progress/${user.uid}`;
                      const profileRef = doc(db, "user_progress", user.uid);
                      setDoc(profileRef, { ...profile, preferredLang: l })
                        .catch(err => handleFirestoreError(err, OperationType.UPDATE, profilePath));
                    }
                  }}
                  className={cn(
                    "px-3 py-1 text-xs font-bold rounded-lg uppercase transition",
                    lang === l ? "bg-white text-brand-saffron shadow-sm" : "text-brand-muted hover:text-brand-earth"
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
            
            {isAdminUser && (
              <button
                onClick={() => setView(view === "student" ? "admin" : "student")}
                className="p-2 bg-brand-surface rounded-xl hover:bg-brand-border/30 transition text-brand-sage border border-brand-border/50"
                title="Switch View"
              >
                {view === "student" ? <Laptop className="w-5 h-5" /> : <BookOpen className="w-5 h-5" />}
              </button>
            )}

            <button
              onClick={() => auth.signOut()}
              className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition border border-red-100"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8">
        {view === "admin" ? (
          <AdminPanel />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left/Middle Column: Content */}
            <div className="lg:col-span-2 space-y-6">
              {selectedLesson ? (
                <>
                  <VideoModule lesson={selectedLesson} lang={lang} />
                  <QuizModule lesson={selectedLesson} lang={lang} profile={profile} />
                </>
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-stone-200">
                  <Play className="w-12 h-12 text-stone-300 mx-auto mb-4" />
                  <p className="text-stone-500">Select a lesson to begin learning.</p>
                </div>
              )}
            </div>

            {/* Right Column: Tracker & Lessons */}
            <div className="space-y-6">
              <ProfileCard profile={profile} user={user} />
              <LessonList lessons={lessons} selectedId={selectedLesson?.id} onSelect={setSelectedLesson} lang={lang} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// --- Modules ---

function VideoModule({ lesson, lang }: { lesson: LessonData; lang: Language }) {
  const title = lang === "en" ? lesson.lesson.title_en : lang === "mr" ? lesson.lesson.title_mr : lesson.lesson.title_hi;
  const summary = lesson.lesson.summary[lang];
  const Player = ReactPlayer as any;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-[32px] overflow-hidden shadow-sm border border-brand-border"
    >
      <div className="aspect-video w-full bg-black border-b-4 border-white">
        <Player
          url={`https://www.youtube.com/watch?v=${lesson.videoId}`}
          width="100%"
          height="100%"
          controls
        />
      </div>
      <div className="p-6 md:p-10">
        <div className="flex flex-wrap gap-2 mb-6">
          <span className={cn(
            "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest",
            lesson.lesson.difficulty === "Foundation" ? "bg-green-50 text-green-700 border border-green-100" :
            lesson.lesson.difficulty === "Intermediate" ? "bg-blue-50 text-blue-700 border border-blue-100" : "bg-purple-50 text-purple-700 border border-purple-100"
          )}>
            {lesson.lesson.difficulty} Level
          </span>
          <span className="bg-brand-surface text-brand-muted px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 border border-brand-border/50">
             <MapPin className="w-3 h-3" /> Rural Connectivity Optimized
          </span>
        </div>
        <h2 className="text-3xl md:text-4xl font-serif font-bold italic text-brand-sage mb-6 leading-tight">{title}</h2>
        <div className="flex items-center gap-2 mb-4">
          <h3 className="font-serif text-xl italic text-brand-sage">Lesson Summary</h3>
          <span className="text-xs text-brand-muted font-sans uppercase tracking-widest opacity-60">| सारांश</span>
        </div>
        <p className="text-brand-earth leading-loose text-lg opacity-90">{summary}</p>
        
        {lesson.curriculum.key_concepts.length > 0 && (
          <div className="mt-10 pt-10 border-t border-brand-surface">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-muted mb-6">Fundamental Concepts</h3>
            <div className="flex flex-wrap gap-3">
              {lesson.curriculum.key_concepts.map((c, i) => (
                <span key={i} className="bg-brand-surface border border-brand-border/50 px-5 py-2 rounded-2xl text-xs font-bold text-brand-sage uppercase tracking-wider">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function QuizModule({ lesson, lang, profile }: { lesson: LessonData; lang: Language; profile: UserProfile | null }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState(0);

  const quiz = lesson.assessment;
  const currentQ = quiz[currentIdx];

  const handleAnswer = (idx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(idx);
    const correct = idx === currentQ.correct;
    setIsCorrect(correct);
    if (correct) setScore(s => s + 1);
  };

  const nextQ = () => {
    if (currentIdx + 1 < quiz.length) {
      setCurrentIdx(currentIdx + 1);
      setSelectedOpt(null);
      setIsCorrect(null);
    } else {
      setFinished(true);
      // Update impact points if this is a first-time completion
      if (profile && !profile.completedLessons.includes(lesson.id)) {
        const profilePath = `user_progress/${auth.currentUser!.uid}`;
        const profileRef = doc(db, "user_progress", auth.currentUser!.uid);
        const bonus = (score + (isCorrect ? 1 : 0)) * 10;
        setDoc(profileRef, {
          ...profile,
          impactPoints: profile.impactPoints + bonus,
          completedLessons: [...profile.completedLessons, lesson.id],
          skillMap: {
            ...profile.skillMap,
            Science: profile.skillMap.Science + 5 // Simplified for demo
          }
        }).catch(err => handleFirestoreError(err, OperationType.UPDATE, profilePath));
      }
    }
  };

  if (finished) {
    return (
      <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="bg-brand-sage rounded-[32px] p-10 text-white text-center shadow-xl relative overflow-hidden">
        <div className="relative z-10">
          <Trophy className="w-20 h-20 mx-auto mb-6 text-brand-saffron drop-shadow-lg" />
          <h3 className="text-4xl font-serif italic font-bold mb-4">Shabaas, Beta!</h3>
          <p className="text-stone-200 mb-8 font-medium text-lg leading-relaxed">
            You completed the lesson assessment with {score}/{quiz.length} correctly identified concepts.
          </p>
          <button 
            onClick={() => {
              setFinished(false);
              setCurrentIdx(0);
              setScore(0);
              setSelectedOpt(null);
            }}
            className="bg-brand-saffron text-white px-10 py-4 rounded-2xl font-bold hover:bg-brand-saffron/90 transition shadow-lg text-lg"
          >
            Review & Retake
          </button>
        </div>
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/5 rounded-full blur-3xl"></div>
      </motion.div>
    );
  }

  return (
    <div className="bg-white rounded-[32px] p-8 md:p-10 border border-brand-border shadow-sm">
      <div className="flex items-center justify-between mb-8">
        <h3 className="text-2xl font-serif italic font-bold text-brand-sage flex items-center gap-3">
          <BookOpen className="w-6 h-6 text-brand-saffron" />
          Quick Quiz
        </h3>
        <span className="text-[10px] font-bold text-brand-muted uppercase tracking-[0.2em]">
          Question {currentIdx + 1} / {quiz.length}
        </span>
      </div>

      <p className="text-xl font-medium mb-8 text-brand-earth leading-snug">{currentQ.q}</p>

      <div className="space-y-4">
        {currentQ.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => handleAnswer(i)}
            disabled={selectedOpt !== null}
            className={cn(
              "w-full text-left p-6 rounded-[24px] border-2 transition font-bold text-lg",
              selectedOpt === i 
                ? (isCorrect ? "bg-green-50 border-green-500 text-green-700 shadow-sm" : "bg-red-50 border-red-500 text-red-700 shadow-sm")
                : (selectedOpt !== null && i === currentQ.correct ? "bg-green-50 border-green-500 text-green-700" : "bg-brand-surface border-brand-surface text-brand-earth/80 hover:border-brand-saffron/30 hover:bg-white")
            )}
          >
            <span className="opacity-40 mr-3">{String.fromCharCode(65 + i)}.</span>
            {opt}
          </button>
        ))}
      </div>

      <AnimatePresence>
        {selectedOpt !== null && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="mt-8 p-6 bg-brand-surface rounded-[24px] text-brand-earth border border-brand-border/50"
          >
            <p className="text-sm font-serif italic text-brand-sage"><strong className="font-sans uppercase text-[10px] tracking-widest opacity-60 not-italic mr-2">Guru Hint:</strong> {currentQ.hint}</p>
            <button 
              onClick={nextQ}
              className="mt-6 w-full bg-brand-sage text-white rounded-2xl py-4 font-bold flex items-center justify-center gap-3 shadow-lg hover:bg-brand-earth transition"
            >
              Next Concept <ChevronRight className="w-5 h-5 text-brand-saffron" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileCard({ profile, user }: { profile: UserProfile | null; user: User }) {
  if (!profile) return null;

  return (
    <div className="bg-brand-sage text-white rounded-[32px] p-8 shadow-lg relative overflow-hidden">
      <div className="relative z-10">
        <div className="flex items-center gap-4 mb-8">
          <div className="relative">
            <img src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} className="w-16 h-16 rounded-[20px] border-2 border-white/20 shadow-xl" />
            <div className="absolute -bottom-1 -right-1 bg-brand-saffron rounded-full p-1 border-2 border-brand-sage">
              <Trophy className="w-3 h-3 text-white" />
            </div>
          </div>
          <div>
            <h3 className="font-serif italic font-bold text-2xl">{user.displayName}</h3>
            <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest flex items-center gap-1">
              <MapPin className="w-3 h-3 text-brand-saffron" /> {profile.location} Learning Hub
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-white/10 backdrop-blur-md rounded-[24px] p-5 text-center border border-white/5">
            <Award className="w-6 h-6 text-brand-saffron mx-auto mb-2" />
            <p className="text-3xl font-black text-white">{profile.impactPoints}</p>
            <p className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mt-1">Impact Pts</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-[24px] p-5 text-center border border-white/5">
            <CheckCircle className="w-6 h-6 text-green-400 mx-auto mb-2" />
            <p className="text-3xl font-black text-white">{profile.completedLessons.length}</p>
            <p className="text-[10px] font-bold text-white/50 uppercase tracking-[0.2em] mt-1">Modules</p>
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="text-[10px] font-bold text-white/50 uppercase tracking-[0.3em] flex items-center gap-2 mb-2">
            <BarChart2 className="w-3 h-3" /> Growth Skill Map
          </h4>
          {Object.entries(profile.skillMap).map(([skill, val]) => (
            <div key={skill} className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider opacity-80">
                <span>{skill}</span>
                <span>{val}% Mastery</span>
              </div>
              <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden border border-white/5 p-[1px]">
                <div className="h-full bg-brand-saffron rounded-full shadow-[0_0_8px_rgba(230,126,34,0.5)]" style={{ width: `${val}%` }} />
              </div>
            </div>
          ))}
        </div>
        
        <p className="mt-8 text-xs italic text-white/60 text-center leading-relaxed font-serif">
          "Focus on the step in front of you, not the whole staircase."
        </p>
      </div>
      <div className="absolute -right-16 -bottom-16 w-56 h-56 bg-white/5 rounded-full blur-3xl"></div>
    </div>
  );
}

function LessonList({ lessons, selectedId, onSelect, lang }: { lessons: LessonData[]; selectedId?: string; onSelect: (l: LessonData) => void; lang: Language }) {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredLessons = lessons.filter((l) => {
    const search = searchTerm.toLowerCase();
    const titleEn = l.lesson.title_en.toLowerCase();
    const titleMr = l.lesson.title_mr.toLowerCase();
    const titleHi = l.lesson.title_hi.toLowerCase();
    const concepts = l.curriculum.key_concepts.join(" ").toLowerCase();
    
    return titleEn.includes(search) || 
           titleMr.includes(search) || 
           titleHi.includes(search) || 
           concepts.includes(search);
  });

  return (
    <div className="bg-white rounded-[32px] p-6 border border-brand-border h-full flex flex-col">
      <h3 className="text-sm font-bold uppercase tracking-[0.3em] text-brand-muted mb-6 flex items-center gap-2">
        <Play className="w-3 h-3 text-brand-saffron fill-current" />
        Lesson Library
      </h3>

      <div className="relative mb-6">
        <input
          type="text"
          placeholder="Search lessons or concepts..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-brand-surface border border-brand-border/50 rounded-2xl px-5 py-3 text-sm outline-none focus:border-brand-saffron/30 transition text-brand-earth placeholder:text-brand-muted/50 font-medium pr-10"
        />
        <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-30">
          <BookOpen className="w-4 h-4" />
        </div>
      </div>

      <div className="space-y-3 flex-1 overflow-y-auto pr-2 max-h-[500px] scrollbar-hide">
        {filteredLessons.length === 0 && (
          <div className="p-8 text-center bg-brand-surface rounded-[24px] border border-dashed border-brand-border/50">
             <p className="text-stone-400 text-xs italic font-serif">
               {searchTerm ? "No results found for your search." : "Awaiting new curriculum..."}
             </p>
          </div>
        )}
        {filteredLessons.map((l) => (
          <button
            key={l.id}
            onClick={() => onSelect(l)}
            className={cn(
              "w-full text-left p-5 rounded-[24px] transition flex items-center gap-4 group relative overflow-hidden",
              selectedId === l.id 
                ? "bg-brand-sage text-white border border-brand-sage shadow-md shadow-brand-sage/20" 
                : "bg-brand-surface border border-brand-surface hover:bg-white hover:border-brand-saffron/20 text-brand-earth/80"
            )}
          >
            <div className={cn(
              "p-2.5 rounded-[14px] transition-transform group-hover:scale-110",
              selectedId === l.id ? "bg-white/20 text-white" : "bg-white text-brand-saffron shadow-sm"
            )}>
               <Play className="w-4 h-4 fill-current" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-sm truncate uppercase tracking-wide">
                {lang === "en" ? l.lesson.title_en : lang === "mr" ? l.lesson.title_mr : l.lesson.title_hi}
              </h4>
              <p className={cn(
                "text-[9px] font-bold uppercase tracking-widest mt-1",
                selectedId === l.id ? "text-white/60" : "text-brand-muted"
              )}>
                {l.lesson.difficulty} Level
              </p>
            </div>
            {selectedId === l.id && (
              <div className="w-1.5 h-1.5 bg-brand-saffron rounded-full animate-pulse shadow-[0_0_8px_rgba(230,126,34,1)]"></div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Admin ---
import { generateLessonData } from "./services/geminiService";

function AdminPanel() {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<"idle" | "fetching" | "processing" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async () => {
    if (!url) return;
    setStatus("fetching");
    setError(null);

    try {
      // 1. Fetch transcript from backend
      const res = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl: url }),
      });
      const { transcript, videoId, error: fetchErr } = await res.json();
      if (fetchErr) throw new Error(fetchErr);

      // 2. Process with Gemini
      setStatus("processing");
      const lessonData = await generateLessonData(transcript);

      // 3. Save to Firebase
      setStatus("saving");
      const lessonsPath = "lessons";
      await addDoc(collection(db, lessonsPath), {
        ...lessonData,
        videoId,
        status: "published",
        createdAt: serverTimestamp()
      }).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, lessonsPath);
      });

      setStatus("done");
      setUrl("");
      setTimeout(() => setStatus("idle"), 3000);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to upload lesson.");
      setStatus("idle");
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-[40px] p-10 md:p-16 shadow-lg border border-brand-border">
        <div className="flex items-center gap-6 mb-12">
          <div className="bg-brand-sage p-5 rounded-[24px] text-white shadow-xl shadow-brand-sage/20">
            <Plus className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-4xl font-serif italic font-bold text-brand-sage">One-Click Upload</h2>
            <p className="text-brand-muted text-sm uppercase tracking-widest font-semibold mt-1">AI Curriculum Generator</p>
          </div>
        </div>

        <div className="space-y-10">
          <div>
            <label className="block text-[10px] font-bold text-brand-muted uppercase tracking-[0.3em] mb-4">YouTube Classroom Link</label>
            <div className="relative">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full bg-brand-surface border-2 border-brand-surface rounded-[24px] px-8 py-6 focus:border-brand-saffron/30 focus:bg-white outline-none transition text-xl text-brand-earth placeholder:text-brand-muted/40 font-medium"
              />
              <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none opacity-20">
                <Globe className="w-8 h-8 text-brand-sage" />
              </div>
            </div>
          </div>

          {error && (
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="p-5 bg-red-50 text-red-700 rounded-[24px] text-sm font-bold border border-red-100 flex items-center gap-3">
              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
              {error}
            </motion.div>
          )}

          <div className="space-y-4">
            <button
              onClick={handleUpload}
              disabled={status !== "idle"}
              className={cn(
                "w-full py-6 rounded-[24px] font-bold text-2xl flex items-center justify-center gap-4 transition shadow-xl",
                status === "idle" ? "bg-brand-saffron text-white hover:bg-brand-saffron/90 hover:-translate-y-1" : "bg-neutral-100 text-neutral-400"
              )}
            >
              {status === "fetching" && <><Loader2 className="w-7 h-7 animate-spin" /> Extracting Script...</>}
              {status === "processing" && <><Loader2 className="w-7 h-7 animate-spin" /> Gemini Translating...</>}
              {status === "saving" && <><Loader2 className="w-7 h-7 animate-spin" /> Publishing Lesson...</>}
              {status === "done" && <><CheckCircle className="w-7 h-7" /> Published Successfully!</>}
              {status === "idle" && "Create Mindstix Lesson"}
            </button>
            <p className="text-center text-[10px] font-bold text-brand-muted uppercase tracking-widest opacity-50">
              Supported: Thane Hub & Rural Education Networks
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
