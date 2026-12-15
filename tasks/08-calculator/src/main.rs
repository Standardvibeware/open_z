use std::env;
use std::process;

struct Parser<'a> {
    input: &'a [u8],
    pos: usize,
}

impl<'a> Parser<'a> {
    fn new(input: &'a str) -> Self {
        Self {
            input: input.as_bytes(),
            pos: 0,
        }
    }

    fn skip_whitespace(&mut self) {
        while self.pos < self.input.len() && self.input[self.pos].is_ascii_whitespace() {
            self.pos += 1;
        }
    }

    fn peek(&mut self) -> Option<u8> {
        self.skip_whitespace();
        self.input.get(self.pos).copied()
    }

    fn parse(mut self) -> Result<f64, String> {
        self.skip_whitespace();
        if self.pos >= self.input.len() {
            return Err("empty expression".to_string());
        }

        let value = self.parse_expr()?;
        self.skip_whitespace();
        if self.pos != self.input.len() {
            return Err(format!(
                "unexpected character '{}'",
                self.input[self.pos] as char
            ));
        }
        Ok(value)
    }

    fn parse_expr(&mut self) -> Result<f64, String> {
        let mut value = self.parse_term()?;

        loop {
            match self.peek() {
                Some(b'+') => {
                    self.pos += 1;
                    value += self.parse_term()?;
                }
                Some(b'-') => {
                    self.pos += 1;
                    value -= self.parse_term()?;
                }
                _ => break,
            }
        }

        Ok(value)
    }

    fn parse_term(&mut self) -> Result<f64, String> {
        let mut value = self.parse_unary()?;

        loop {
            match self.peek() {
                Some(b'*') => {
                    self.pos += 1;
                    value *= self.parse_unary()?;
                }
                Some(b'/') => {
                    self.pos += 1;
                    let rhs = self.parse_unary()?;
                    if rhs == 0.0 {
                        return Err("division by zero".to_string());
                    }
                    value /= rhs;
                }
                Some(b'%') => {
                    self.pos += 1;
                    let rhs = self.parse_unary()?;
                    if rhs == 0.0 {
                        return Err("modulo by zero".to_string());
                    }
                    value %= rhs;
                }
                _ => break,
            }
        }

        Ok(value)
    }

    fn parse_unary(&mut self) -> Result<f64, String> {
        match self.peek() {
            Some(b'+') => {
                self.pos += 1;
                self.parse_unary()
            }
            Some(b'-') => {
                self.pos += 1;
                let value = self.parse_unary()?;
                Ok(-value)
            }
            _ => self.parse_primary(),
        }
    }

    fn parse_primary(&mut self) -> Result<f64, String> {
        match self.peek() {
            Some(b'(') => {
                self.pos += 1;
                let value = self.parse_expr()?;
                if self.peek() != Some(b')') {
                    return Err("expected ')'".to_string());
                }
                self.pos += 1;
                Ok(value)
            }
            Some(c) if c.is_ascii_digit() || c == b'.' => self.parse_number(),
            Some(c) => Err(format!("unexpected character '{}'", c as char)),
            None => Err("unexpected end of expression".to_string()),
        }
    }

    fn parse_number(&mut self) -> Result<f64, String> {
        let start = self.pos;
        let mut digits = 0;

        while let Some(c) = self.input.get(self.pos).copied() {
            if c.is_ascii_digit() {
                digits += 1;
                self.pos += 1;
            } else {
                break;
            }
        }

        if self.input.get(self.pos).copied() == Some(b'.') {
            self.pos += 1;
            while let Some(c) = self.input.get(self.pos).copied() {
                if c.is_ascii_digit() {
                    digits += 1;
                    self.pos += 1;
                } else {
                    break;
                }
            }
        }

        if digits == 0 {
            return Err("invalid number".to_string());
        }

        let text = std::str::from_utf8(&self.input[start..self.pos])
            .map_err(|_| "invalid number".to_string())?;
        let fixed;
        let source = if text.starts_with('.') {
            fixed = format!("0{}", text);
            fixed.as_str()
        } else if text.ends_with('.') {
            fixed = format!("{}0", text);
            fixed.as_str()
        } else {
            text
        };

        source
            .parse::<f64>()
            .map_err(|_| "invalid number".to_string())
    }
}

fn evaluate(expression: &str) -> Result<f64, String> {
    Parser::new(expression).parse()
}

fn main() {
    let expression = env::args().skip(1).collect::<Vec<_>>().join(" ");

    match evaluate(&expression) {
        Ok(value) => {
            let value = if value == 0.0 { 0.0 } else { value };
            println!("{}", value);
        }
        Err(err) => {
            eprintln!("error: {}", err);
            process::exit(1);
        }
    }
}
