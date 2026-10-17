import re
from typing import List, Dict, Any, Optional, Tuple
from app.services.transliteration_service import convert_to_iast

def clean_sanskrit_tokens(text: str) -> List[str]:
    """
    Cleans and tokenizes Sanskrit text into individual words.
    Strips bracket contents, numbers, dandas, and punctuation.
    """
    if not text:
        return []
    
    # Strip contents within brackets
    text = re.sub(r'\([^)]*\)', '', text)
    text = re.sub(r'\[[^\]]*\]', '', text)
    text = re.sub(r'\{[^}]*\}', '', text)
    
    # Strip dandas and punctuation
    text = re.sub(r'[।॥।॥]', ' ', text)
    text = re.sub(r'[\d०-९]', '', text)
    text = re.sub(r'[!?,.:;\"\'\-\(\)\[\]\{\}\/\\_+=*&^%$#@~`><|]', ' ', text)
    
    # Split by whitespace and strip each token
    tokens = [t.strip() for t in text.split() if t.strip()]
    return tokens

def levenshtein_distance(s1: str, s2: str) -> int:
    """
    Computes standard Levenshtein edit distance between two strings.
    """
    if len(s1) < len(s2):
        return levenshtein_distance(s2, s1)
    if len(s2) == 0:
        return len(s1)
    
    previous_row = list(range(len(s2) + 1))
    for i, c1 in enumerate(s1):
        current_row = [i + 1]
        for j, c2 in enumerate(s2):
            insertions = previous_row[j + 1] + 1
            deletions = current_row[j] + 1
            substitutions = previous_row[j] + (c1 != c2)
            current_row.append(min(insertions, deletions, substitutions))
        previous_row = current_row
    return previous_row[-1]

def normalize_iast(iast_str: str) -> str:
    """
    Normalizes IAST string for phonetic comparison:
    - Lowercase
    - Strip whitespace and accents/hyphens
    - Standardize common phonetic variants (anusvara variations m / ṃ / ṁ)
    """
    s = iast_str.lower().strip()
    s = re.sub(r'[ \-\']', '', s)
    # Standardize anusvara representation
    s = s.replace('ṃ', 'm').replace('ṁ', 'm')
    return s

def calculate_word_similarity(target_word: str, spoken_word: str) -> Tuple[float, str, str]:
    """
    Calculates phonetic similarity percentage between target Sanskrit word and spoken Sanskrit word
    using IAST transliteration and normalized Levenshtein distance.
    Returns: (score_0_to_100, target_iast, spoken_iast)
    """
    if not target_word and not spoken_word:
        return 100.0, "", ""
    if not target_word or not spoken_word:
        t_iast = convert_to_iast(target_word) if target_word else ""
        s_iast = convert_to_iast(spoken_word) if spoken_word else ""
        return 0.0, t_iast, s_iast
    
    target_iast = convert_to_iast(target_word)
    spoken_iast = convert_to_iast(spoken_word)
    
    norm_target = normalize_iast(target_iast)
    norm_spoken = normalize_iast(spoken_iast)
    
    if norm_target == norm_spoken:
        return 100.0, target_iast, spoken_iast
    
    max_len = max(len(norm_target), len(norm_spoken))
    if max_len == 0:
        return 100.0, target_iast, spoken_iast
        
    dist = levenshtein_distance(norm_target, norm_spoken)
    sim = max(0.0, 1.0 - (dist / max_len))
    score = round(sim * 100.0, 1)
    return score, target_iast, spoken_iast

