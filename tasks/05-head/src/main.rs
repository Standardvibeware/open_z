use std::convert::TryFrom;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::io::{self, Read, Write};
use std::process;

enum Limit {
    First(u64),
    AllButLast(u64),
}

fn die(message: &str) -> ! {
    eprintln!("head_rs: {}", message);
    process::exit(1);
}

fn parse_count(s: &str) -> Result<Limit, String> {
    if s.is_empty() {
        return Err("invalid number of lines".to_string());
    }

    let (negative, digits) = match s.as_bytes()[0] {
        b'-' => (true, &s[1..]),
        b'+' => (false, &s[1..]),
        _ => (false, s),
    };

    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return Err(format!("invalid number of lines: {}", s));
    }

    let n = digits
        .parse::<u64>()
        .map_err(|_| format!("invalid number of lines: {}", s))?;

    if negative {
        Ok(Limit::AllButLast(n))
    } else {
        Ok(Limit::First(n))
    }
}

fn to_usize(n: u64) -> usize {
    usize::try_from(n).unwrap_or(usize::MAX)
}

fn main() {
    let args: Vec<OsString> = env::args_os().skip(1).collect();
    let mut limit = Limit::First(10);
    let mut file: Option<OsString> = None;
    let mut i = 0;

    while i < args.len() {
        let arg = &args[i];
        let as_str = arg.to_str();

        if as_str == Some("--") {
            i += 1;
            while i < args.len() {
                if file.is_some() {
                    die("too many file operands");
                }
                file = Some(args[i].clone());
                i += 1;
            }
            break;
        } else if as_str == Some("-n") {
            i += 1;
            if i >= args.len() {
                die("option '-n' requires an argument");
            }
            let value = args[i].to_str().unwrap_or("");
            limit = match parse_count(value) {
                Ok(parsed) => parsed,
                Err(message) => die(&message),
            };
        } else if let Some(s) = as_str.filter(|s| s.starts_with("-n")) {
            limit = match parse_count(&s[2..]) {
                Ok(parsed) => parsed,
                Err(message) => die(&message),
            };
        } else if file.is_none() {
            file = Some(arg.clone());
        } else {
            die("too many file operands");
        }

        i += 1;
    }

    let data = match file {
        Some(path) => match fs::read(&path) {
            Ok(contents) => contents,
            Err(error) => die(&format!("{}: {}", path.to_string_lossy(), error)),
        },
        None => {
            let mut contents = Vec::new();
            if let Err(error) = io::stdin().lock().read_to_end(&mut contents) {
                die(&format!("stdin: {}", error));
            }
            contents
        }
    };

    let lines: Vec<&[u8]> = data.split_inclusive(|&b| b == b'\n').collect();
    let line_count = match limit {
        Limit::First(n) => lines.len().min(to_usize(n)),
        Limit::AllButLast(n) => lines.len().saturating_sub(to_usize(n)),
    };

    let stdout = io::stdout();
    let mut output = stdout.lock();

    for line in &lines[..line_count] {
        if let Err(error) = output.write_all(line) {
            die(&format!("write error: {}", error));
        }
    }

    if let Err(error) = output.flush() {
        die(&format!("write error: {}", error));
    }
}
