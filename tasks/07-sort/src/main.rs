use std::cmp::Ordering;
use std::env;
use std::fs;
use std::io::{self, Read, Write};
use std::process;

struct Options {
    reverse: bool,
    numeric: bool,
    unique: bool,
    file: Option<String>,
}

fn parse_args() -> Result<Options, String> {
    let mut opts = Options {
        reverse: false,
        numeric: false,
        unique: false,
        file: None,
    };

    let mut end_of_options = false;
    for arg in env::args().skip(1) {
        if !end_of_options && arg == "--" {
            end_of_options = true;
            continue;
        }

        if !end_of_options && arg.starts_with('-') && arg.len() > 1 {
            for ch in arg[1..].chars() {
                match ch {
                    'r' => opts.reverse = true,
                    'n' => opts.numeric = true,
                    'u' => opts.unique = true,
                    _ => return Err(format!("invalid option -- '{}'", ch)),
                }
            }
        } else if opts.file.is_some() {
            return Err(format!("extra operand '{}'", arg));
        } else {
            opts.file = Some(arg);
        }
    }

    Ok(opts)
}

struct NumberKey {
    negative: bool,
    digits: String,
}

impl NumberKey {
    fn parse(line: &str) -> Self {
        let trimmed = line.trim_start();
        let bytes = trimmed.as_bytes();
        let mut idx = 0;
        let mut negative = false;

        if idx < bytes.len() && (bytes[idx] == b'-' || bytes[idx] == b'+') {
            negative = bytes[idx] == b'-';
            idx += 1;
        }

        let start = idx;
        while idx < bytes.len() && bytes[idx].is_ascii_digit() {
            idx += 1;
        }

        if start == idx {
            return NumberKey {
                negative: false,
                digits: String::new(),
            };
        }

        let digits = &trimmed[start..idx];
        let stripped = digits.trim_start_matches('0');
        if stripped.is_empty() {
            negative = false;
        }

        NumberKey {
            negative,
            digits: stripped.to_string(),
        }
    }

    fn compare(&self, other: &Self) -> Ordering {
        if self.digits.is_empty() && other.digits.is_empty() {
            return Ordering::Equal;
        }

        match (self.negative, other.negative) {
            (true, false) => Ordering::Less,
            (false, true) => Ordering::Greater,
            (false, false) => self
                .digits
                .len()
                .cmp(&other.digits.len())
                .then_with(|| self.digits.cmp(&other.digits)),
            (true, true) => other
                .digits
                .len()
                .cmp(&self.digits.len())
                .then_with(|| other.digits.cmp(&self.digits)),
        }
    }
}

struct SortLine {
    text: String,
    number: NumberKey,
}

fn run() -> Result<(), String> {
    let opts = parse_args()?;
    let mut input = String::new();

    match &opts.file {
        Some(path) if path != "-" => {
            input = fs::read_to_string(path).map_err(|e| format!("{}: {}", path, e))?;
        }
        _ => {
            io::stdin()
                .read_to_string(&mut input)
                .map_err(|e| format!("-: {}", e))?;
        }
    }

    let mut lines: Vec<SortLine> = input
        .lines()
        .map(|line| SortLine {
            text: line.to_string(),
            number: NumberKey::parse(line),
        })
        .collect();

    lines.sort_by(|a, b| {
        let ordering = if opts.numeric {
            a.number
                .compare(&b.number)
                .then_with(|| a.text.cmp(&b.text))
        } else {
            a.text.cmp(&b.text)
        };

        if opts.reverse {
            ordering.reverse()
        } else {
            ordering
        }
    });

    if opts.unique {
        lines.dedup_by(|a, b| a.text == b.text);
    }

    let stdout = io::stdout();
    let mut writer = io::BufWriter::new(stdout.lock());
    for line in &lines {
        writeln!(writer, "{}", line.text).map_err(|e| e.to_string())?;
    }
    writer.flush().map_err(|e| e.to_string())?;

    Ok(())
}

fn main() {
    if let Err(message) = run() {
        eprintln!("sort: {}", message);
        process::exit(1);
    }
}