def align_and_evaluate(target_text: str, spoken_text: str) -> Dict[str, Any]:
    """
    Aligns spoken chanting with target shloka using Needleman-Wunsch global sequence alignment
    and evaluates pronunciation score for each target word.
    """
    target_words = clean_sanskrit_tokens(target_text)
    spoken_words = clean_sanskrit_tokens(spoken_text)
    
    if not target_words:
        return {
            "overall_accuracy": 0.0,
            "transcription": spoken_text,
            "evaluations": [],
            "target_words_count": 0,
            "spoken_words_count": len(spoken_words),
            "correct_count": 0,
            "mispronounced_count": 0,
            "incorrect_count": 0
        }
        
    if not spoken_words:
        # User spoke nothing or ASR returned empty
        evaluations = []
        for w in target_words:
            t_iast = convert_to_iast(w)
            evaluations.append({
                "word": w,
                "spoken": None,
                "status": "incorrect",
                "score": 0.0,
                "target_iast": t_iast,
                "spoken_iast": None
            })
        return {
            "overall_accuracy": 0.0,
            "transcription": spoken_text or "",
            "evaluations": evaluations,
            "target_words_count": len(target_words),
            "spoken_words_count": 0,
            "correct_count": 0,
            "mispronounced_count": 0,
            "incorrect_count": len(target_words)
        }

    N = len(target_words)
    M = len(spoken_words)
    
    # Precompute pairwise similarity matrix (scaled between 0.0 and 1.0)
    sim_matrix = [[0.0] * M for _ in range(N)]
    for i in range(N):
        for j in range(M):
            score, _, _ = calculate_word_similarity(target_words[i], spoken_words[j])
            sim_matrix[i][j] = score / 100.0

    # Needleman-Wunsch DP alignment
    # dp[i][j] represents max alignment score for target[:i] and spoken[:j]
    GAP_PENALTY = -1.0
    dp = [[0.0] * (M + 1) for _ in range(N + 1)]
    
    for i in range(1, N + 1):
        dp[i][0] = i * GAP_PENALTY
    for j in range(1, M + 1):
        dp[0][j] = j * GAP_PENALTY
        
    for i in range(1, N + 1):
        for j in range(1, M + 1):
            sim = sim_matrix[i - 1][j - 1]
            # Match score function: high similarity yields positive reward, low similarity yields negative
            match_score = (sim * 3.0) - 1.2
            
            score_diag = dp[i - 1][j - 1] + match_score
            score_up = dp[i - 1][j] + GAP_PENALTY    # Target word missed
            score_left = dp[i][j - 1] + GAP_PENALTY  # Extra spoken word
            
            dp[i][j] = max(score_diag, score_up, score_left)

    # Traceback to extract alignment pairs
    i, j = N, M
    # aligned_pairs stores tuples of (target_idx_or_None, spoken_idx_or_None)
    aligned_pairs = []
    
    while i > 0 or j > 0:
        if i > 0 and j > 0:
            sim = sim_matrix[i - 1][j - 1]
            match_score = (sim * 3.0) - 1.2
            if abs(dp[i][j] - (dp[i - 1][j - 1] + match_score)) < 1e-6:
                aligned_pairs.append((i - 1, j - 1))
                i -= 1
                j -= 1
                continue
        if i > 0 and abs(dp[i][j] - (dp[i - 1][j] + GAP_PENALTY)) < 1e-6:
            aligned_pairs.append((i - 1, None))
            i -= 1
        else:
            aligned_pairs.append((None, j - 1))
            j -= 1

    aligned_pairs.reverse()

    # Map target indices to spoken indices
    # Also handle sandhi splits: if a target word is aligned to None, but adjacent to a spoken word that matches both or
    # if consecutive spoken words match a target word
    target_to_spoken: Dict[int, Optional[int]] = {}
    for t_idx, s_idx in aligned_pairs:
        if t_idx is not None:
            target_to_spoken[t_idx] = s_idx

    evaluations = []
    total_score = 0.0

    for idx, target_w in enumerate(target_words):
        s_idx = target_to_spoken.get(idx)
        
        spoken_w = spoken_words[s_idx] if s_idx is not None else None
        
        # Check if concatenating with adjacent spoken word yields significantly better match (Sandhi split handling)
        if s_idx is not None:
            # Check merge with next spoken word if next target is missed or distant
            if s_idx + 1 < M:
                combined_spoken = f"{spoken_w} {spoken_words[s_idx + 1]}"
                comb_score, comb_tiast, comb_siast = calculate_word_similarity(target_w, combined_spoken)
                curr_score, curr_tiast, curr_siast = calculate_word_similarity(target_w, spoken_w)
                if comb_score > curr_score and comb_score >= 80.0:
                    spoken_w = combined_spoken

        if spoken_w:
            score, t_iast, s_iast = calculate_word_similarity(target_w, spoken_w)
        else:
            score = 0.0
            t_iast = convert_to_iast(target_w)
            s_iast = None
            
        if score >= 90.0:
            status = "correct"
        elif score >= 60.0:
            status = "mispronounced"
        else:
            status = "incorrect"

        evaluations.append({
            "word": target_w,
            "spoken": spoken_w,
            "status": status,
            "score": score,
            "target_iast": t_iast,
            "spoken_iast": s_iast
        })
        total_score += score

    overall_accuracy = round(total_score / len(target_words), 1) if target_words else 0.0

    return {
        "overall_accuracy": overall_accuracy,
        "transcription": spoken_text,
        "evaluations": evaluations,
        "target_words_count": len(target_words),
        "spoken_words_count": len(spoken_words),
        "correct_count": sum(1 for e in evaluations if e["status"] == "correct"),
        "mispronounced_count": sum(1 for e in evaluations if e["status"] == "mispronounced"),
        "incorrect_count": sum(1 for e in evaluations if e["status"] == "incorrect")
    }

# Alias for API compatibility
evaluate_shloka_pronunciation = align_and_evaluate
