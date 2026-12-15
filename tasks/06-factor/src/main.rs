use std::env;
use std::io::{self, Read};
use std::process;

fn add_mod(a: u128, b: u128, m: u128) -> u128 {
    if a >= m - b {
        a - (m - b)
    } else {
        a + b
    }
}

fn mul_mod(mut a: u128, mut b: u128, m: u128) -> u128 {
    a %= m;
    let mut result = 0u128;
    while b != 0 {
        if (b & 1) != 0 {
            result = add_mod(result, a, m);
        }
        b >>= 1;
        if b != 0 {
            a = add_mod(a, a, m);
        }
    }
    result
}

fn pow_mod(mut base: u128, mut exp: u128, m: u128) -> u128 {
    let mut result = 1 % m;
    base %= m;
    while exp != 0 {
        if (exp & 1) != 0 {
            result = mul_mod(result, base, m);
        }
        exp >>= 1;
        if exp != 0 {
            base = mul_mod(base, base, m);
        }
    }
    result
}

fn is_prime(n: u128) -> bool {
    if n < 2 {
        return false;
    }

    const BASES: [u128; 12] = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];

    for &p in &BASES {
        if n == p {
            return true;
        }
        if n % p == 0 {
            return false;
        }
    }

    let mut d = n - 1;
    let mut s = 0u32;
    while (d & 1) == 0 {
        d >>= 1;
        s += 1;
    }

    for &a in &BASES {
        if a % n == 0 {
            continue;
        }
        let mut x = pow_mod(a, d, n);
        if x == 1 || x == n - 1 {
            continue;
        }

        let mut passed = false;
        for _ in 1..s {
            x = mul_mod(x, x, n);
            if x == n - 1 {
                passed = true;
                break;
            }
        }
        if !passed {
            return false;
        }
    }

    true
}

fn gcd(mut a: u128, mut b: u128) -> u128 {
    while b != 0 {
        let r = a % b;
        a = b;
        b = r;
    }
    a
}

fn rho_step(x: u128, c: u128, m: u128) -> u128 {
    add_mod(mul_mod(x, x, m), c, m)
}

fn pollard_rho(n: u128) -> u128 {
    if n % 2 == 0 {
        return 2;
    }
    if n % 3 == 0 {
        return 3;
    }

    let mut c = 1u128;
    loop {
        let c_mod = c % n;
        let mut x = 2u128 % n;
        let mut y = x;
        let mut d = 1u128;

        while d == 1 {
            x = rho_step(x, c_mod, n);
            y = rho_step(rho_step(y, c_mod, n), c_mod, n);
            let diff = if x >= y { x - y } else { y - x };
            d = gcd(diff, n);
        }

        if d != n {
            return d;
        }
        c += 1;
    }
}

fn factorize(n: u128, factors: &mut Vec<u128>) {
    if n <= 1 {
        return;
    }
    if is_prime(n) {
        factors.push(n);
        return;
    }
    let d = pollard_rho(n);
    factorize(d, factors);
    factorize(n / d, factors);
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();

    let tokens: Vec<String> = if args.is_empty() {
        let mut input = String::new();
        if let Err(err) = io::stdin().read_to_string(&mut input) {
            eprintln!("factor: failed to read stdin: {err}");
            process::exit(1);
        }
        input.split_whitespace().map(|s| s.to_owned()).collect()
    } else {
        args
    };

    let mut numbers = Vec::with_capacity(tokens.len());
    for token in tokens {
        match token.parse::<u128>() {
            Ok(n) if n >= 1 => numbers.push(n),
            _ => {
                eprintln!("factor: invalid input: {token}");
                process::exit(1);
            }
        }
    }

    for n in numbers {
        if n == 1 {
            println!("1:");
            continue;
        }

        let mut factors = Vec::new();
        factorize(n, &mut factors);
        factors.sort_unstable();
        let rendered: Vec<String> = factors.iter().map(|f| f.to_string()).collect();
        println!("{n}: {}", rendered.join(" "));
    }
}
