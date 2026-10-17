import sys
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app.services.evaluation_service import align_and_evaluate

def run_tests():
    print("=" * 60)
    print("TESTING SANSKRIT EVALUATION & ALIGNMENT ALGORITHM")
    print("=" * 60)

    target_shloka = "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन । मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥"

    # Test Case 1: Perfect Match
    print("\n--- Test 1: Perfect Match ---")
    spoken_1 = "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि"
    res_1 = align_and_evaluate(target_shloka, spoken_1)
    print(f"Overall Accuracy: {res_1['overall_accuracy']}%")
    print(f"Correct: {res_1['correct_count']}/{res_1['target_words_count']}")
    assert res_1['overall_accuracy'] >= 98.0, "Perfect match should have score >= 98%"

    # Test Case 2: Minor Mispronunciations
    print("\n--- Test 2: Minor Mispronunciations ---")
    # "माँ" instead of "मा", "फलेशु" instead of "फलेषु", "कदाचना" instead of "कदाचन"
    spoken_2 = "कर्मण्येवाधिकारस्ते माँ फलेशु कदाचना मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि"
    res_2 = align_and_evaluate(target_shloka, spoken_2)
    print(f"Overall Accuracy: {res_2['overall_accuracy']}%")
    print("Word Evaluations:")
    for ev in res_2['evaluations'][:5]:
        print(f"  Word: {ev['word']} | Spoken: {ev['spoken']} | Status: {ev['status']} | Score: {ev['score']}%")
    assert 70.0 <= res_2['overall_accuracy'] < 98.0, "Minor errors should result in 70-98%"

    # Test Case 3: Dropped Word (Missed "फलेषु")
    print("\n--- Test 3: Dropped Word (Omitted 'फलेषु') ---")
    spoken_3 = "कर्मण्येवाधिकारस्ते मा कदाचन मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि"
    res_3 = align_and_evaluate(target_shloka, spoken_3)
    print(f"Overall Accuracy: {res_3['overall_accuracy']}%")
    phaleshu_eval = [e for e in res_3['evaluations'] if e['word'] == 'फलेषु'][0]
    print(f"  Omitted Word 'फलेषु' evaluation: Status={phaleshu_eval['status']}, Score={phaleshu_eval['score']}%")
    assert phaleshu_eval['score'] == 0.0, "Omitted word should have 0 score"
    assert phaleshu_eval['status'] == 'incorrect', "Omitted word should be incorrect"

    # Test Case 4: Extra / Repeated Words
    print("\n--- Test 4: Extra / Repeated Words ---")
    spoken_4 = "कर्मण्येवाधिकारस्ते मा मा फलेषु कदाचन"
    short_target = "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन"
    res_4 = align_and_evaluate(short_target, spoken_4)
    print(f"Overall Accuracy: {res_4['overall_accuracy']}%")
    print("Word Evaluations:")
    for ev in res_4['evaluations']:
        print(f"  Word: {ev['word']} | Spoken: {ev['spoken']} | Status: {ev['status']} | Score: {ev['score']}%")
    assert res_4['overall_accuracy'] >= 90.0, "Repeated word shouldn't ruin alignment of other words"

    print("\n[SUCCESS] ALL EVALUATION ALGORITHM TESTS PASSED!")

if __name__ == "__main__":
    run_tests()
