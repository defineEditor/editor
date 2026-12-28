//! The fixtures' HTML was recorded with xsltproc (libxslt 1.1.45, libxml2 2.15.4):
//! xsltproc -o <name>.html app/static/stylesheets/define2-0.xsl <name>.xml

use std::{
    fs,
    io::ErrorKind,
    net::TcpListener,
    path::{Path, PathBuf},
};

use define_xslt::{transform, transform_with, Error, Limits};

const DEFINE_STYLESHEET: &[u8] = include_bytes!("../../../app/static/stylesheets/define2-0.xsl");

fn stylesheet(body: &str) -> Vec<u8> {
    format!(
        "<xsl:stylesheet version=\"1.0\" xmlns:xsl=\"http://www.w3.org/1999/XSL/Transform\" \
         xmlns:exsl=\"http://exslt.org/common\" extension-element-prefixes=\"exsl\">\
         <xsl:output method=\"text\"/>{body}</xsl:stylesheet>"
    )
    .into_bytes()
}

fn root(body: &str) -> Vec<u8> {
    stylesheet(&format!("<xsl:template match=\"/\">{body}</xsl:template>"))
}

fn text(xml: &str, xsl: &[u8]) -> String {
    String::from_utf8(transform(xml.as_bytes(), xsl).unwrap().data).unwrap()
}

/// A folder with a file which no transformation may see
struct Secret(PathBuf);

