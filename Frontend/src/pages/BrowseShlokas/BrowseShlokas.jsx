import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser, useAuth } from "@clerk/clerk-react";
import { 
  Search, 
  ChevronRight, 
  BookOpen, 
  Library as LibraryIcon,
  PlayCircle,
  Plus,
  Trash2
} from "lucide-react";
import "./styles/BrowseShlokasStyles.css";
import baseUrl from "../../../env";

function BrowseShlokas() {
  const navigate = useNavigate();
  const { user } = useUser();
  const { getToken } = useAuth();
  const currentUserId = user?.id || null;

  // Navigation State
  const [currentView, setCurrentView] = useState("library"); // 'library' | 'chapters' | 'verses'
  const [selectedSource, setSelectedSource] = useState(null);
  const [selectedChapter, setSelectedChapter] = useState(null);

  // Data State
  const [hierarchy, setHierarchy] = useState([]);
  const [shlokas, setShlokas] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMode, setSearchMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Pagination State
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const LIMIT = 20;


  const formatSourceName = (name) => {
    const nameMap = {
      'Bhagavatipadyapushpanjalistotra Mahishasuramardini Stotra': 'Mahishasurmardini Stotra',
      'Rudrashtakam by Tulasidasa)': 'Rudrashtakam',
      'Shivatandavastotra by Ravana': 'Shiva Tandava Stotra',
      'shivamahimna stotra ( puShpadanta )': 'Shiva Mahimna Stotra',
      'shrImadbhagavadgItA': 'Bhagavad Gita',
      'Shrivishnu Sahasranama Stotram': 'Vishnu Sahasranama'
    };
    return nameMap[name] || name;
  };

  // Fetch hierarchy on mount
  useEffect(() => {
    const fetchHierarchy = async () => {
      console.log("Fetching library hierarchy from:", `${baseUrl}/shloka/hierarchy`);
      setLoading(true);
      try {
        const response = await fetch(`${baseUrl}/shloka/hierarchy`);
        console.log("Hierarchy response status:", response.status);
        if (response.ok) {
          const data = await response.json();
          console.log("Fetched hierarchy data:", data);
          setHierarchy(data);
        } else {
          console.error("Hierarchy response not OK");
        }
      } catch (error) {
        console.error("Failed to fetch library hierarchy:", error);
      } finally {
        console.log("Hierarchy fetch completed, setting loading to false");
        setLoading(false);
      }
    };
    fetchHierarchy();
  }, []);

  // Fetch shlokas with pagination (Dedicated Browsing)
  const fetchVerses = async (initial = false) => {
    if (!selectedSource || selectedChapter === null) return;
    
    if (initial) {
      setLoading(true);
      setOffset(0);
      setShlokas([]);
    } else {
      setLoadingMore(true);
    }

    const currentOffset = initial ? 0 : offset + LIMIT;
    
    try {
      // Use the new dedicated browse endpoint
      const url = `${baseUrl}/shloka/browse?source=${encodeURIComponent(selectedSource)}&chapter=${selectedChapter}&skip=${currentOffset}&limit=${LIMIT}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        
        if (initial) {
          setShlokas(data);
        } else {
          setShlokas(prev => [...prev, ...data]);
        }
        
        setOffset(currentOffset);
        setHasMore(data.length === LIMIT);
      }
    } catch (error) {
      console.error("Failed to fetch verses:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Global Search Handler
  const handleGlobalSearch = async (initial = false) => {
    if (searchQuery.trim().length < 2) {
      setSearchMode(false);
      setSearchResults([]);
      return;
    }

    setSearchMode(true);
    if (initial) {
      setLoading(true);
      setOffset(0);
      setSearchResults([]);
    } else {
      setLoadingMore(true);
    }

    const currentOffset = initial ? 0 : offset + LIMIT;

    try {
      const url = `${baseUrl}/shloka/search?query=${encodeURIComponent(searchQuery)}&skip=${currentOffset}&limit=${LIMIT}`;
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        if (initial) {
          setSearchResults(data);
        } else {
          setSearchResults(prev => [...prev, ...data]);
        }
        setOffset(currentOffset);
        setHasMore(data.length === LIMIT);
      }
    } catch (error) {
      console.error("Global search failed:", error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Debounced search trigger
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim().length >= 2) {
        handleGlobalSearch(true);
      } else {
        setSearchMode(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Trigger fetch when chapter is selected
  useEffect(() => {
    if (selectedSource && selectedChapter !== null) {
      fetchVerses(true);
    }
  }, [selectedSource, selectedChapter]);

  // Navigation Handlers
  const handleSourceClick = (source) => {
    setSelectedSource(source);
    setCurrentView("chapters");
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChapterClick = (chapter) => {
    setSelectedChapter(chapter);
    setCurrentView("verses");
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToLibrary = () => {
    setCurrentView("library");
    setSelectedSource(null);
    setSelectedChapter(null);
    setSearchQuery("");
  };

  const handleBackToChapters = () => {
    setCurrentView("chapters");
    setSelectedChapter(null);
    setShlokas([]);
    setHasMore(true);
  };

  const getCurrentChapters = () => {
    const sourceData = hierarchy.find(h => h.source === selectedSource);
    return sourceData ? sourceData.chapters : [];
  };

  // Delete handler with confirmation
  const handleDeleteShloka = async (shlokaId, e) => {
    e.stopPropagation();
    e.preventDefault();

    if (!window.confirm("Are you sure you wish to remove this verse from the library? This action cannot be undone.")) {
      return;
    }

    setDeletingId(shlokaId);
    try {
      const token = await getToken();
      const response = await fetch(`${baseUrl}/shloka/${shlokaId}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (response.ok) {
        // Remove from both lists
        setShlokas(prev => prev.filter(s => s.id !== shlokaId));
        setSearchResults(prev => prev.filter(s => s.id !== shlokaId));
      } else {
        const err = await response.json().catch(() => ({}));
        alert(err.detail || "Failed to delete shloka.");
      }
    } catch (err) {
      alert("Unable to reach the server. Please check your connection.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="browse-container">
      {/* Dynamic Navigation Breadcrumbs */}
      <nav className="library-nav">
        {selectedSource ? (
          <span className="nav-item" onClick={handleBackToLibrary}>
            <LibraryIcon size={14} />
          </span>
        ) : null}

        {selectedSource && (
          <>
            <ChevronRight size={12} className="nav-separator" />
            <span className={`nav-item ${currentView === 'chapters' ? 'nav-active' : ''}`} onClick={handleBackToChapters}>
              {formatSourceName(selectedSource)}
            </span>
          </>
        )}

        {selectedChapter !== null && (
          <>
            <ChevronRight size={12} className="nav-separator" />
            <span className="nav-item nav-active">
              Adhyaya {selectedChapter}
            </span>
          </>
        )}
      </nav>

      {/* Creative Search Hero Section */}
      <section className="search-hero">
        <h1 className="main-title">
          {currentView === 'library' && "Gyaan Kosha"}
          {currentView === 'chapters' && formatSourceName(selectedSource)}
          {currentView === 'verses' && `Adhyaya ${selectedChapter}`}
        </h1>

        {currentView === 'library' && (
          <div className="search-glass">
            <Search className="search-icon-hero" size={20} />
            <input 
              type="text" 
              placeholder="Khoj: Scriptures, verses, or wisdom..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        )}
      </section>

      {/* Main Library Grid */}
      <main className="library-content">
        {loading ? (
          <div className="loading-state">
            <div className="sacred-loader"></div>
            <p>Revealing ancient wisdom...</p>
          </div>
        ) : (
          <>
            {/* View 0: Global Search Results */}
            {searchMode && (
              <div className="verse-list-container">
                <div className="search-results-header">
                  <span>Found {searchResults.length} relevant verses</span>
                </div>
                <div className="verse-list">
                  {searchResults.map((shloka, idx) => (
                    <div key={shloka.id || idx} className={`verse-row fade-in-up`}>
                      <div className="verse-idx-wide">
                        <span className="source-tag">{formatSourceName(shloka.source)}</span>
                        <span className="verse-num">Ch {shloka.chapter}, v {shloka.verse}</span>
                      </div>
                      <div className="verse-preview">
                        {shloka.text?.sanskrit || shloka.sanskrit}
                      </div>
                      <div className="verse-actions">
                        <Link to={`/learn/${shloka.id}`} className="learn-now-btn">
                          <PlayCircle size={16} />
                          Learn
                        </Link>
                        {currentUserId && shloka.added_by === currentUserId && (
                          <button
                            className={`delete-shloka-btn ${deletingId === shloka.id ? 'deleting' : ''}`}
                            onClick={(e) => handleDeleteShloka(shloka.id, e)}
                            disabled={deletingId === shloka.id}
                            title="Remove this verse"
                          >
                            <Trash2 size={14} className="delete-icon" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {hasMore && (
                  <div className="load-more-container">
                    <button className="load-more-btn" onClick={() => handleGlobalSearch()} disabled={loadingMore}>
                      {loadingMore ? <div className="btn-loader"></div> : <><Plus size={18} /> Load More Results</>}
                    </button>
                  </div>
                )}
                {searchResults.length === 0 && !loading && (
                  <div className="no-results">
                    <p>No verses found for "{searchQuery}". Try a broader topic.</p>
                  </div>
                )}
              </div>
            )}

            {/* View 1: Scriptures */}
            {currentView === 'library' && !searchMode && (
              <div className="scripture-grid">
                {hierarchy
                  .filter(item => {
                    const clean = formatSourceName(item.source).toLowerCase();
                    const raw = item.source.toLowerCase();
                    const q = searchQuery.toLowerCase();
                    return clean.includes(q) || raw.includes(q);
                  })
                  .map((item, idx) => (
                    <div 
                      key={item.source} 
                      className={`scripture-card fade-in-up stagger-${(idx % 4) + 1}`}
                      onClick={() => handleSourceClick(item.source)}
                    >
                      <BookOpen size={48} color="var(--sacred-amber)" />
                      <h2>{formatSourceName(item.source)}</h2>
                      <span className="scripture-meta">
                        {item.totalVerses} Shlokas • {item.chapters?.length || 1} Adhyayas
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {/* View 2: Chapters */}
            {currentView === 'chapters' && !searchMode && (
              <div className="chapter-grid">
                {getCurrentChapters().map((chapter, idx) => (
                  <div 
                    key={chapter} 
                    className={`chapter-folder fade-in-up stagger-${(idx % 4) + 1}`}
                    onClick={() => handleChapterClick(chapter)}
                  >
                    <span className="chapter-number">{chapter}</span>
                    <span className="chapter-label">Adhyaya</span>
                  </div>
                ))}
              </div>
            )}

            {/* View 3: Verses */}
            {currentView === 'verses' && !searchMode && (
              <div className="verse-list-container">
                <div className="verse-list">
                  {shlokas.map((shloka, idx) => (
                    <div key={shloka.id || idx} className={`verse-row fade-in-up stagger-${(idx % 4) + 1}`}>
                      <div className="verse-idx">{shloka.chapter}.{shloka.verse}</div>
                      <div className="verse-preview">
                        {shloka.text?.sanskrit || shloka.sanskrit}
                      </div>
                      <div className="verse-actions">
                        <Link to={`/learn/${shloka.id}`} className="learn-now-btn">
                          <PlayCircle size={16} />
                          Learn
                        </Link>
                        {currentUserId && shloka.added_by === currentUserId && (
                          <button
                            className={`delete-shloka-btn ${deletingId === shloka.id ? 'deleting' : ''}`}
                            onClick={(e) => handleDeleteShloka(shloka.id, e)}
                            disabled={deletingId === shloka.id}
                            title="Remove this verse"
                          >
                            <Trash2 size={14} className="delete-icon" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {hasMore && (
                  <div className="load-more-container">
                    <button 
                      className="load-more-btn" 
                      onClick={() => fetchVerses()} 
                      disabled={loadingMore}
                    >
                      {loadingMore ? (
                        <div className="btn-loader"></div>
                      ) : (
                        <>
                          <Plus size={18} />
                          Load More Shlokas
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default BrowseShlokas;