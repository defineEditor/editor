//! The links of the HTML which a stylesheet produces, and of a PDF printed from it.

/// Where the preview protocol is served from
pub const PREVIEW_ORIGIN: &str = if cfg!(windows) {
    "http://define-preview.localhost"
} else {
    "define-preview://localhost"
};

/// Neither a scheme (or drive letter), nor anchored at a root or in the page itself
pub fn is_relative(href: &str) -> bool {
    let start = href.split(['/', '?', '#']).next().unwrap_or_default();
    !href.is_empty() && !href.starts_with(['#', '/', '\\', '?']) && !start.contains(':')
}

/// Schemes which are handed to the system
pub fn is_web(href: &str) -> bool {
    let lower = href.to_ascii_lowercase();
    ["http://", "https://", "mailto:"]
        .iter()
        .any(|scheme| lower.starts_with(scheme))
}

/// Opens a link of the application in the browser or mail program
#[tauri::command]
pub async fn open_link(url: String) -> Result<(), String> {
    if !is_web(&url) {
        return Err("Only web and e-mail links can be opened".into());
    }
    open::that_detached(url).map_err(|e| e.to_string())
}

fn unescape(value: &str) -> String {
    let mut result = String::with_capacity(value.len());
    let mut rest = value;
    while let Some(start) = rest.find('&') {
        result.push_str(&rest[..start]);
        rest = &rest[start..];
        let decoded = rest.find(';').filter(|end| *end < 12).and_then(|end| {
            let name = &rest[1..end];
            let character = match name {
                "amp" => Some('&'),
                "lt" => Some('<'),
                "gt" => Some('>'),
                "quot" => Some('"'),
                "apos" => Some('\''),
                _ => name.strip_prefix('#').and_then(|number| {
                    match number.strip_prefix(['x', 'X']) {
                        Some(hex) => u32::from_str_radix(hex, 16).ok(),
                        None => number.parse().ok(),
                    }
                    .and_then(char::from_u32)
                }),
            };
            character.map(|c| (c, end + 1))
        });
        let (character, length) = decoded.unwrap_or(('&', 1));
        result.push(character);
        rest = &rest[length..];
    }
    result.push_str(rest);
    result
}

fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('"', "&quot;")
        .replace('<', "&lt;")
}

fn find(data: &[u8], from: usize, pattern: &[u8]) -> Option<usize> {
    data.get(from..)?
        .windows(pattern.len())
        .position(|window| window.eq_ignore_ascii_case(pattern))
        .map(|position| from + position)
}

/// The position of the href value (with its quotes) and the end of the tag which starts at "from"
fn scan_tag(html: &[u8], mut at: usize) -> (Option<(usize, usize)>, usize) {
    let mut href = None;
    while at < html.len() && html[at] != b'>' {
        if html[at].is_ascii_whitespace() || html[at] == b'/' {
            at += 1;
            continue;
        }
        let name = at;
        at += 1;
        while at < html.len() && !matches!(html[at], b'=' | b'>') && !html[at].is_ascii_whitespace()
        {
            at += 1;
        }
        let is_href = html[name..at].eq_ignore_ascii_case(b"href");
        while at < html.len() && html[at].is_ascii_whitespace() {
            at += 1;
        }
        if at >= html.len() || html[at] != b'=' {
            continue;
        }
        at += 1;
        while at < html.len() && html[at].is_ascii_whitespace() {
            at += 1;
        }
        let start = at;
        match html.get(at) {
            Some(&quote @ (b'"' | b'\'')) => {
                at += 1;
                while at < html.len() && html[at] != quote {
                    at += 1;
                }
                at = (at + 1).min(html.len());
            }
            _ => {
                while at < html.len() && html[at] != b'>' && !html[at].is_ascii_whitespace() {
                    at += 1;
                }
            }
        }
        if is_href && href.is_none() {
            href = Some((start, at));
        }
    }
    (href, at)
}

fn quoted(value: &str) -> String {
    format!("\"{}\"", escape(value))
}

/// Calls "change" for the target of every link of the page and puts in what it returns.
/// Comments, scripts and styles are left alone. The HTML is the serialiser's: ASCII compatible.
pub fn rewrite(html: &[u8], mut change: impl FnMut(&str) -> Option<String>) -> Vec<u8> {
    edit(html, |href| change(href).map(|new| quoted(&new)), |_| None)
}

