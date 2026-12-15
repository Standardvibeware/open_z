use std::env;
use std::ffi::OsStr;
use std::fs;
use std::io::{self, Read};
use std::path::PathBuf;
use std::process;

fn count(data: &[u8]) -> (u64, u64, u64) {
    let lines = data.iter().filter(|&&b| b == b'\n').count() as u64;
    let words = String::from_utf8_lossy(data).split_whitespace().count() as u64;
    let bytes = data.len() as u64;
    (lines, words, bytes)
}

fn print_counts(
    name: Option<&OsStr>,
    lines: u64,
    words: u64,
    bytes: u64,
    show_lines: bool,
    show_words: bool,
    show_bytes: bool,
) {
    let show_all = !show_lines && !show_words && !show_bytes;
    let mut fields: Vec<String> = Vec::with_capacity(4);

    if show_all || show_lines {
        fields.push(lines.to_string());
    }
    if show_all || show_words {
        fields.push(words.to_string());
    }
    if show_all || show_bytes {
        fields.push(bytes.to_string());
    }
    if let Some(name) = name {
        fields.push(name.to_string_lossy().into_owned());
    }

    println!("{}", fields.join(" "));
}

fn main() {
    let mut show_lines = false;
    let mut show_words = false;
    let mut show_bytes = false;
    let mut files: Vec<PathBuf> = Vec::new();
    let mut options_done = false;

    for arg in env::args_os().skip(1) {
        if !options_done {
            if arg == OsStr::new("--") {
                options_done = true;
                continue;
            }

            let lossy = arg.to_string_lossy();
            if lossy.starts_with('-') && lossy != "-" {
                for flag in lossy[1..].chars() {
                    match flag {
                        'l' => show_lines = true,
                        'w' => show_words = true,
                        'c' => show_bytes = true,
                        _ => {
                            eprintln!("wc_rs: invalid option -- '{}'", flag);
                            process::exit(2);
                        }
                    }
                }
                continue;
            }
        }
        files.push(PathBuf::from(arg));
    }

    if files.is_empty() {
        let mut data = Vec::new();
        if let Err(err) = io::stdin().read_to_end(&mut data) {
            eprintln!("wc_rs: {}", err);
            process::exit(1);
        }
        let (lines, words, bytes) = count(&data);
        print_counts(
            None,
            lines,
            words,
            bytes,
            show_lines,
            show_words,
            show_bytes,
        );
        return;
    }

    let mut had_error = false;
    for path in &files {
        match fs::read(path) {
            Ok(data) => {
                let (lines, words, bytes) = count(&data);
                print_counts(
                    Some(path.as_os_str()),
                    lines,
                    words,
                    bytes,
                    show_lines,
                    show_words,
                    show_bytes,
                );
            }
            Err(err) => {
                eprintln!("wc_rs: {}: {}", path.display(), err);
                had_error = true;
            }
        }
    }

    if had_error {
        process::exit(1);
    }
}