impl Secret {
    fn new(name: &str) -> Self {
        let folder =
            std::env::temp_dir().join(format!("define-xslt-{name}-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        fs::write(folder.join("secret.xml"), "<s>TOPSECRET</s>").unwrap();
        Self(folder)
    }

    fn file(&self) -> String {
        self.0
            .join("secret.xml")
            .to_string_lossy()
            .replace('\\', "/")
    }
}

impl Drop for Secret {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[test]
fn matches_xsltproc() {
    let define = include_bytes!("../../../test/fixtures/synthetic-define-2.0.xml");
    let cases: [(&[u8], &[u8]); 2] = [
        (define, include_bytes!("fixtures/synthetic-define-2.0.html")),
        (
            include_bytes!("fixtures/arm-non-ascii.xml"),
            include_bytes!("fixtures/arm-non-ascii.html"),
        ),
    ];
    for (xml, expected) in cases {
        let result = transform(xml, DEFINE_STYLESHEET).unwrap();
        assert_eq!(result.encoding.to_ascii_lowercase(), "utf-8");
        assert!(
            result.data == expected,
            "the output differs from xsltproc's"
        );
    }
}

#[test]
fn reads_nothing_but_the_two_inputs() {
    let secret = Secret::new("read");
    let file = secret.file();
    for target in [
        file.clone(),
        format!("file://{file}"),
        "secret.xml".into(),
        format!("../../..{file}"),
    ] {
        let xsl = root(&format!(
            "[<xsl:value-of select=\"document('{target}')\"/>]"
        ));
        // Refused: either the transformation fails or the result is empty
        match transform(b"<a/>", &xsl) {
            Ok(result) => assert_eq!(result.data, b"[]", "{target}"),
            Err(error) => assert!(
                !error.to_string().contains("TOPSECRET"),
                "{target}: {error}"
            ),
        }
    }
    // The inputs themselves can be read
    let own = stylesheet(
        "<xsl:variable name=\"own\" select=\"document('')\"/><xsl:template match=\"/\">\
         <xsl:value-of select=\"count($own/*)\"/></xsl:template>",
    );
    assert_eq!(text("<a/>", &own), "1");
    for reference in ["xsl:import", "xsl:include"] {
        for href in [
            file.clone(),
            format!("file://{file}"),
            "other.xsl".into(),
            "http://127.0.0.1:1/a.xsl".into(),
        ] {
            let xsl = stylesheet(&format!("<{reference} href=\"{href}\"/>"));
            assert!(
                matches!(transform(b"<a/>", &xsl), Err(Error::Stylesheet(_))),
                "{reference} {href}"
            );
        }
    }
}

#[test]
fn loads_no_external_entities() {
    let secret = Secret::new("entities");
    let file = secret.file();
    let xsl = root("<xsl:value-of select=\"/\"/>");
    for xml in [
        format!("<!DOCTYPE a [<!ENTITY e SYSTEM \"file://{file}\">]><a>&e;</a>"),
        format!("<!DOCTYPE a [<!ENTITY e SYSTEM \"{file}\">]><a>&e;</a>"),
        format!("<!DOCTYPE a [<!ENTITY % p SYSTEM \"file://{file}\"> %p;]><a/>"),
        format!("<!DOCTYPE a SYSTEM \"file://{file}\"><a/>"),
    ] {
        if let Ok(result) = transform(xml.as_bytes(), &xsl) {
            assert!(
                !String::from_utf8_lossy(&result.data).contains("TOPSECRET"),
                "{xml}"
            );
        }
        // The same document as the stylesheet
        let entity_in_stylesheet = format!(
            "<!DOCTYPE xsl:stylesheet [<!ENTITY e SYSTEM \"file://{file}\">]>\
             <xsl:stylesheet version=\"1.0\" xmlns:xsl=\"http://www.w3.org/1999/XSL/Transform\">\
             <xsl:template match=\"/\">&e;</xsl:template></xsl:stylesheet>"
        );
        if let Ok(result) = transform(b"<a/>", entity_in_stylesheet.as_bytes()) {
            assert!(!String::from_utf8_lossy(&result.data).contains("TOPSECRET"));
        }
    }
    let internal = "<!DOCTYPE a [<!ENTITY e \"inside\">]><a>&e;</a>";
    assert_eq!(text(internal, &xsl), "inside");
}

#[test]
fn writes_no_files() {
    let secret = Secret::new("write");
    let target = secret.0.join("written.txt");
    let file = target.to_string_lossy().replace('\\', "/");
    for href in [file.clone(), format!("file://{file}")] {
        let xsl = root(&format!(
            "<exsl:document href=\"{href}\" method=\"text\">x</exsl:document>"
        ));
        let _ = transform(b"<a/>", &xsl);
        assert!(!target.exists(), "{href}");
    }
    assert!(!Path::new("written.txt").exists());
    let _ = transform(
        b"<a/>",
        &root("<exsl:document href=\"written.txt\">x</exsl:document>"),
    );
    assert!(!Path::new("written.txt").exists());
}

#[test]
fn has_no_network_access() {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    listener.set_nonblocking(true).unwrap();
    let url = format!("http://{}/x.xml", listener.local_addr().unwrap());
    let _ = transform(
        b"<a/>",
        &root(&format!("<xsl:value-of select=\"document('{url}')\"/>")),
    );
    let _ = transform(
        b"<a/>",
        &stylesheet(&format!("<xsl:import href=\"{url}\"/>")),
    );
    let dtd = format!("<!DOCTYPE a SYSTEM \"{url}\" [<!ENTITY e SYSTEM \"{url}\">]><a>&e;</a>");
    let _ = transform(dtd.as_bytes(), &root("<xsl:value-of select=\".\"/>"));
    assert_eq!(listener.accept().unwrap_err().kind(), ErrorKind::WouldBlock);
}

#[test]
fn reports_malformed_documents() {
    let error = transform(b"<a>\n<b></a>", &root("<xsl:value-of select=\".\"/>")).unwrap_err();
    assert!(
        matches!(&error, Error::MalformedXml(detail) if detail.contains("line 2")),
        "{error:?}"
    );
    assert!(matches!(
        transform(b"", &root("<xsl:value-of select=\".\"/>")),
        Err(Error::MalformedXml(_))
    ));
    assert!(matches!(
        transform(b"<a/>", b"<a"),
        Err(Error::Stylesheet(_))
    ));
    assert!(matches!(
        transform(b"<a/>", &root("<xsl:value-of select=\"(\"/>")),
        Err(Error::Stylesheet(_))
    ));
}

#[test]
fn bounds_recursion_work_memory_and_output() {
    let endless = stylesheet(
        "<xsl:template match=\"/\" name=\"r\"><xsl:call-template name=\"r\"/></xsl:template>",
    );
    assert!(matches!(
        transform(b"<a/>", &endless),
        Err(Error::Transform(_))
    ));
    // Two calls per level: 2^40 instructions, without ever being deep
    let exponential = stylesheet(
        "<xsl:template match=\"/\"><xsl:call-template name=\"r\"/></xsl:template>\
         <xsl:template name=\"r\"><xsl:param name=\"n\" select=\"40\"/><xsl:if test=\"$n > 0\">\
         <b>x</b><xsl:call-template name=\"r\"><xsl:with-param name=\"n\" select=\"$n - 1\"/></xsl:call-template>\
         <xsl:call-template name=\"r\"><xsl:with-param name=\"n\" select=\"$n - 1\"/></xsl:call-template>\
         </xsl:if></xsl:template>",
    );
    let small = Limits {
        memory: 32 << 20,
        ..Limits::default()
    };
    assert!(matches!(
        transform_with(b"<a/>", &exponential, small),
        Err(Error::TooLarge(_))
    ));
    let few = Limits {
        operations: 10_000,
        ..Limits::default()
    };
    assert!(matches!(
        transform_with(b"<a/>", &exponential, few),
        Err(Error::Transform(_))
    ));
    let short = Limits {
        output: 10,
        ..Limits::default()
    };
    let result = transform_with(
        b"<a>0123456789abcdef</a>",
        &root("<xsl:value-of select=\".\"/>"),
        short,
    );
    assert!(matches!(&result, Err(Error::TooLarge(_))), "{result:?}");
    let laughs = "<!DOCTYPE a [<!ENTITY a \"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\">\
        <!ENTITY b \"&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;\"><!ENTITY c \"&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;\">\
        <!ENTITY d \"&c;&c;&c;&c;&c;&c;&c;&c;&c;&c;\"><!ENTITY e \"&d;&d;&d;&d;&d;&d;&d;&d;&d;&d;\">\
        <!ENTITY f \"&e;&e;&e;&e;&e;&e;&e;&e;&e;&e;\"><!ENTITY g \"&f;&f;&f;&f;&f;&f;&f;&f;&f;&f;\">]><a>&g;</a>";
    assert!(transform(laughs.as_bytes(), &root("<xsl:value-of select=\".\"/>")).is_err());
    // Ordinary work is unaffected afterwards
    assert_eq!(
        text("<a>ok</a>", &root("<xsl:value-of select=\".\"/>")),
        "ok"
    );
}
