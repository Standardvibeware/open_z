# Candidate filter for zai-org/feedback issues.
# Input: an array of GitHub issue objects. Output: tab-separated number, title, url.

def excluded_text:
  test("billing|account|oauth|captcha|chat\\.z\\.ai|start plan|coding plan|token plan|3012|405|suspend|purchase|invoice|duplicate|stale"; "i");

def kept_surface:
  test("desktop|cli|provider|model|stream|mcp|worktree|tui|hook"; "i");

# Predominantly ASCII: at most 20% non-ASCII code points in the title.
def mostly_ascii:
  . as $text
  | ($text | length) as $length
  | if $length == 0 then true
    else (($text | explode | map(select(. > 127)) | length) / $length) <= 0.2
    end;

def is_bug:
  (([.labels[]?.name] | any(.[]; test("bug"; "i")))
   or ((.title // "") | test("\\[Bug\\]"; "i")));

.[]
| select(.pull_request == null)
| select(is_bug)
| select(((.title // "") | excluded_text) | not)
| select((.title // "") | mostly_ascii)
| select((((.title // "") + " " + (.body // ""))) | kept_surface)
| [.number, (.title // ""), (.html_url // "")]
| @tsv
