import json
import os
from collections import defaultdict, Counter

def load_json_data(file_path, output_file):
    """
    Load JSON data from a file path
    """
    try:
        with open(file_path, 'r', encoding='utf-8') as file:
            data = json.load(file)
        with open(output_file, 'a', encoding='utf-8') as f:
            f.write(f"Successfully loaded {len(data)} records from {file_path}\n")
        return data
    except FileNotFoundError:
        with open(output_file, 'a', encoding='utf-8') as f:
            f.write(f"Error: File not found at {file_path}\n")
        return None
    except json.JSONDecodeError as e:
        with open(output_file, 'a', encoding='utf-8') as f:
            f.write(f"Error: Invalid JSON format - {e}\n")
        return None
    except Exception as e:
        with open(output_file, 'a', encoding='utf-8') as f:
            f.write(f"Error loading file: {e}\n")
        return None

def analyze_jackpot_special_pairs(data):
    """
    Analyze which jackpot numbers are most frequently paired with each special number
    """
    # Dictionary to store jackpot numbers for each special number
    special_jackpot_pairs = defaultdict(list)
    
    # Process each lottery draw
    for draw in data:
        special_num = draw['special']
        jackpot_nums = draw['jackpot']
        
        # Add all jackpot numbers for this special number
        special_jackpot_pairs[special_num].extend(jackpot_nums)
    
    # Find the most frequent jackpot number for each special number
    results = {}
    
    for special_num, jackpot_list in special_jackpot_pairs.items():
        # Count frequency of each jackpot number
        counter = Counter(jackpot_list)
        most_common = counter.most_common()
        
        results[special_num] = {
            'most_frequent': most_common[0] if most_common else None,
            'all_frequencies': most_common,
            'total_appearances': len(jackpot_list)
        }
    
    return results

def write_analysis_results(results, output_file):
    """
    Write the analysis results to a file
    """
    with open(output_file, 'a', encoding='utf-8') as f:
        f.write("JACKPOT NUMBERS MOST PAIRED WITH EACH SPECIAL NUMBER\n")
        f.write("=" * 60 + "\n")
        
        # Sort by special number for better readability
        for special_num in sorted(results.keys(), key=int):
            data = results[special_num]
            
            if data['most_frequent']:
                most_freq_num, count = data['most_frequent']
                percentage = (count / data['total_appearances']) * 100
                
                f.write(f"\nSpecial Number: {special_num}\n")
                f.write(f"Most paired jackpot number: {most_freq_num} ({count} times, {percentage:.1f}%)\n")
                f.write(f"Total appearances of special {special_num}: {data['total_appearances']}\n")
                
                # Show top 3 most frequent jackpot numbers
                f.write("Top 3 jackpot numbers for this special:\n")
                for i, (jackpot_num, freq) in enumerate(data['all_frequencies'][:3], 1):
                    pct = (freq / data['total_appearances']) * 100
                    f.write(f"  {i}. {jackpot_num}: {freq} times ({pct:.1f}%)\n")

def write_special_number_stats(data, output_file):
    """
    Write basic statistics about special numbers to file
    """
    special_counter = Counter(draw['special'] for draw in data)
    
    with open(output_file, 'a', encoding='utf-8') as f:
        f.write("\nSPECIAL NUMBER FREQUENCY\n")
        f.write("=" * 30 + "\n")
        for special_num, count in special_counter.most_common():
            f.write(f"Special {special_num}: {count} times\n")

def main(json_file_path):
    """
    Main function to run the complete analysis
    """
    output_file = "sl.txt"
    
    # Clear the output file at the start
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write("Lottery Number Pairing Analysis Results\n")
        f.write("=" * 40 + "\n\n")
    
    # Load data from JSON file
    data = load_json_data(json_file_path, output_file)
    
    if data is None:
        return
    
    # Run analysis
    with open(output_file, 'a', encoding='utf-8') as f:
        f.write("Starting lottery number pairing analysis...\n\n")
    
    results = analyze_jackpot_special_pairs(data)
    write_analysis_results(results, output_file)
    write_special_number_stats(data, output_file)
    
    # Write completion message
    with open(output_file, 'a', encoding='utf-8') as f:
        f.write(f"\nAnalysis complete. Results saved to {output_file}\n")
    
    print(f"Analysis complete. Results saved to {output_file}")

# Main execution
if __name__ == "__main__":
    # Example usage with different directory paths
    
    # Option 1: Relative path
    json_file_path = "../data/lottery_data.json"
    
    # Option 2: Absolute path (uncomment and modify as needed)
    # json_file_path = "/path/to/your/directory/lottery_data.json"
    
    # Option 3: Current directory
    # json_file_path = "lottery_data.json"
    
    # Option 4: Different drive on Windows
    # json_file_path = "D:/data/lottery_data.json"
    
    # You can also pass the path as a command line argument
    import sys
    if len(sys.argv) > 1:
        json_file_path = sys.argv[1]
        print(f"Using file path from command line: {json_file_path}")
    else:
        print(f"Using default file path: {json_file_path}")
        print("You can also pass the file path as a command line argument:")
        print("python script.py /path/to/your/lottery_data.json")
    
    main(json_file_path)