/// "change" returns what is written after "href=", "style" the new content of a style element
fn edit(
    html: &[u8],
    mut change: impl FnMut(&str) -> Option<String>,
    mut style: impl FnMut(&[u8]) -> Option<Vec<u8>>,
) -> Vec<u8> {
    let mut result = Vec::with_capacity(html.len());
    let mut copied = 0;
    let mut at = 0;
    while let Some(start) = find(html, at, b"<") {
        if html[start..].starts_with(b"<!--") {
            at = find(html, start + 4, b"-->").map_or(html.len(), |end| end + 3);
            continue;
        }
        let mut end = start + 1;
        while end < html.len() && html[end].is_ascii_alphanumeric() {
            end += 1;
        }
        let name = html[start + 1..end].to_ascii_lowercase();
        if name.is_empty() {
            at = start + 1;
            continue;
        }
        let (href, close) = scan_tag(html, end);
        at = close;
        if name == b"script" || name == b"style" {
            let closing = [b"</", name.as_slice()].concat();
            at = find(html, close, &closing).unwrap_or(html.len());
            if name == b"style" {
                let from = (close + 1).min(at);
                if let Some(new) = style(&html[from..at]) {
                    result.extend_from_slice(&html[copied..from]);
                    result.extend_from_slice(&new);
                    copied = at;
                }
            }
        } else if let (true, Some((from, to))) = (name == b"a" || name == b"area", href) {
            let mut value = &html[from..to];
            if value.len() > 1 && matches!(value[0], b'"' | b'\'') {
                value = &value[1..value.len() - 1];
            }
            if let Some(new) = change(&unescape(&String::from_utf8_lossy(value))) {
                result.extend_from_slice(&html[copied..from]);
                result.extend_from_slice(new.as_bytes());
                copied = to;
            }
        }
    }
    result.extend_from_slice(&html[copied..]);
    result
}

pub fn targets(html: &[u8]) -> std::collections::HashSet<String> {
    let mut result = std::collections::HashSet::new();
    rewrite(html, |href| {
        result.insert(href.to_string());
        None
    });
    result
}

/// For the HTML export: relative links start with "./" (or "../"), as they always did
pub fn for_html(html: &[u8]) -> Vec<u8> {
    rewrite(html, |href| {
        (is_relative(href) && !href.starts_with("./") && !href.starts_with("../"))
            .then(|| format!("./{href}"))
    })
}

const MARKER: &str = "/link/";

/// Where the printed page keeps the target which its links had
const PRINTED: &str = "data-print-href";

/// For the page which is printed: marks the relative links, so that they can be found in the PDF.
/// Styles which print the address of a link keep printing the one of the document.
pub fn for_printing(html: &[u8]) -> Vec<u8> {
    edit(
        html,
        |href| {
            let target = if is_relative(href) {
                let encoded =
                    percent_encoding::utf8_percent_encode(href, percent_encoding::NON_ALPHANUMERIC);
                format!("{MARKER}{encoded}")
            } else {
                href.to_string()
            };
            Some(format!("{} {PRINTED}={}", quoted(&target), quoted(href)))
        },
        |css| {
            let mut result = css.to_vec();
            let mut at = 0;
            while let Some(start) = find(&result, at, b"attr(href)") {
                result.splice(start + 5..start + 9, PRINTED.bytes());
                at = start + 5 + PRINTED.len();
            }
            (result != css).then_some(result)
        },
    )
}

/// The target a link of the PDF gets instead of an address of the preview protocol
fn outside(address: &[u8]) -> Vec<u8> {
    let text = String::from_utf8_lossy(address);
    let target = if let Some(encoded) = text.strip_prefix(MARKER) {
        percent_encoding::percent_decode_str(encoded)
            .decode_utf8_lossy()
            .into_owned()
    } else {
        // A link to a place in the page which does not exist
        text.find('#')
            .map_or(String::new(), |at| text[at..].to_string())
    };
    // Parentheses, backslashes and spaces must not end or change the PDF string
    let mut result = Vec::new();
    for byte in target.bytes() {
        if byte <= b' ' || byte >= 127 || matches!(byte, b'(' | b')' | b'\\') {
            result.extend_from_slice(format!("%{byte:02X}").as_bytes());
        } else {
            result.push(byte);
        }
    }
    result
}

