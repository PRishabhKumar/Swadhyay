import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useUser, UserButton } from "@clerk/clerk-react";
import { 
  BookOpen, 
  Sparkles, 
  Flame, 
  PlayCircle, 
  Library, 
  Target, 
  Award, 
  ArrowRight 
} from "lucide-react";
import SwastikIcon from "../../components/SwastikIcon";
import "./Home.css";
import baseUrl from "../../../env"

function Home() {
  const { user, isLoaded } = useUser();
  const [greeting, setGreeting] = useState("");
  // state variable for the shloka of the day
  const [shlokaOftheDay  , setshlokaOftheDay  ] = useState({
    sanskrit: "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।",
    translation: "You have a right to perform your prescribed duty, but you are not entitled to the fruits of action.",
    source: "Bhagavad Gita 2.47",
    id: "default"
  })



  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Suprabhat"); // Good Morning in Hindi/Sanskrit
    else if (hour < 18) setGreeting("Shubh Dophar"); // Good Afternoon
    else setGreeting("Shubh Sandhya"); // Good Evening
    // function to fetch a random shloka as the shloka of the day
    const getShlokaOfTheDay = async()=>{
      try{
        console.log("Fetching shloka of the day from:", `${baseUrl}/shloka/random`);
        const response = await fetch(`${baseUrl}/shloka/random`)
        console.log("Response status:", response.status);
        if(response.ok){
          const data = await response.json()
          console.log("Fetched shloka data:", data);
          setshlokaOftheDay  ({
            sanskrit: data.text?.sanskrit || data.sanskrit || data.text,
            translation: data.overall_meaning || data.meaning,
            source: `${data.source || "Anonymous"} ${data.chapter}.${data.verse}`,
            id: data.id || data._id
          })
        } else {
          console.error("Response not OK");
        }
      }
      catch(error){
        console.error("This error occured in fetching the shloka of the day...", error)
      }
    }

    getShlokaOfTheDay();
  }, []);

  return (
    <div className="home-container">
      {/* Background Ambience Elements */}
      <div className="bg-glow"></div>
      <div className="bg-glow-2"></div>
      
      {/* Main Content Area */}
      <main className="home-main">
        {/* Welcome Section */}
        <section className="welcome-section fade-in">
          <div className="welcome-text">
            <h2>{greeting}, <span className="highlight-text">{user?.firstName || "Seeker"}</span></h2>
            <p>Welcome back to your spiritual journey.</p>
          </div>
          <div className="streak-badge float-anim">
            <Flame size={20} className="flame-icon" />
            <span>3 Day Streak</span>
          </div>
        </section>

        {/* Shloka of the Day - Hero Card */}
        <section className="shloka-of-day fade-in delay-1">
           <div className="shloka-card-inner glass-panel">
              <div className="card-header">
                <Sparkles size={16} />
                <span>Shloka of the Day</span>
              </div>
              <h3 className="sanskrit-text">{shlokaOftheDay .sanskrit}</h3>
              <p className="translation-text">
                "{shlokaOftheDay .translation}"
              </p>
              <div className="card-footer">
                 <span className="source-text">— {shlokaOftheDay .source}</span>
                 {/* Replaced button with Link to the learn page */}
                 <Link to={`/learn/${shlokaOftheDay .id}`} className="home-primary-btn sm-btn" style={{textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                   <PlayCircle size={18} />
                   Learn Now
                 </Link>
              </div>
           </div>
        </section>

        {/* Quick Stats Grid */}
        <section className="stats-grid fade-in delay-2">
           <div className="stat-card glass-panel">
              <BookOpen size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">12</span>
                 <span className="stat-label">Shlokas Mastered</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <Target size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">85%</span>
                 <span className="stat-label">Accuracy Score</span>
              </div>
           </div>
           <div className="stat-card glass-panel">
              <Award size={28} className="stat-icon" />
              <div className="stat-info">
                 <span className="stat-value">Novice</span>
                 <span className="stat-label">Current Rank</span>
              </div>
           </div>
        </section>

        {/* Action Cards / Modules */}
        <section className="modules-grid fade-in delay-3">
            <Link to="/library" className="module-card glass-panel">
               <div className="module-content">
                 <div className="module-icon-wrapper">
                    <Library size={28} />
                 </div>
                 <h3>Explore Library</h3>
                 <p>Browse through ancient scriptures and mantras.</p>
               </div>
               <ArrowRight className="action-arrow" size={24} />
            </Link>

            <Link to="/practice" className="module-card glass-panel">
               <div className="module-content">
                 <div className="module-icon-wrapper">
                    <PlayCircle size={28} />
                 </div>
                 <h3>Resume Practice</h3>
                 <p>Continue from where you left off yesterday.</p>
               </div>
               <ArrowRight className="action-arrow" size={24} />
            </Link>
        </section>

      </main>
    </div>
  );
}

export default Home;