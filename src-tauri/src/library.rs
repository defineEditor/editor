//! HTTP requests to the CDISC Library and the NCI site. The webview makes no network requests
//! itself: it can only GET https addresses, and hosts which are not built in have to be allowed
//! by the user in a native dialog.

use std::{
    collections::HashMap,
    error::Error,
    sync::{Mutex, OnceLock},
    time::Duration,
};

use reqwest::{
    header::{HeaderMap, HeaderName, HeaderValue},
    redirect, Client, Url,
};
use tauri::{Manager, WebviewWindow};
use tauri_plugin_dialog::{
    DialogExt, MessageDialogButtons, MessageDialogKind, MessageDialogResult,
};

const NCI_HOST: &str = "evs.nci.nih.gov";
const BUILT_IN_HOSTS: [&str; 3] = ["library.cdisc.org", "api.library.cdisc.org", NCI_HOST];
const PASSED_HEADERS: [&str; 3] = ["accept", "content-encoding", "api-key"];
const MAX_REDIRECTS: usize = 5;
const MAX_SIZE: usize = 200 * 1024 * 1024;

#[derive(Default)]
pub struct Library {
    /// The user's answers for other hosts, for the current session
    answers: Mutex<HashMap<String, bool>>,
    client: OnceLock<Client>,
}

impl Library {
    /// Asks once per host; requests arriving in the meantime wait for the answer
    fn allows(&self, host: &str, ask: impl FnOnce() -> bool) -> bool {
        let mut answers = self.answers.lock().unwrap_or_else(|e| e.into_inner());
        *answers.entry(host.to_string()).or_insert_with(ask)
    }
}

/// Returns the address and, if the user has to allow it, the name of its host
fn parse(address: &str) -> Result<(Url, Option<String>), String> {
    let url = Url::parse(address).map_err(|_| "Not a valid address".to_string())?;
    if url.scheme() != "https" {
        return Err("Only https addresses are allowed".into());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("An address with credentials is not allowed".into());
    }
    let host = url.host_str().ok_or("Not a valid address")?;
    let unknown = if !BUILT_IN_HOSTS.contains(&host) {
        Some(match url.port() {
            Some(port) => format!("{host}:{port}"),
            None => host.to_string(),
        })
    } else if url.port().is_some() {
        return Err(format!("Refused port of {host}"));
    } else {
        None
    };
    Ok((url, unknown))
}

fn request_headers(url: &Url, headers: &HashMap<String, String>) -> Result<HeaderMap, String> {
    let mut result = HeaderMap::new();
    for (name, value) in headers {
        let name = name.to_ascii_lowercase();
        let wanted = PASSED_HEADERS.contains(&name.as_str());
        if !wanted || (name == "api-key" && url.host_str() == Some(NCI_HOST)) {
            continue;
        }
        let mut value = HeaderValue::from_str(value)
            .map_err(|_| format!("Invalid value of the {name} header"))?;
        value.set_sensitive(name == "api-key");
        let name = HeaderName::from_bytes(name.as_bytes()).map_err(|e| e.to_string())?;
        result.insert(name, value);
    }
    Ok(result)
}

/// A redirect is only followed on the same server, so that the api-key cannot reach another one
fn same_server(from: &Url, to: &Url) -> bool {
    from.scheme() == to.scheme()
        && from.host_str() == to.host_str()
        && from.port_or_known_default() == to.port_or_known_default()
        && to.username().is_empty()
        && to.password().is_none()
}

/// https_only is off in tests only, which use a local server
fn client(user_agent: &str, https_only: bool) -> Result<Client, String> {
    let policy = redirect::Policy::custom(|attempt| {
        if attempt.previous().len() > MAX_REDIRECTS {
            attempt.error("too many redirects")
        } else if !same_server(&attempt.previous()[0], attempt.url()) {
            attempt.error("redirect to another server")
        } else {
            attempt.follow()
        }
    });
    Client::builder()
        .tls_backend_native()
        .https_only(https_only)
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(60))
        .user_agent(user_agent)
        .referer(false)
        .redirect(policy)
        .build()
        .map_err(|_| "The HTTP client could not be started".into())
}

