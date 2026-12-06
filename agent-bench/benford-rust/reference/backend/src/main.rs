use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};

fn first_digit(tok: &[u8]) -> Option<usize> {
    let mut i = 0;
    if i < tok.len() && (tok[i] == b'+' || tok[i] == b'-') {
        i += 1;
    }
    let mut digits = 0;
    let mut first = 0;
    while i < tok.len() && (tok[i].is_ascii_digit() || tok[i] == b'.') {
        if tok[i].is_ascii_digit() {
            digits += 1;
            if first == 0 && tok[i] != b'0' {
                first = (tok[i] - b'0') as usize;
            }
        } else if tok[i] == b'.' && tok[..i].contains(&b'.') {
            return None;
        }
        i += 1;
    }
    if digits == 0 {
        return None;
    }
    if i < tok.len() {
        if tok[i] != b'e' && tok[i] != b'E' {
            return None;
        }
        i += 1;
        if i < tok.len() && (tok[i] == b'+' || tok[i] == b'-') {
            i += 1;
        }
        let start = i;
        while i < tok.len() && tok[i].is_ascii_digit() {
            i += 1;
        }
        if i == start || i != tok.len() {
            return None;
        }
    }
    if first == 0 { None } else { Some(first) }
}

fn analyze(body: &[u8]) -> String {
    let mut counts = [0u64; 9];
    let mut skipped = 0u64;
    for tok in body.split(|b| b.is_ascii_whitespace() || *b == b',' || *b == b';') {
        if tok.is_empty() {
            continue;
        }
        match first_digit(tok) {
            Some(d) => counts[d - 1] += 1,
            None => skipped += 1,
        }
    }
    let n: u64 = counts.iter().sum();
    let expected: Vec<f64> = (1..=9).map(|d| (1.0 + 1.0 / d as f64).log10()).collect();
    let list = |v: Vec<String>| format!("[{}]", v.join(","));
    let counts_j = list(counts.iter().map(|c| c.to_string()).collect());
    let exp_j = list(expected.iter().map(|e| e.to_string()).collect());
    if n == 0 {
        return format!(
            "{{\"n\":0,\"skipped\":{skipped},\"counts\":{counts_j},\"freq\":[0,0,0,0,0,0,0,0,0],\"expected\":{exp_j},\"chi2\":null,\"mad\":null,\"level\":null}}"
        );
    }
    let nf = n as f64;
    let freq: Vec<f64> = counts.iter().map(|c| *c as f64 / nf).collect();
    let mad = freq.iter().zip(&expected).map(|(f, e)| (f - e).abs()).sum::<f64>() / 9.0;
    let chi2: f64 = counts.iter().zip(&expected).map(|(c, e)| (*c as f64 - nf * e).powi(2) / (nf * e)).sum();
    let level = if mad < 0.006 { "close" } else if mad < 0.012 { "acceptable" } else if mad < 0.015 { "marginal" } else { "nonconforming" };
    let freq_j = list(freq.iter().map(|f| f.to_string()).collect());
    format!(
        "{{\"n\":{n},\"skipped\":{skipped},\"counts\":{counts_j},\"freq\":{freq_j},\"expected\":{exp_j},\"chi2\":{chi2},\"mad\":{mad},\"level\":\"{level}\"}}"
    )
}

fn respond(s: &mut TcpStream, status: &str, ctype: &str, body: &[u8]) {
    let head = format!("HTTP/1.1 {status}\r\nContent-Type: {ctype}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
    let _ = s.write_all(head.as_bytes());
    let _ = s.write_all(body);
}

fn handle(mut s: TcpStream) {
    let mut r = BufReader::new(s.try_clone().unwrap());
    let mut line = String::new();
    if r.read_line(&mut line).unwrap_or(0) == 0 {
        return;
    }
    let mut parts = line.split_whitespace();
    let (method, path) = (parts.next().unwrap_or("").to_string(), parts.next().unwrap_or("").to_string());
    let mut len = 0usize;
    loop {
        let mut h = String::new();
        if r.read_line(&mut h).unwrap_or(0) == 0 || h.trim().is_empty() {
            break;
        }
        if let Some((k, v)) = h.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                len = v.trim().parse().unwrap_or(0);
            }
        }
    }
    let path = path.split('?').next().unwrap_or("");
    match (method.as_str(), path) {
        ("GET", "/") => match std::fs::read("index.html") {
            Ok(b) => respond(&mut s, "200 OK", "text/html; charset=utf-8", &b),
            Err(_) => respond(&mut s, "404 Not Found", "text/plain", b"index.html not found"),
        },
        ("POST", "/api/analyze") => {
            let mut body = vec![0u8; len];
            if r.read_exact(&mut body).is_err() {
                return respond(&mut s, "400 Bad Request", "text/plain", b"short body");
            }
            respond(&mut s, "200 OK", "application/json", analyze(&body).as_bytes());
        }
        _ => respond(&mut s, "404 Not Found", "text/plain", b"not found"),
    }
}

fn main() {
    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".into());
    let l = TcpListener::bind(format!("127.0.0.1:{port}")).expect("bind");
    for s in l.incoming().flatten() {
        std::thread::spawn(move || handle(s));
    }
}
