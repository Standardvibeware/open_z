use std::env;
use std::fs::File;
use std::io::{self, Write};
use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let stdin = io::stdin();
    let stdout = io::stdout();
    let mut out = stdout.lock();
    let mut failed = false;

    if args.is_empty() {
        let mut input = stdin.lock();
        if let Err(err) = io::copy(&mut input, &mut out) {
            eprintln!("cat_rs: stdin: {err}");
            failed = true;
        }
    } else {
        for name in &args {
            if name == "-" {
                let mut input = stdin.lock();
                if let Err(err) = io::copy(&mut input, &mut out) {
                    eprintln!("cat_rs: stdin: {err}");
                    failed = true;
                }
            } else {
                match File::open(name.as_str()) {
                    Ok(mut file) => {
                        if let Err(err) = io::copy(&mut file, &mut out) {
                            eprintln!("cat_rs: {name}: {err}");
                            failed = true;
                        }
                    }
                    Err(err) => {
                        eprintln!("cat_rs: {name}: {err}");
                        failed = true;
                    }
                }
            }
        }
    }

    if let Err(err) = out.flush() {
        eprintln!("cat_rs: stdout: {err}");
        failed = true;
    }

    if failed {
        ExitCode::FAILURE
    } else {
        ExitCode::SUCCESS
    }
}