/// A short message which contains neither the address nor any header
fn describe(error: &reqwest::Error, host: &str) -> String {
    let mut source = error.source();
    while let Some(cause) = source {
        let inner = cause
            .downcast_ref::<std::io::Error>()
            .and_then(|e| e.get_ref());
        if cause.is::<native_tls::Error>() || inner.is_some_and(|e| e.is::<native_tls::Error>()) {
            return format!("Secure connection to {host} failed: certificate or TLS error");
        }
        source = cause.source();
    }
    if error.is_redirect() {
        format!("{host} redirected the request to an address which is not followed")
    } else if error.is_timeout() {
        format!("{host} did not answer in time")
    } else if error.is_connect() {
        format!("Could not connect to {host}. Check the network connection and proxy settings")
    } else {
        format!("The request to {host} failed")
    }
}

/// The answer as one buffer: length of the JSON description (u32, little endian), the description
/// and the body
async fn fetch(
    client: &Client,
    url: Url,
    headers: HeaderMap,
    max_size: usize,
) -> Result<Vec<u8>, String> {
    let host = url.host_str().unwrap_or_default().to_string();
    let size = |headers: &HeaderMap| -> usize {
        headers
            .iter()
            .map(|(name, value)| name.as_str().len() + value.len() + 4)
            .sum()
    };
    let written = url.as_str().len() + size(&headers);
    let too_large = || format!("The answer of {host} is too large");
    let mut response = client
        .get(url)
        .headers(headers)
        .send()
        .await
        .map_err(|e| describe(&e, &host))?;
    if response
        .content_length()
        .is_some_and(|length| length > max_size as u64)
    {
        return Err(too_large());
    }
    let status = response.status().as_u16();
    let received = size(response.headers());
    let names: HashMap<&str, String> = response
        .headers()
        .iter()
        .map(|(name, value)| {
            let value = String::from_utf8_lossy(value.as_bytes()).into_owned();
            (name.as_str(), value)
        })
        .collect();
    let mut description = serde_json::json!({ "statusCode": status, "headers": names });
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| describe(&e, &host))? {
        if body.len() + chunk.len() > max_size {
            return Err(too_large());
        }
        body.extend_from_slice(&chunk);
    }
    // Approximate traffic: the size after decompression
    description["bytesRead"] = (received + body.len()).into();
    description["bytesWritten"] = written.into();
    let description = description.to_string().into_bytes();
    let mut result = (description.len() as u32).to_le_bytes().to_vec();
    result.extend(description);
    result.extend(body);
    Ok(result)
}

/// The native question for a host which is not built in. The default is not to connect.
fn ask(window: &WebviewWindow, host: &str) -> bool {
    const CONNECT: &str = "Connect";
    let message = format!(
        "The application is about to connect to\n\n{host}\n\nwhich is not a CDISC or NCI server. \
         Your CDISC Library API key, if entered, will be sent to it. Connect only if you have set \
         this address yourself and trust it."
    );
    // The first button is preselected, and closing the dialog counts as the last one: with
    // "Connect" in the middle, neither Enter nor Escape connects.
    let answer = window
        .dialog()
        .message(message)
        .title("Connect to another server?")
        .kind(MessageDialogKind::Warning)
        .parent(window)
        .buttons(MessageDialogButtons::YesNoCancelCustom(
            "Don't connect".into(),
            CONNECT.into(),
            "Cancel".into(),
        ))
        .blocking_show_with_result();
    answer == MessageDialogResult::Custom(CONNECT.into())
}

