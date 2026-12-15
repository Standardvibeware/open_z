use std::io::{self, BufRead, Write};

fn initial_board() -> [[char; 8]; 8] {
    let mut board = [['.'; 8]; 8];
    for rank in 0..8 {
        for file in 0..8 {
            if (file + rank) % 2 == 0 {
                if rank < 3 {
                    board[rank][file] = 'r';
                } else if rank >= 5 {
                    board[rank][file] = 'b';
                }
            }
        }
    }
    board
}

fn is_red(piece: char) -> bool {
    piece == 'r' || piece == 'R'
}

fn is_black(piece: char) -> bool {
    piece == 'b' || piece == 'B'
}

fn parse_square(s: &str) -> Option<(usize, usize)> {
    let bytes = s.as_bytes();
    if bytes.len() != 2 {
        return None;
    }
    if !(b'a'..=b'h').contains(&bytes[0]) || !(b'1'..=b'8').contains(&bytes[1]) {
        return None;
    }
    let file = (bytes[0] - b'a') as usize;
    let rank = (bytes[1] - b'1') as usize;
    if (file + rank) % 2 != 0 {
        return None;
    }
    Some((file, rank))
}

fn promoted(piece: char, rank: usize) -> char {
    match piece {
        'r' if rank == 7 => 'R',
        'b' if rank == 0 => 'B',
        _ => piece,
    }
}

fn apply_move(board: &mut [[char; 8]; 8], turn: &str, from: &str, to: &str) -> bool {
    let Some((from_file, from_rank)) = parse_square(from) else {
        return false;
    };
    let Some((to_file, to_rank)) = parse_square(to) else {
        return false;
    };

    let piece = board[from_rank][from_file];
    let belongs = match turn {
        "red" => is_red(piece),
        "black" => is_black(piece),
        _ => false,
    };
    if !belongs {
        return false;
    }
    if board[to_rank][to_file] != '.' {
        return false;
    }

    let d_file = to_file as isize - from_file as isize;
    let d_rank = to_rank as isize - from_rank as isize;
    if d_file.abs() != d_rank.abs() {
        return false;
    }

    let distance = d_file.abs();
    if distance == 1 {
        if piece == 'r' && d_rank != 1 {
            return false;
        }
        if piece == 'b' && d_rank != -1 {
            return false;
        }
        board[from_rank][from_file] = '.';
        board[to_rank][to_file] = promoted(piece, to_rank);
        true
    } else if distance == 2 {
        let mid_file = (from_file as isize + d_file / 2) as usize;
        let mid_rank = (from_rank as isize + d_rank / 2) as usize;
        let middle = board[mid_rank][mid_file];
        let opponent = match turn {
            "red" => is_black(middle),
            "black" => is_red(middle),
            _ => false,
        };
        if !opponent {
            return false;
        }
        board[from_rank][from_file] = '.';
        board[mid_rank][mid_file] = '.';
        board[to_rank][to_file] = promoted(piece, to_rank);
        true
    } else {
        false
    }
}

fn parse_board(rows_str: &str) -> Option<[[char; 8]; 8]> {
    let rows: Vec<&str> = rows_str.split('/').collect();
    if rows.len() != 8 {
        return None;
    }
    let mut board = [['.'; 8]; 8];
    for (row_index, row) in rows.iter().enumerate() {
        if row.chars().count() != 8 {
            return None;
        }
        let rank = 7 - row_index;
        for (file, piece) in row.chars().enumerate() {
            if !matches!(piece, '.' | 'r' | 'R' | 'b' | 'B') {
                return None;
            }
            board[rank][file] = piece;
        }
    }
    Some(board)
}

fn main() {
    let stdin = io::stdin();
    let mut out = io::BufWriter::new(io::stdout().lock());
    let mut board = initial_board();
    let mut turn = String::from("red");

    for line_result in stdin.lock().lines() {
        let line = match line_result {
            Ok(line) => line,
            Err(_) => break,
        };
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let parts: Vec<&str> = trimmed.split_whitespace().collect();

        match parts[0] {
            "board" => {
                if parts.len() != 1 {
                    writeln!(out, "error: invalid command").unwrap();
                } else {
                    for rank in (0..8).rev() {
                        let row: String = board[rank].iter().collect();
                        writeln!(out, "{}", row).unwrap();
                    }
                }
            }
            "turn" => {
                if parts.len() != 1 {
                    writeln!(out, "error: invalid command").unwrap();
                } else {
                    writeln!(out, "{}", turn).unwrap();
                }
            }
            "move" => {
                if parts.len() != 3 {
                    writeln!(out, "error: invalid command").unwrap();
                } else if apply_move(&mut board, &turn, parts[1], parts[2]) {
                    writeln!(out, "ok").unwrap();
                    turn = if turn == "red" {
                        String::from("black")
                    } else {
                        String::from("red")
                    };
                } else {
                    writeln!(out, "error: invalid move").unwrap();
                }
            }
            "load" => {
                if parts.len() != 2 {
                    writeln!(out, "error: invalid command").unwrap();
                } else if let Some(new_board) = parse_board(parts[1]) {
                    board = new_board;
                } else {
                    writeln!(out, "error: invalid command").unwrap();
                }
            }
            "set-turn" => {
                if parts.len() != 2 || (parts[1] != "red" && parts[1] != "black") {
                    writeln!(out, "error: invalid command").unwrap();
                } else {
                    turn = parts[1].to_string();
                }
            }
            "quit" => {
                if parts.len() == 1 {
                    break;
                } else {
                    writeln!(out, "error: invalid command").unwrap();
                }
            }
            _ => {
                writeln!(out, "error: invalid command").unwrap();
            }
        }
    }

    let _ = out.flush();
}
