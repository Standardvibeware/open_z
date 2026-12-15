use std::env;
use std::ffi::OsStr;
use std::io::{self, Read, Write};
use std::process;

fn arg_bytes(arg: &OsStr) -> Vec<u8> {
    #[cfg(unix)]
    {
        use std::os::unix::ffi::OsStrExt;
        arg.as_bytes().to_vec()
    }
    #[cfg(not(unix))]
    {
        arg.to_string_lossy().as_bytes().to_vec()
    }
}

fn expand_set(input: &[u8]) -> Result<Vec<u8>, String> {
    let mut expanded = Vec::new();
    let mut i = 0;

    while i < input.len() {
        if i + 2 < input.len() && input[i] != b'-' && input[i + 1] == b'-' {
            let start = input[i];
            let end = input[i + 2];

            if start > end {
                return Err(format!(
                    "invalid range '{}-{}': endpoints are not in ascending order",
                    start as char, end as char
                ));
            }

            for byte in start..=end {
                expanded.push(byte);
            }
            i += 3;
        } else {
            expanded.push(input[i]);
            i += 1;
        }
    }

    Ok(expanded)
}

fn read_stdin() -> Result<Vec<u8>, String> {
    let mut input = Vec::new();
    io::stdin()
        .lock()
        .read_to_end(&mut input)
        .map_err(|err| format!("failed to read stdin: {err}"))?;
    Ok(input)
}

fn write_stdout(data: &[u8]) -> Result<(), String> {
    let stdout = io::stdout();
    let mut handle = stdout.lock();
    handle
        .write_all(data)
        .map_err(|err| format!("failed to write stdout: {err}"))?;
    handle
        .flush()
        .map_err(|err| format!("failed to flush stdout: {err}"))
}

fn translate_chars(set1_raw: &[u8], set2_raw: &[u8]) -> Result<(), String> {
    let set1 = expand_set(set1_raw)?;
    let set2 = expand_set(set2_raw)?;

    if set2.is_empty() {
        return Err("SET2 must not be empty".to_string());
    }

    let mut table = [0u8; 256];
    for (i, slot) in table.iter_mut().enumerate() {
        *slot = i as u8;
    }

    let last = *set2.last().unwrap();
    for (i, &from) in set1.iter().enumerate() {
        let to = if i < set2.len() { set2[i] } else { last };
        table[from as usize] = to;
    }

    let input = read_stdin()?;
    let mut output = Vec::with_capacity(input.len());
    for byte in input {
        output.push(table[byte as usize]);
    }

    write_stdout(&output)
}

fn delete_chars(set_raw: &[u8]) -> Result<(), String> {
    let set = expand_set(set_raw)?;
    let mut should_delete = [false; 256];
    for &byte in &set {
        should_delete[byte as usize] = true;
    }

    let input = read_stdin()?;
    let mut output = Vec::with_capacity(input.len());
    for byte in input {
        if !should_delete[byte as usize] {
            output.push(byte);
        }
    }

    write_stdout(&output)
}

fn run() -> Result<(), String> {
    let args: Vec<Vec<u8>> = env::args_os()
        .skip(1)
        .map(|arg| arg_bytes(&arg))
        .collect();

    if args.is_empty() {
        return Err("missing arguments\nusage: tr_rs SET1 SET2 or tr_rs -d SET1".to_string());
    }

    if args[0] == b"-d" {
        if args.len() != 2 {
            return Err("usage: tr_rs -d SET1".to_string());
        }
        delete_chars(&args[1])
    } else {
        if args.len() != 2 {
            return Err("usage: tr_rs SET1 SET2".to_string());
        }
        translate_chars(&args[0], &args[1])
    }
}

fn main() {
    if let Err(err) = run() {
        eprintln!("tr_rs: {err}");
        process::exit(1);
    }
}
