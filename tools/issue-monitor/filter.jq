# Candidate filter for zai-org/feedback issues.
# Input: an array of GitHub issue objects. Output: tab-separated number, title, url.

def excluded_text:
  test("billing|account|oauth|captcha|chat\\.z\\.ai|start plan|coding plan|token plan|3012|405|suspend|purchase|invoice|duplicate|stale|telegram|mobile|marketing|weekend build|rewards|pro plan|usage page"; "i");

def kept_surface:
  test("desktop|cli|provider|model|stream|mcp|worktree|tui|hook"; "i");

# Skip titles containing Han characters; the tracker is mostly Chinese and those
# reports rarely carry an English repro this monitor can act on.
def has_han:
  explode | any(.[]; . >= 19968 and . <= 40959);

def recent($days):
  ((.updated_at // .created_at // "") | fromdateiso8601? // 0) > (now - ($days * 86400));

def is_bug:
  (([.labels[]?.name] | any(.[]; test("bug"; "i")))
   or ((.title // "") | test("\\[Bug\\]"; "i")));

.[]
| select(.pull_request == null)
| select(is_bug)
| select(((.title // "") | excluded_text) | not)
| select((.title // "") | has_han | not)
| select(recent($maxAgeDays))
| select((((.title // "") + " " + (.body // ""))) | kept_surface)
| .title = ((.title // "") | gsub("[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]"; ""))
| [.number, (.title // ""), (.html_url // "")]
| @tsv