/// Replaces the link addresses of a printed PDF which point at the preview protocol, in place and
/// without changing its length, so that the offsets in the file stay valid. Chromium writes them
/// as literal strings outside of compressed streams. WebKitGTK writes no links at all.
pub fn clean_pdf(pdf: &mut [u8], origin: &str) {
    let opening = format!("({origin}");
    let mut at = 0;
    while let Some(start) = find(pdf, at, opening.as_bytes()) {
        let from = start + opening.len();
        let mut end = from;
        while end < pdf.len() && pdf[end] != b')' {
            end += if pdf[end] == b'\\' { 2 } else { 1 };
        }
        if end >= pdf.len() {
            return;
        }
        let mut replacement = vec![b'('];
        replacement.extend(outside(&pdf[from..end]));
        replacement.push(b')');
        // Never longer than what it replaces; white space may follow a string
        replacement.truncate(end + 1 - start);
        replacement.resize(end + 1 - start, b' ');
        pdf[start..=end].copy_from_slice(&replacement);
        at = end + 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PAGE: &str = concat!(
        "<html><head><style>a[href=\"x.pdf\"]{}</style></head><body>",
        "<!-- <a href=\"comment.pdf\"> -->",
        "<a class=\"external\" href=\"blankcrf.pdf#page=3\">1</a>",
        "<a href='../docs/a%20b.pdf'>2</a><a href=\"#main\">3</a>",
        "<a title=\"<a href=no>\" href=\"http://example.org/?a=1&amp;b=2\">4</a>",
        "<a href=\"./adsl.xpt\">5</a><link href=\"s.css\">",
        "<script>var s = '<a href=\"script.pdf\">';</script></body></html>"
    );

    #[test]
    fn finds_the_links_of_the_page_only() {
        let mut found: Vec<_> = targets(PAGE.as_bytes()).into_iter().collect();
        found.sort();
        assert_eq!(
            found,
            [
                "#main",
                "../docs/a%20b.pdf",
                "./adsl.xpt",
                "blankcrf.pdf#page=3",
                "http://example.org/?a=1&b=2",
            ]
        );
    }

    #[test]
    fn makes_relative_links_for_html() {
        let result = String::from_utf8(for_html(PAGE.as_bytes())).unwrap();
        assert_eq!(
            result,
            PAGE.replace("\"blankcrf.pdf#page=3\"", "\"./blankcrf.pdf#page=3\"")
        );
        for href in [
            "C:\\a.pdf",
            "file:///tmp/a",
            "javascript:x()",
            "/a.pdf",
            "//host/a",
        ] {
            assert!(!is_relative(href), "{href}");
        }
    }

    #[test]
    fn no_link_of_a_pdf_points_at_the_preview() {
        let origin = "http://define-preview.localhost";
        let printed = String::from_utf8(for_printing(PAGE.as_bytes())).unwrap();
        assert!(printed.contains("href=\"/link/blankcrf%2Epdf%23page%3D3\""));
        assert!(printed.contains("href=\"#main\""));
        assert!(printed.contains("data-print-href=\"blankcrf.pdf#page=3\""));
        assert!(printed.contains("data-print-href=\"http://example.org/?a=1&amp;b=2\""));
        let styled = for_printing(b"<style>a:after{content:attr(href)}</style><p>attr(href)</p>");
        assert_eq!(
            String::from_utf8(styled).unwrap(),
            "<style>a:after{content:attr(data-print-href)}</style><p>attr(href)</p>"
        );
        let pdf = format!(
            "<</A <</S /URI /URI ({origin}/link/blankcrf%2Epdf%23page%3D3)>>>>\
             <</URI ({origin}/link/%2E%2E%2Fa%20%28b%29%2Epdf)>><</URI ({origin}/view#gone)>>\
             <</URI ({origin}/other)>><</URI (http://example.org/)>>"
        );
        let mut bytes = pdf.clone().into_bytes();
        clean_pdf(&mut bytes, origin);
        assert_eq!(bytes.len(), pdf.len());
        let result = String::from_utf8(bytes).unwrap();
        assert!(!result.contains("define-preview"));
        for expected in [
            "(blankcrf.pdf#page=3)",
            "(../a%20%28b%29.pdf)",
            "(#gone)",
            "()",
            "(http://example.org/)",
        ] {
            assert!(result.contains(expected), "{expected}: {result}");
        }
    }
}
