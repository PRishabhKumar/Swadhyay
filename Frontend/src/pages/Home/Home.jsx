import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useUser, useAuth, UserButton } from "@clerk/clerk-react";
import { motion as Motion } from "motion/react";
import { 
  BookCheck, 
  AudioLines, 
  PlayCircle, 
  Gauge, 
  Crown, 
  ArrowRight 
} from "lucide-react";
import SwastikIcon from "../../components/SwastikIcon";
import DiyaIcon from "../../components/DiyaIcon";
import LotusIcon from "../../components/LotusIcon";
import ExploreLibraryButton from "../../components/explore-library-button/ExploreLibraryButton";
import "./Home.css";
import baseUrl from "../../../env"
import { getSelectedLanguage, getLocalizedShlokaContent } from "../../utils/language";

const MASTERY_ACCURACY_THRESHOLD = 85;

function getBestRecitationAccuracy(record) {
  const accuracies = [record.best_accuracy, ...(record.parts_completed || []).map(part => part.best_accuracy)]
    .filter(value => typeof value === "number");
  return accuracies.length > 0 ? Math.max(...accuracies) : 0;
}

function Home() {
  const { user, isLoaded } = useUser();
  const { getToken, isSignedIn } = useAuth();
  const [greeting, setGreeting] = useState("");
  // state variable for the shloka of the day
  const [shlokaOftheDay, setshlokaOftheDay] = useState({
    sanskrit: "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।",
    translation: "You have a right to perform your prescribed duty, but you are not entitled to the fruits of action.",
    source: "Bhagavad Gita 2.47",
    id: "default"
  });

  const [stats, setStats] = useState({
    mastered: 0,
    practicing: 0,
    accuracy: 0,
    rank: "Novice",
    streak: 0,
    loading: true
  });
  const [recentShlokaId, setRecentShlokaId] = useState(null);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Suprabhat"); // Good Morning in Hindi/Sanskrit
    else if (hour < 18) setGreeting("Shubh Dophar"); // Good Afternoon
    else setGreeting("Shubh Sandhya"); // Good Evening

    // function to fetch a random shloka as the shloka of the day
    const getShlokaOfTheDay = async () => {
      if (!isLoaded || !isSignedIn) return;
      try {
        console.log("Fetching shloka of the day from:", `${baseUrl}/shloka/random`);
        const token = await getToken();
        const response = await fetch(`${baseUrl}/shloka/random`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        console.log("Response status:", response.status);
        if (response.ok) {
          const data = await response.json();
          console.log("Fetched shloka data:", data);
          const { overallMeaning } = getLocalizedShlokaContent(data, getSelectedLanguage());
          setshlokaOftheDay({
            sanskrit: data.text?.sanskrit || data.sanskrit || data.text,
            translation: overallMeaning || data.overall_meaning || data.meaning,
            source: `${data.source || "Anonymous"} ${data.chapter}.${data.verse}`,
            id: data.id || data._id
          });
        } else {
          console.error("Response not OK");
        }
      } catch (error) {
        console.error("This error occurred in fetching the shloka of the day...", error);
      }
    };

    getShlokaOfTheDay();
  }, [isLoaded, isSignedIn, getToken]);

  // Fetch real user progress and mastery stats
  useEffect(() => {
    const fetchUserStats = async () => {
      if (!isLoaded) return;
      if (!isSignedIn || !user?.id) {
        setStats({ mastered: 0, practicing: 0, accuracy: 0, rank: "Novice", streak: 0, loading: false });
        return;
      }

      try {
        const token = await getToken();
        const response = await fetch(`${baseUrl}/progress/${user.id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        });

        if (response.ok) {
          const records = await response.json();
          const attemptedShlokaAccuracies = records.map(getBestRecitationAccuracy);
          const masteredCount = attemptedShlokaAccuracies.filter(
            bestAccuracy => bestAccuracy >= MASTERY_ACCURACY_THRESHOLD
          ).length;
          const practicingCount = attemptedShlokaAccuracies.filter(
            bestAccuracy => bestAccuracy < MASTERY_ACCURACY_THRESHOLD
          ).length;

          let totalAcc = 0;
          let partCount = 0;
          const practiceDates = new Set();

          records.forEach(r => {
            (r.parts_completed || []).forEach(p => {
              if (typeof p.best_accuracy === "number") {
                totalAcc += p.best_accuracy;
                partCount++;
              }
              if (p.last_practiced) {
                const dateStr = new Date(p.last_practiced).toISOString().split("T")[0];
                practiceDates.add(dateStr);
              }
            });
          });

          const avgAccuracy = partCount > 0 ? Math.round(totalAcc / partCount) : 0;

          let rank = "Novice";
          if (masteredCount >= 20) rank = "Acharya";
          else if (masteredCount >= 10) rank = "Vidvan";
          else if (masteredCount >= 5) rank = "Abhyasi";
          else if (masteredCount >= 1) rank = "Seeker";

          // Calculate streak based on practice activity
          let streak = 0;
          if (practiceDates.size > 0) {
            const today = new Date();
            const formatLocalDate = (d) => {
              const year = d.getFullYear();
              const month = String(d.getMonth() + 1).padStart(2, "0");
              const day = String(d.getDate()).padStart(2, "0");
              return `${year}-${month}-${day}`;
            };

            let checkDate = new Date(today);
            let todayStr = formatLocalDate(checkDate);

            if (!practiceDates.has(todayStr)) {
              checkDate.setDate(checkDate.getDate() - 1);
            }

            while (practiceDates.has(formatLocalDate(checkDate))) {
              streak++;
              checkDate.setDate(checkDate.getDate() - 1);
            }
          }

          // Find most recent practiced shloka for quick resume
          if (records.length > 0) {
            const sorted = [...records].sort((a, b) => {
              const aLatest = Math.max(...(a.parts_completed || []).map(p => new Date(p.last_practiced || 0).getTime()), 0);
              const bLatest = Math.max(...(b.parts_completed || []).map(p => new Date(p.last_practiced || 0).getTime()), 0);
              return bLatest - aLatest;
            });
            if (sorted[0]?.shloka_id) {
              setRecentShlokaId(sorted[0].shloka_id);
            }
          }

          setStats({
            mastered: masteredCount,
            practicing: practicingCount,
            accuracy: avgAccuracy,
            rank,
            streak,
            loading: false
          });
        } else {
          setStats(prev => ({ ...prev, loading: false }));
        }
      } catch (err) {
        console.error("Error fetching user stats:", err);
        setStats(prev => ({ ...prev, loading: false }));
      }
    };

    fetchUserStats();
  }, [isLoaded, isSignedIn, user?.id, getToken]);

  return (
    <div className="home-container">
      {/* Background Ambience Elements */}
      <div className="bg-glow"></div>
      <div className="bg-glow-2"></div>
      
      {/* Main Content Area */}
      <main className="home-main">
        {/* Welcome Section */}
        <Motion.section
          className="welcome-section"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="welcome-text">
            <h2>{greeting}, <span className="highlight-text">{user?.firstName || "Seeker"}</span></h2>
            <p>Welcome back to your spiritual journey.</p>
          </div>
          <div className="streak-badge">
            <DiyaIcon size={20} className="flame-icon" />
            <span>{stats.loading ? "--" : `${stats.streak} Day Streak`}</span>
          </div>
        </Motion.section>

        {/* Shloka of the Day - Hero Card */}
        <Motion.section
          className="shloka-of-day"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        >
           <div className="shloka-card-inner glass-panel">
              <div className="card-header">
                <LotusIcon size={17} />
                <span>Shloka of the Day</span>
              </div>
              <h3 className="sanskrit-text">{shlokaOftheDay.sanskrit}</h3>
              <p className="translation-text">
                "{shlokaOftheDay.translation}"
              </p>
              <div className="card-footer">
                 <span className="source-text">— {shlokaOftheDay.source}</span>
                 {/* Link to the learn page */}
                 <Link to={`/learn/${shlokaOftheDay.id}`} className="home-primary-btn sm-btn" style={{textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                   <PlayCircle size={18} />
                   Learn Now
                 </Link>
              </div>
           </div>
        </Motion.section>

        {/* Quick Stats Grid */}
        <Motion.section
          className="stats-grid"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
           <div className="stat-card glass-panel">
              <BookCheck size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">{stats.loading ? "--" : stats.mastered}</span>
                 <span className="stat-label">Shlokas Mastered</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <AudioLines size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">{stats.loading ? "--" : stats.practicing}</span>
                 <span className="stat-label">Currently Practicing</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <Gauge size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">{stats.loading ? "--" : `${stats.accuracy}%`}</span>
                 <span className="stat-label">Accuracy Score</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <Crown size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">{stats.loading ? "--" : stats.rank}</span>
                 <span className="stat-label">Current Rank</span>
              </div>
           </div>
        </Motion.section>

        {/* Action Cards / Modules */}
        <Motion.section
          className="modules-grid"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
        >
            <div className="module-card glass-panel explore-library-module">
               <ExploreLibraryButton to="/library" />
               <p>Browse through ancient scriptures and mantras.</p>
            </div>

            <Link to={recentShlokaId ? `/learn/${recentShlokaId}` : (shlokaOftheDay.id !== "default" ? `/learn/${shlokaOftheDay.id}` : "/library")} className="module-card glass-panel">
               <div className="module-content">
                 <div className="module-icon-wrapper">
                    <PlayCircle size={28} />
                 </div>
                 <h3>Resume Practice</h3>
                 <p>{recentShlokaId ? "Continue your ongoing practice session." : "Start practicing with recommended shlokas."}</p>
               </div>
               <ArrowRight className="action-arrow" size={24} />
            </Link>
        </Motion.section>

      </main>
    </div>
  );
}

export default Home;