#[tauri::command]
pub async fn library_request(
    window: WebviewWindow,
    url: String,
    headers: HashMap<String, String>,
) -> Result<tauri::ipc::Response, String> {
    let (url, unknown) = parse(&url)?;
    let headers = request_headers(&url, &headers)?;
    if let Some(host) = unknown {
        let asking = window.clone();
        let name = host.clone();
        let allowed = tauri::async_runtime::spawn_blocking(move || {
            asking
                .state::<Library>()
                .allows(&name, || ask(&asking, &name))
        })
        .await
        .map_err(|e| e.to_string())?;
        if !allowed {
            return Err(format!("Refused host: {host} was not allowed"));
        }
    }
    let library = window.state::<Library>();
    let client = match library.client.get() {
        Some(client) => client,
        None => {
            let version = window.package_info().version.to_string();
            let agent = format!("Visual-Define-XML-Editor/{version}");
            let new = client(&agent, true)?;
            library.client.get_or_init(|| new)
        }
    };
    fetch(client, url, headers, MAX_SIZE)
        .await
        .map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use std::{
        io::{Read, Write},
        net::TcpListener,
        sync::mpsc,
    };

    use super::*;

    /// A local server which gives the answers in turn and reports the requests it receives
    fn server(answers: Vec<String>) -> (u16, mpsc::Receiver<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let (sender, requests) = mpsc::channel();
        std::thread::spawn(move || {
            for answer in answers {
                let (mut stream, _) = listener.accept().unwrap();
                let mut buffer = [0; 4096];
                let length = stream.read(&mut buffer).unwrap();
                let request = String::from_utf8_lossy(&buffer[..length]).into_owned();
                sender.send(request).unwrap();
                stream.write_all(answer.as_bytes()).unwrap();
            }
        });
        (port, requests)
    }

    fn answer(status: &str, headers: &str, body: &str) -> String {
        format!(
            "HTTP/1.1 {status}\r\n{headers}Content-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )
    }

    fn redirect_to(location: &str) -> String {
        answer("302 Found", &format!("Location: {location}\r\n"), "")
    }

    fn get(address: &str, https_only: bool, max_size: usize) -> Result<(String, String), String> {
        // Only used for 127.0.0.1, which system proxy settings exclude
        let client = client("Test/1", https_only)?;
        let headers = HashMap::from([("api-key".to_string(), "secret".to_string())]);
        let url = Url::parse(address).unwrap();
        let headers = request_headers(&url, &headers)?;
        let result = tauri::async_runtime::block_on(fetch(&client, url, headers, max_size))?;
        let length = u32::from_le_bytes(result[..4].try_into().unwrap()) as usize;
        Ok((
            String::from_utf8(result[4..4 + length].to_vec()).unwrap(),
            String::from_utf8(result[4 + length..].to_vec()).unwrap(),
        ))
    }

    #[test]
    fn accepts_https_addresses_only() {
        fn unknown(address: &str) -> Result<Option<String>, String> {
            parse(address).map(|(_, unknown)| unknown)
        }
        for host in BUILT_IN_HOSTS {
            assert_eq!(unknown(&format!("https://{host}/a")), Ok(None));
            assert_eq!(unknown(&format!("https://{host}:443/a")), Ok(None));
            assert!(unknown(&format!("https://{host}:8443/a")).is_err());
        }
        for address in [
            "http://library.cdisc.org/api",
            "file:///etc/passwd",
            "https://user@library.cdisc.org/",
            "https://user:password@example.org/",
            "library.cdisc.org",
        ] {
            assert!(unknown(address).is_err(), "{address}");
        }
        assert_eq!(
            unknown("https://library.cdisc.org.example.org/"),
            Ok(Some("library.cdisc.org.example.org".into()))
        );
        assert_eq!(
            unknown("https://localhost:8443/api"),
            Ok(Some("localhost:8443".into()))
        );
    }

    #[test]
    fn asks_once_for_each_host() {
        let library = Library::default();
        assert!(!library.allows("a", || false));
        assert!(!library.allows("a", || panic!("asked again")));
        assert!(library.allows("b", || true));
        assert!(library.allows("b", || panic!("asked again")));
    }

    #[test]
    fn passes_on_three_headers_and_no_key_to_nci() {
        let headers = HashMap::from(
            [
                ("Accept", "text/xml"),
                ("Content-Encoding", "gzip"),
                ("api-key", "secret"),
                ("Cookie", "a=b"),
                ("Authorization", "x"),
                ("Host", "example.org"),
            ]
            .map(|(name, value)| (name.to_string(), value.to_string())),
        );
        let names = |address: &str| {
            let url = Url::parse(address).unwrap();
            let result = request_headers(&url, &headers).unwrap();
            let mut names: Vec<String> = result.keys().map(|n| n.to_string()).collect();
            names.sort();
            names
        };
        assert_eq!(
            names("https://library.cdisc.org/api"),
            ["accept", "api-key", "content-encoding"]
        );
        assert_eq!(
            names("https://EVS.NCI.NIH.GOV/ftp1"),
            ["accept", "content-encoding"]
        );
        let url = Url::parse("https://library.cdisc.org/").unwrap();
        let bad = HashMap::from([("api-key".to_string(), "se\ncret".to_string())]);
        let error = request_headers(&url, &bad).unwrap_err();
        assert!(!error.contains("cret"), "{error}");
    }

    #[test]
    fn follows_a_redirect_on_the_same_server() {
        let (port, requests) = server(vec![
            redirect_to("/next"),
            answer("200 OK", "X-Test: Yes\r\n", "hello"),
        ]);
        let (description, body) =
            get(&format!("http://127.0.0.1:{port}/"), false, MAX_SIZE).unwrap();
        assert_eq!(body, "hello");
        assert!(description.contains(r#""statusCode":200"#));
        assert!(description.contains(r#""x-test":"Yes""#));
        requests.recv().unwrap();
        let second = requests.recv().unwrap();
        assert!(second.starts_with("GET /next "));
        assert!(second.contains("api-key: secret"));
        assert!(second.contains("user-agent: Test/1"));
    }

    #[test]
    fn never_sends_the_key_to_another_server() {
        let (other, others) = server(vec![answer("200 OK", "", "")]);
        for location in [
            format!("http://localhost:{other}/"),
            format!("http://127.0.0.1:{other}/"),
        ] {
            let (port, _requests) = server(vec![redirect_to(&location)]);
            let error = get(&format!("http://127.0.0.1:{port}/"), false, MAX_SIZE).unwrap_err();
            assert!(error.contains("not followed"), "{error}");
        }
        assert!(others.recv_timeout(Duration::from_millis(200)).is_err());
    }

    #[test]
    fn limits_redirects_and_size() {
        let (port, _requests) = server(vec![redirect_to("/again"); MAX_REDIRECTS + 1]);
        assert!(get(&format!("http://127.0.0.1:{port}/"), false, MAX_SIZE).is_err());
        let (port, _requests) = server(vec![answer("200 OK", "", "12345")]);
        let error = get(&format!("http://127.0.0.1:{port}/"), false, 4).unwrap_err();
        assert!(error.contains("too large"), "{error}");
    }

    #[test]
    fn names_the_kind_of_failure() {
        // Nothing listens here any more
        let port = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        let error = get(&format!("https://127.0.0.1:{port}/?q=x"), true, MAX_SIZE).unwrap_err();
        assert!(
            error.starts_with("Could not connect to 127.0.0.1."),
            "{error}"
        );
        // A server which does not speak TLS
        let (port, _requests) = server(vec![answer("200 OK", "", "")]);
        let error = get(&format!("https://127.0.0.1:{port}/"), true, MAX_SIZE).unwrap_err();
        assert!(error.contains("TLS"), "{error}");
        let error = get("http://127.0.0.1:1/", true, MAX_SIZE).unwrap_err();
        assert!(!error.contains("secret"), "{error}");
    }
}
