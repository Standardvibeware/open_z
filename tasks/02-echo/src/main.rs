use std::env;
use std::io::{self, Write};

fn main() -> io::Result<()> {
    let mut args = env::args().skip(1);
    let first = args.next();

    let (newline, values): (bool, Vec<String>) = match first {
        None => (true, Vec::new()),
        Some(ref arg) if arg == "-n" => (false, args.collect()),
        Some(ref arg) if arg == "--" => (true, args.collect()),
        Some(arg) => {
            let mut values = vec![arg];
            values.extend(args);
            (true, values)
        }
    };

    let stdout = io::stdout();
    let mut out = stdout.lock();
    for (i, value) in values.iter().enumerate() {
        if i > 0 {
            out.write_all(b" ")?;
        }
        out.write_all(value.as_bytes())?;
    }
    if newline {
        out.write_all(b"\n")?;
    }
    out.flush()
}
